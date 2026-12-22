import { serve } from 'https://deno.land/std@0.177.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.1';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Content-Type': 'application/json',
  'Cache-Control': 'no-store',
};

const DEFAULT_GIFTED_API_BASE_URL = 'https://mpesa.gifted.co.ke/api';

function json(body: Record<string, unknown>, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: corsHeaders });
}

function stripWrappingQuotes(value: string): string {
  const trimmed = value.trim();
  if (
    trimmed.length >= 2 &&
    ((trimmed.startsWith('"') && trimmed.endsWith('"')) ||
      (trimmed.startsWith("'") && trimmed.endsWith("'")))
  ) {
    return trimmed.slice(1, -1).trim();
  }
  return trimmed;
}

function isPlaceholder(value: string): boolean {
  const trimmed = stripWrappingQuotes(value);
  return !trimmed || trimmed === 'YOUR_GIFTED_API_KEY' || trimmed === 'YOUR_WEBHOOK_SECRET';
}

function normalizeKenyanPhone(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  if (digits.startsWith('254') && digits.length === 12) return digits;
  if (digits.startsWith('0') && digits.length === 10) return `254${digits.slice(1)}`;
  if ((digits.startsWith('7') || digits.startsWith('1')) && digits.length === 9) return `254${digits}`;
  return digits;
}

function isValidKenyanPhone(phone: string): boolean {
  return /^254(7\d{8}|1\d{8})$/.test(normalizeKenyanPhone(phone));
}

function normalizeEndpointPath(raw: string | undefined, fallback: string): string {
  const value = stripWrappingQuotes(raw || fallback);
  if (!value) return fallback;
  const withLeadingSlash = value.startsWith('/') ? value : `/${value}`;
  return withLeadingSlash.replace(/\/+$/, '') || fallback;
}

function sanitizeGatewayAccountReference(raw: string): string {
  const alnum = raw.replace(/[^A-Za-z0-9]/g, '').toUpperCase();
  return (alnum || 'CHERRYESCROW').slice(0, 12);
}

function sanitizeGatewayTransactionDesc(raw: string): string {
  const cleaned = raw
    .replace(/&/g, ' and ')
    .replace(/[^A-Za-z0-9 ]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return (cleaned.slice(0, 13).trim() || 'Cherry Escrow');
}

function extractReadableErrorText(text: string): string {
  const trimmed = text.trim();
  if (!trimmed) return '';
  if (/^<!doctype\s+html|^<html/i.test(trimmed) || /<pre[\s>]/i.test(trimmed)) {
    const preMatch = trimmed.match(/<pre[^>]*>([\s\S]*?)<\/pre>/i);
    if (preMatch?.[1]) {
      return preMatch[1].replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 240);
    }
    const titleMatch = trimmed.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
    if (titleMatch?.[1]) {
      return titleMatch[1].replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 240);
    }
    return trimmed
      .replace(/<script[\s\S]*?<\/script>/gi, ' ')
      .replace(/<style[\s\S]*?<\/style>/gi, ' ')
      .replace(/<[^>]+>/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 240);
  }
  return trimmed.slice(0, 300);
}

function safeParseJson(text: string): Record<string, any> {
  if (!text) return {};
  try {
    const parsed = JSON.parse(text);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return { message: extractReadableErrorText(text) };
  }
}

function randomHex(byteLength: number): string {
  const bytes = new Uint8Array(byteLength);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

async function sha256Hex(value: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value));
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const url = new URL(req.url);
    const path = url.pathname.replace(/\/+$/, '');

    const rawBaseUrl = stripWrappingQuotes(Deno.env.get('GIFTED_API_BASE_URL') || DEFAULT_GIFTED_API_BASE_URL);
    const baseUrl = rawBaseUrl.replace(/\/+$/, '');
    const stkPushPath = normalizeEndpointPath(Deno.env.get('GIFTED_STK_PUSH_PATH'), '/payments/process');
    const queryPath = normalizeEndpointPath(Deno.env.get('GIFTED_QUERY_PATH'), '/payments/verify');
    const payoutPath = normalizeEndpointPath(Deno.env.get('GIFTED_PAYOUT_PATH'), '/b2c/payout');
    const refundPath = normalizeEndpointPath(Deno.env.get('GIFTED_REFUND_PATH'), '/refund');
    const useCustomCallback = stripWrappingQuotes(Deno.env.get('GIFTED_USE_CUSTOM_CALLBACK') || '').toLowerCase() === 'true';
    const apiKey = stripWrappingQuotes(Deno.env.get('GIFTED_API_KEY') || '');
    const isConfigured = !isPlaceholder(apiKey);

    const supabaseUrl = (Deno.env.get('SUPABASE_URL') || '').trim();
    const supabaseAnonKey = (Deno.env.get('SUPABASE_ANON_KEY') || '').trim();
    const supabaseServiceRoleKey = (Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '').trim();

    if (path.endsWith('/config-status') && req.method === 'GET') {
      return json({
        configured: isConfigured,
        gateway: 'GiftedPay M-Pesa API',
        mode: isConfigured ? 'live' : 'unconfigured',
      });
    }

    if (!supabaseUrl || !supabaseAnonKey || !supabaseServiceRoleKey) {
      return json({ success: false, message: 'Payment service configuration is incomplete on the server.' }, 503);
    }

    const authHeader = req.headers.get('Authorization') || '';
    const bearerMatch = authHeader.match(/^Bearer\s+(.+)$/i);
    const accessToken = bearerMatch ? bearerMatch[1].trim() : '';
    if (!accessToken) {
      return json({ success: false, message: 'Authentication required. Please sign in and try again.' }, 401);
    }

    const userClient = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: `Bearer ${accessToken}` } },
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data: authData, error: authError } = await userClient.auth.getUser(accessToken);
    if (authError || !authData?.user) {
      return json(
        {
          success: false,
          message: authError?.message ? `Session invalid or expired (${authError.message}). Please sign in again.` : 'Invalid or expired session.',
        },
        401
      );
    }
    const user = authData.user;

    const admin = createClient(supabaseUrl, supabaseServiceRoleKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    if (path.endsWith('/stk-push') && req.method === 'POST') {
      if (!isConfigured) {
        return json(
          {
            success: false,
            code: 'PAYMENT_GATEWAY_NOT_CONFIGURED',
            message: 'M-Pesa payment gateway is not configured. Set GIFTED_API_KEY in Supabase Edge Function secrets.',
          },
          503
        );
      }

      const body = await req.json();
      const phone = normalizeKenyanPhone(String(body.phoneNumber || ''));
      if (!isValidKenyanPhone(phone)) {
        return json(
          { success: false, transactionId: '', message: 'Invalid M-Pesa phone number. Use 07XXXXXXXX or 01XXXXXXXX.' },
          400
        );
      }

      const paymentRequestId = body.paymentRequestId || body.metadata?.paymentRequestId || null;
      const bookingId = body.bookingId || body.metadata?.bookingId || null;

      let amountKes = Math.round(Number(body.amountKes));
      let accountReference = String(body.accountReference || 'CHERRY ESCROW').slice(0, 40);
      let transactionDesc = String(body.transactionDesc || 'Cherry Escrow M-Pesa Payment').slice(0, 120);

      if (paymentRequestId) {
        const { data: pr, error: prErr } = await admin
          .from('payment_requests')
          .select('id, client_id, amount_kes, description, status')
          .eq('id', paymentRequestId)
          .single();

        if (prErr || !pr) return json({ success: false, transactionId: '', message: 'Escrow payment request not found.' }, 404);
        if (pr.client_id !== user.id) return json({ success: false, transactionId: '', message: 'Not authorized to pay this request.' }, 403);
        if (pr.status !== 'requested') return json({ success: false, transactionId: '', message: 'This payment request is no longer awaiting payment.' }, 409);

        amountKes = pr.amount_kes;
        accountReference = `CHERRY-${String(pr.id).slice(0, 10)}`;
        transactionDesc = String(pr.description || 'Cherry Escrow Payment').slice(0, 120);
      } else if (bookingId) {
        const { data: bk, error: bkErr } = await admin
          .from('bookings')
          .select('id, client_id, total_amount_kes, reference_code, service_title')
          .eq('id', bookingId)
          .single();

        if (bkErr || !bk) return json({ success: false, transactionId: '', message: 'Booking not found.' }, 404);
        if (bk.client_id !== user.id) return json({ success: false, transactionId: '', message: 'Not authorized to pay this booking.' }, 403);

        amountKes = bk.total_amount_kes;
        accountReference = `CHERRY-${String(bk.reference_code || bk.id).slice(0, 10)}`;
        transactionDesc = String(bk.service_title || 'Cherry Booking Payment').slice(0, 120);
      }

      if (!Number.isFinite(amountKes) || amountKes < 1) {
        return json({ success: false, transactionId: '', message: 'Invalid payment amount.' }, 400);
      }

      const txRecordId = `tx_${Date.now()}_${randomHex(4)}`;
      const callbackToken = randomHex(24);
      const callbackTokenHash = await sha256Hex(callbackToken);

      const gatewayAccountRef = sanitizeGatewayAccountReference(accountReference);
      const gatewayDesc = sanitizeGatewayTransactionDesc(transactionDesc);

      const stkPayload: Record<string, unknown> = {
        phone_number: phone,
        amount: amountKes,
        account_reference: gatewayAccountRef,
        transaction_desc: gatewayDesc,
      };
      // Per GiftedPay API guide: passing callback_url sends M-Pesa callbacks directly to us
      // INSTEAD of GiftedPay, which breaks /payments/verify polling. Only attach when explicitly opted in.
      if (useCustomCallback) {
        stkPayload.callback_url = `${supabaseUrl.replace(/\/+$/, '')}/functions/v1/gifted-payment-callback?tx=${encodeURIComponent(txRecordId)}&token=${encodeURIComponent(callbackToken)}`;
      }

      const gatewayRes = await fetch(`${baseUrl}${stkPushPath}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${apiKey}`,
        },
        body: JSON.stringify(stkPayload),
      });

      const data = safeParseJson(await gatewayRes.text());
      const stkLayer1 = ([data.data, data.result, data.response, data.payment, data.transaction].find(
        (v) => v && typeof v === 'object'
      ) as Record<string, any> | undefined) ?? null;
      const stkNested =
        stkLayer1?.data && typeof stkLayer1.data === 'object'
          ? (stkLayer1.data as Record<string, any>)
          : stkLayer1;
      const checkoutId =
        stkNested?.checkoutRequestId ||
        stkNested?.checkout_request_id ||
        stkNested?.CheckoutRequestID ||
        stkNested?.checkout_id ||
        stkNested?.checkoutId ||
        stkLayer1?.checkoutRequestId ||
        stkLayer1?.checkout_request_id ||
        stkLayer1?.CheckoutRequestID ||
        data.checkoutRequestId ||
        data.checkout_request_id ||
        data.CheckoutRequestID ||
        data.checkout_id ||
        data.checkoutId ||
        '';
      const merchantId =
        stkNested?.merchantRequestId ||
        stkNested?.merchant_request_id ||
        stkNested?.MerchantRequestID ||
        stkLayer1?.merchantRequestId ||
        stkLayer1?.merchant_request_id ||
        data.merchantRequestId ||
        data.merchant_request_id ||
        data.MerchantRequestID ||
        null;
      const stkResponseCode =
        stkNested?.ResponseCode ??
        stkNested?.responseCode ??
        stkNested?.response_code ??
        stkLayer1?.ResponseCode ??
        stkLayer1?.responseCode ??
        stkLayer1?.response_code ??
        data.ResponseCode ??
        data.responseCode ??
        data.response_code;
      const stkStatus = String(stkNested?.status ?? stkLayer1?.status ?? data.status ?? '')
        .trim()
        .toLowerCase();
      const rawErrorMsg = String(
        stkNested?.ResponseDescription ||
          stkNested?.responseDescription ||
          stkNested?.response_description ||
          stkNested?.CustomerMessage ||
          stkNested?.customerMessage ||
          stkNested?.detail ||
          stkNested?.message ||
          stkNested?.error ||
          stkLayer1?.ResponseDescription ||
          stkLayer1?.CustomerMessage ||
          stkLayer1?.message ||
          data.ResponseDescription ||
          data.responseDescription ||
          data.response_description ||
          data.CustomerMessage ||
          data.customerMessage ||
          data.detail ||
          data.message ||
          data.error ||
          data.errorMessage ||
          `HTTP ${gatewayRes.status}`
      ).trim();
      const isAcceptedMsg = /request\s+accepted\s+for\s+processing|success\.\s*request\s+accepted/i.test(rawErrorMsg);
      const ok =
        gatewayRes.ok &&
        (Boolean(checkoutId) ||
          String(stkResponseCode ?? '').trim() === '0' ||
          data.success === true ||
          stkLayer1?.success === true ||
          stkNested?.success === true ||
          ['success', 'pending', 'accepted', 'initiated', 'processing', 'queued'].includes(stkStatus) ||
          isAcceptedMsg);

      const gatewayTxId = ok
        ? String(
            checkoutId ||
              stkNested?.transactionId ||
              stkNested?.transaction_id ||
              stkLayer1?.transactionId ||
              stkLayer1?.transaction_id ||
              data.transactionId ||
              data.transaction_id ||
              ''
          )
        : '';

      const errorMessage = !ok && /cannot\s+post/i.test(rawErrorMsg)
        ? `GiftedPay STK Push endpoint (${stkPushPath}) was not found on ${baseUrl}. Confirm the exact endpoint path in your GiftedPay API Docs and set GIFTED_STK_PUSH_PATH in Supabase secrets.`
        : !ok && gatewayRes.status === 401
        ? `GiftedPay rejected the API key (${rawErrorMsg}). Verify GIFTED_API_KEY in Supabase Edge Function secrets matches your app key with no extra quotes or spaces.`
        : !ok && (gatewayRes.status >= 500 || /request failed with status code 5\d\d/i.test(rawErrorMsg))
        ? 'M-Pesa gateway (GiftedPay / I&M Bank) returned a temporary server error (500). Please wait a moment and try again.'
        : rawErrorMsg;

      const nowIso = new Date().toISOString();
      const { error: insertError } = await admin.from('payment_transactions').insert({
        id: txRecordId,
        payment_request_id: paymentRequestId,
        booking_id: bookingId,
        user_id: user.id,
        transaction_type: 'stk_push',
        phone_number: phone,
        amount_kes: amountKes,
        status: ok ? 'pending' : 'failed',
        external_reference: accountReference,
        gifted_transaction_id: gatewayTxId || null,
        error_message: ok ? null : errorMessage,
        metadata: {
          callback_token_hash: useCustomCallback ? callbackTokenHash : null,
          checkout_request_id: checkoutId || null,
          merchant_request_id: merchantId,
        },
        created_at: nowIso,
        updated_at: nowIso,
      });

      const recordedByServer = !insertError;

      if (!ok) {
        return json(
          {
            success: false,
            transactionId: txRecordId,
            recordedByServer,
            message: errorMessage || `GiftedPay M-Pesa STK Push failed (HTTP ${gatewayRes.status}).`,
          },
          400
        );
      }

      return json({
        success: true,
        transactionId: txRecordId,
        checkoutRequestId: gatewayTxId || undefined,
        recordedByServer,
        message: String(data.message || data.CustomerMessage || `STK Push prompt sent to ${phone}. Enter your M-Pesa PIN to complete.`),
      });
    }

    if (path.endsWith('/verify') && req.method === 'POST') {
      const { transactionId } = await req.json();
      const txId = String(transactionId || '').trim();
      if (!txId) return json({ success: false, status: 'pending', message: 'Missing transactionId.' }, 400);

      const { data: tx } = await admin
        .from('payment_transactions')
        .select('*')
        .eq('id', txId)
        .maybeSingle();

      if (!tx) return json({ success: false, status: 'pending', transactionId: txId, message: 'Transaction not found.' }, 404);
      if (tx.user_id !== user.id) {
        const { data: adminRow } = await admin.from('admins').select('user_id').eq('user_id', user.id).maybeSingle();
        if (!adminRow) return json({ success: false, status: 'pending', message: 'Forbidden.' }, 403);
      }

      if (tx.status === 'completed' || tx.status === 'failed' || tx.status === 'cancelled') {
        return json({
          success: true,
          status: tx.status,
          transactionId: tx.id,
          mpesaReceiptNumber: tx.mpesa_receipt_number || undefined,
          amountKes: tx.amount_kes,
          message:
            tx.status === 'completed'
              ? 'Payment confirmed and secured in Cherry escrow.'
              : tx.error_message ||
                (tx.status === 'cancelled'
                  ? 'M-Pesa prompt was cancelled. No money was charged.'
                  : 'M-Pesa payment was not completed.'),
        });
      }

      if (!isConfigured || !tx.gifted_transaction_id) {
        return json({ success: true, status: 'pending', transactionId: tx.id });
      }

      const gatewayRes = await fetch(`${baseUrl}${queryPath}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          checkoutRequestId: tx.gifted_transaction_id,
        }),
      });
      const data = safeParseJson(await gatewayRes.text());
      const rawNested =
        (data.data && typeof data.data === 'object' ? (data.data as Record<string, any>) : null) ||
        (data.result && typeof data.result === 'object' ? (data.result as Record<string, any>) : null) ||
        (data.transaction && typeof data.transaction === 'object' ? (data.transaction as Record<string, any>) : null) ||
        (data.payment && typeof data.payment === 'object' ? (data.payment as Record<string, any>) : null);
      const stkCb = data.Body?.stkCallback && typeof data.Body.stkCallback === 'object'
        ? (data.Body.stkCallback as Record<string, any>)
        : null;
      const stkItems: Array<{ Name?: string; Value?: unknown }> = Array.isArray(stkCb?.CallbackMetadata?.Item)
        ? stkCb.CallbackMetadata.Item
        : [];
      const getStkItem = (name: string) => stkItems.find((i) => i?.Name === name)?.Value;
      const nested = rawNested || stkCb;

      // IMPORTANT: Read the INNER transaction status first. GiftedPay wraps HTTP responses in
      // { status: "success", data: { status: "cancelled", result_code: "1032", ... } }.
      // Never treat the outer API wrapper's "success" as a completed M-Pesa payment.
      const nestedStatus = String(
        nested?.status ?? nested?.state ?? nested?.payment_status ?? nested?.transaction_status ?? ''
      )
        .trim()
        .toLowerCase();
      const topStatus = String(
        data.payment_status ?? data.transaction_status ?? data.state ?? (nested ? '' : data.status) ?? ''
      )
        .trim()
        .toLowerCase();
      const statusText = nestedStatus || topStatus;

      const rawResultCode =
        stkCb?.ResultCode ??
        nested?.result_code ??
        nested?.ResultCode ??
        nested?.resultCode ??
        data.result_code ??
        data.ResultCode ??
        data.resultCode;
      const hasResultCode = rawResultCode !== undefined && rawResultCode !== null && String(rawResultCode).trim() !== '';
      const resultCodeStr = hasResultCode ? String(rawResultCode).trim() : '';

      const resultDesc = String(
        stkCb?.ResultDesc ??
          nested?.result_desc ??
          nested?.ResultDesc ??
          nested?.resultDesc ??
          nested?.message ??
          nested?.error ??
          data.ResultDesc ??
          data.result_desc ??
          data.resultDesc ??
          data.message ??
          data.error ??
          ''
      ).trim();

      const receiptRaw =
        getStkItem('MpesaReceiptNumber') ??
        nested?.mpesa_receipt_number ??
        nested?.MpesaReceiptNumber ??
        nested?.mpesaReceiptNumber ??
        nested?.receipt_number ??
        nested?.receiptNumber ??
        nested?.receipt ??
        nested?.transaction_code ??
        nested?.transactionCode ??
        nested?.mpesa_code ??
        nested?.mpesaCode ??
        nested?.confirmation_code ??
        data.mpesa_receipt_number ??
        data.MpesaReceiptNumber ??
        data.mpesaReceiptNumber ??
        data.receipt_number ??
        data.receiptNumber ??
        data.receipt ??
        data.transaction_code ??
        data.mpesa_code ??
        null;
      const receiptCandidate = receiptRaw ? String(receiptRaw).trim() : '';
      const receipt = /^[A-Za-z0-9]{6,24}$/.test(receiptCandidate) && !/^(null|undefined|none|pending)$/i.test(receiptCandidate)
        ? receiptCandidate
        : null;

      const paidAmountRaw = getStkItem('Amount') ?? nested?.amount ?? nested?.Amount ?? data.amount ?? data.Amount;
      const paidAmount =
        paidAmountRaw !== undefined && paidAmountRaw !== null && Number.isFinite(Number(paidAmountRaw))
          ? Number(paidAmountRaw)
          : null;

      const isCancelled =
        statusText === 'cancelled' ||
        statusText === 'canceled' ||
        statusText === 'user_cancelled' ||
        resultCodeStr === '1032' ||
        /cancel(l)?ed\s+by\s+user|request\s+cancel(l)?ed|user\s+cancel(l)?ed|payment\s+cancel(l)?ed/i.test(resultDesc);

      const isTimeout =
        statusText === 'timeout' ||
        statusText === 'timed_out' ||
        statusText === 'expired' ||
        resultCodeStr === '1037' ||
        /ds\s+timeout|timed?\s*out|unreachable/i.test(resultDesc);

      const isAcceptedProcessing =
        /request\s+accepted\s+for\s+processing|success\.\s*request\s+accepted|waiting\s+for\s+(user|pin)|stk\s+push\s+sent|prompt\s+sent/i.test(
          resultDesc
        );
      const hasHardFailureCode = hasResultCode && resultCodeStr !== '0';

      const isFailed =
        !isCancelled &&
        !isTimeout &&
        (hasHardFailureCode ||
          statusText === 'failed' ||
          statusText === 'declined' ||
          statusText === 'rejected' ||
          statusText === 'reversed' ||
          statusText === 'error' ||
          /insufficient\s+(balance|funds)|wrong\s+pin|invalid\s+pin|transaction\s+failed|payment\s+failed|rejected|cannot\s+complete\s+payment|please\s+try\s+again\s+shortly/i.test(
            resultDesc
          ) ||
          (data.success === false && !isAcceptedProcessing));

      // Require BOTH a positive payment confirmation AND a verified M-Pesa receipt code.
      // Cancelled/failed/unpaid STK prompts never have an M-Pesa receipt number.
      const hasPositiveCompletionSignal =
        Boolean(receipt) &&
        (resultCodeStr === '0' ||
          statusText === 'completed' ||
          statusText === 'paid' ||
          statusText === 'success');

      const isPendingStatus =
        !isCancelled &&
        !isTimeout &&
        !isFailed &&
        ((isAcceptedProcessing && !hasPositiveCompletionSignal) ||
          statusText === 'pending' ||
          statusText === 'processing' ||
          statusText === 'accepted' ||
          statusText === 'initiated' ||
          statusText === 'queued' ||
          statusText === 'waiting');

      const isComplete =
        gatewayRes.ok &&
        !isCancelled &&
        !isTimeout &&
        !isFailed &&
        !isPendingStatus &&
        hasPositiveCompletionSignal;

      const auditSnapshot = {
        checked_at: new Date().toISOString(),
        http_status: gatewayRes.status,
        top_keys: Object.keys(data).slice(0, 20),
        nested_keys: nested ? Object.keys(nested).slice(0, 20) : [],
        status_text: statusText || null,
        result_code: resultCodeStr || null,
        result_desc: resultDesc ? resultDesc.slice(0, 180) : null,
        has_receipt: Boolean(receipt),
        paid_amount: paidAmount,
        classified: isComplete ? 'completed' : isCancelled ? 'cancelled' : isTimeout || isFailed ? 'failed' : 'pending',
      };
      const nextMetadata = {
        ...(tx.metadata && typeof tx.metadata === 'object' ? tx.metadata : {}),
        last_verify_response: auditSnapshot,
      };

      if (isComplete) {
        const nowIso = new Date().toISOString();
        if (paidAmount !== null && Math.round(paidAmount) < Number(tx.amount_kes)) {
          const mismatchMsg = `Paid amount (KSh ${Math.round(paidAmount)}) is less than required amount (KSh ${tx.amount_kes}). Escrow was not funded.`;
          await admin
            .from('payment_transactions')
            .update({ status: 'failed', error_message: mismatchMsg, metadata: nextMetadata, updated_at: nowIso })
            .eq('id', tx.id)
            .eq('status', 'pending');
          return json({ success: true, status: 'failed', transactionId: tx.id, message: mismatchMsg });
        }

        const { data: transitioned } = await admin
          .from('payment_transactions')
          .update({ status: 'completed', mpesa_receipt_number: receipt, metadata: nextMetadata, updated_at: nowIso })
          .eq('id', tx.id)
          .eq('status', 'pending')
          .select('id')
          .maybeSingle();

        if (!transitioned) {
          const { data: latest } = await admin
            .from('payment_transactions')
            .select('status, mpesa_receipt_number, error_message, amount_kes')
            .eq('id', tx.id)
            .maybeSingle();
          const actualStatus = latest?.status || tx.status;
          return json({
            success: true,
            status: actualStatus,
            transactionId: tx.id,
            mpesaReceiptNumber: latest?.mpesa_receipt_number || undefined,
            amountKes: latest?.amount_kes ?? tx.amount_kes,
            message:
              actualStatus === 'completed'
                ? 'Payment confirmed and secured in Cherry escrow.'
                : latest?.error_message ||
                  (actualStatus === 'cancelled'
                    ? 'M-Pesa prompt was cancelled. No money was charged.'
                    : 'M-Pesa payment was not completed. No money was charged.'),
          });
        }

        if (tx.payment_request_id) {
          const { data: pr } = await admin
            .from('payment_requests')
            .select('*')
            .eq('id', tx.payment_request_id)
            .maybeSingle();

          if (pr && pr.status === 'requested') {
            const { data: updatedPr } = await admin
              .from('payment_requests')
              .update({
                status: 'held_in_escrow',
                payment_method: 'mpesa',
                external_reference: receipt,
                paid_at: nowIso,
                updated_at: nowIso,
              })
              .eq('id', pr.id)
              .eq('status', 'requested')
              .select('id')
              .maybeSingle();

            if (updatedPr) {
              if (pr.booking_id) {
                await admin
                  .from('bookings')
                  .update({ escrow_status: 'held_in_escrow', updated_at: nowIso })
                  .eq('id', pr.booking_id);
              }

              const systemText = `Payment of KSh ${Number(pr.amount_kes).toLocaleString()} via M-Pesa${receipt ? ` (${receipt})` : ''} received. Cherry is holding these funds safely in escrow and will release payout after the service is completed.`;
              await admin.from('messages').insert({
                id: `msg_${Date.now()}_${randomHex(3)}`,
                conversation_id: pr.conversation_id,
                sender_id: pr.client_id,
                sender_role: 'system',
                message_type: 'system',
                payment_request_id: pr.id,
                text: systemText,
                read: false,
                created_at: nowIso,
              });
              const { data: conv } = await admin
                .from('conversations')
                .select('unread_by_provider')
                .eq('id', pr.conversation_id)
                .maybeSingle();
              await admin
                .from('conversations')
                .update({
                  last_message_text: systemText.slice(0, 600),
                  last_message_sender_id: pr.client_id,
                  unread_by_provider: Number(conv?.unread_by_provider || 0) + 1,
                  updated_at: nowIso,
                })
                .eq('id', pr.conversation_id);
              await admin.from('notifications').insert({
                id: `ntf_${Date.now()}_${randomHex(3)}`,
                sender_id: pr.client_id,
                recipient_id: pr.provider_owner_uid,
                recipient_role: 'provider',
                type: 'payment',
                title: 'Payment held in Cherry escrow',
                body: `${pr.client_name} paid KSh ${Number(pr.amount_kes).toLocaleString()} via M-Pesa. Funds release after service completion.`,
                read: false,
                related_conversation_id: pr.conversation_id,
                related_booking_id: pr.booking_id ?? null,
                created_at: nowIso,
                updated_at: nowIso,
              });
            }
          }
        } else if (tx.booking_id) {
          await admin
            .from('bookings')
            .update({ escrow_status: 'held_in_escrow', updated_at: nowIso })
            .eq('id', tx.booking_id);
        }

        return json({
          success: true,
          status: 'completed',
          transactionId: tx.id,
          mpesaReceiptNumber: receipt || undefined,
          amountKes: tx.amount_kes,
          message: 'Payment confirmed and secured in Cherry escrow.',
        });
      }

      if (isCancelled || isTimeout || isFailed) {
        const finalStatus = isCancelled ? 'cancelled' : 'failed';
        const isBankChannelError = /im\s+bank|i&m\s+bank|cannot\s+complete\s+payment/i.test(resultDesc);
        const failMessage = isBankChannelError
          ? `${resultDesc} No money was charged. This is a temporary Safaricom M-Pesa / I&M Bank C2B gateway error — wait a few minutes and retry, or contact GiftedPay support if it keeps happening.`
          : resultDesc ||
            (isCancelled
              ? 'M-Pesa prompt was cancelled. No money was charged.'
              : isTimeout
              ? 'M-Pesa prompt timed out. No money was charged — please try again.'
              : 'M-Pesa payment was not completed. No money was charged.');
        await admin
          .from('payment_transactions')
          .update({
            status: finalStatus,
            error_message: failMessage,
            metadata: nextMetadata,
            updated_at: new Date().toISOString(),
          })
          .eq('id', tx.id)
          .eq('status', 'pending');

        return json({ success: true, status: finalStatus, transactionId: tx.id, message: failMessage });
      }

      await admin
        .from('payment_transactions')
        .update({
          metadata: nextMetadata,
          updated_at: new Date().toISOString(),
        })
        .eq('id', tx.id)
        .eq('status', 'pending');

      return json({ success: true, status: 'pending', transactionId: tx.id });
    }

    if (path.endsWith('/payout') && req.method === 'POST') {
      if (!isConfigured) {
        return json({ success: false, code: 'PAYMENT_GATEWAY_NOT_CONFIGURED', message: 'M-Pesa payment gateway is not configured.' }, 503);
      }

      const { phoneNumber, amountKes, recipientName, reference } = await req.json();
      const phone = normalizeKenyanPhone(String(phoneNumber || ''));
      const amount = Math.round(Number(amountKes));
      if (!isValidKenyanPhone(phone) || !Number.isFinite(amount) || amount < 1) {
        return json({ success: false, message: 'Invalid payout phone number or amount.' }, 400);
      }

      const gatewayRes = await fetch(`${baseUrl}${payoutPath}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${apiKey}`,
          'X-API-KEY': apiKey,
        },
        body: JSON.stringify({
          phone_number: phone,
          amount,
          recipient_name: String(recipientName || 'Cherry Companion').slice(0, 80),
          reference: String(reference || 'CHERRY_PAYOUT').slice(0, 40),
        }),
      });

      const data = safeParseJson(await gatewayRes.text());
      const ok = gatewayRes.ok && (data.success === true || data.status === 'success' || data.ResponseCode === '0' || data.ResponseCode === 0);
      return json(
        {
          success: ok,
          payoutId: String(data.payout_id || data.transaction_id || ''),
          mpesaReceiptNumber: data.mpesa_receipt_number || data.MpesaReceiptNumber,
          message: String(data.detail || data.message || data.error || (ok ? `Payout sent to ${phone}.` : 'Payout failed.')),
        },
        ok ? 200 : 400
      );
    }

    if (path.endsWith('/refund') && req.method === 'POST') {
      if (!isConfigured) {
        return json({ success: false, code: 'PAYMENT_GATEWAY_NOT_CONFIGURED', message: 'M-Pesa payment gateway is not configured.' }, 503);
      }

      const { data: adminRow } = await admin.from('admins').select('user_id').eq('user_id', user.id).maybeSingle();
      if (!adminRow) {
        return json({ success: false, message: 'Admin privileges required for refunds.' }, 403);
      }

      const { transactionId, amountKes, phoneNumber, reason } = await req.json();
      const phone = normalizeKenyanPhone(String(phoneNumber || ''));
      if (!transactionId || !isValidKenyanPhone(phone) || !Number.isFinite(Number(amountKes))) {
        return json({ success: false, message: 'Missing transactionId, valid phoneNumber, or amountKes.' }, 400);
      }

      const gatewayRes = await fetch(`${baseUrl}${refundPath}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${apiKey}`,
          'X-API-KEY': apiKey,
        },
        body: JSON.stringify({
          transaction_id: String(transactionId),
          amount: Math.round(Number(amountKes)),
          phone_number: phone,
          reason: String(reason || 'Dispute Refund').slice(0, 160),
        }),
      });
      const data = safeParseJson(await gatewayRes.text());
      const ok = gatewayRes.ok && (data.success === true || data.status === 'success');
      return json(
        {
          success: ok,
          refundId: String(data.refund_id || ''),
          message: String(data.detail || data.message || data.error || (ok ? 'Refund issued.' : 'Refund failed.')),
        },
        ok ? 200 : 400
      );
    }

    return json({ success: false, message: 'Endpoint not found.' }, 404);
  } catch (err: unknown) {
    return json({ success: false, message: err instanceof Error ? err.message : 'Internal server error.' }, 500);
  }
});
