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

function isPlaceholder(value: string): boolean {
  const trimmed = value.trim();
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

function safeParseJson(text: string): Record<string, any> {
  if (!text) return {};
  try {
    const parsed = JSON.parse(text);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return { message: text.slice(0, 300) };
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

    const rawBaseUrl = (Deno.env.get('GIFTED_API_BASE_URL') || DEFAULT_GIFTED_API_BASE_URL).trim();
    const baseUrl = rawBaseUrl.replace(/\/+$/, '');
    const apiKey = (Deno.env.get('GIFTED_API_KEY') || '').trim();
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

    const authHeader = req.headers.get('Authorization') || '';
    if (!authHeader.startsWith('Bearer ') || !supabaseUrl || !supabaseAnonKey || !supabaseServiceRoleKey) {
      return json({ success: false, message: 'Authentication required.' }, 401);
    }

    const userClient = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader } },
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data: authData, error: authError } = await userClient.auth.getUser();
    if (authError || !authData?.user) {
      return json({ success: false, message: 'Invalid or expired session.' }, 401);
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
      const callbackUrl = `${supabaseUrl.replace(/\/+$/, '')}/functions/v1/gifted-payment-callback?tx=${encodeURIComponent(txRecordId)}&token=${encodeURIComponent(callbackToken)}`;

      const gatewayRes = await fetch(`${baseUrl}/stkpush`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${apiKey}`,
          'X-API-KEY': apiKey,
        },
        body: JSON.stringify({
          phone_number: phone,
          amount: amountKes,
          account_reference: accountReference,
          transaction_desc: transactionDesc,
          callback_url: callbackUrl,
          metadata: {
            txId: txRecordId,
            paymentRequestId,
            bookingId,
            userId: user.id,
          },
        }),
      });

      const data = safeParseJson(await gatewayRes.text());
      const ok =
        gatewayRes.ok &&
        (data.success === true ||
          data.status === 'success' ||
          data.status === 'pending' ||
          data.ResponseCode === '0' ||
          data.ResponseCode === 0 ||
          Boolean(data.CheckoutRequestID));

      const gatewayTxId = ok
        ? String(data.CheckoutRequestID || data.checkout_request_id || data.transaction_id || data.checkout_id || '')
        : '';

      const nowIso = new Date().toISOString();
      await admin.from('payment_transactions').insert({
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
        error_message: ok ? null : String(data.message || data.error || data.errorMessage || `HTTP ${gatewayRes.status}`),
        metadata: {
          callback_token_hash: callbackTokenHash,
          checkout_request_id: data.CheckoutRequestID || data.checkout_request_id || null,
        },
        created_at: nowIso,
        updated_at: nowIso,
      });

      if (!ok) {
        return json(
          {
            success: false,
            transactionId: txRecordId,
            message: String(data.message || data.error || data.errorMessage || `GiftedPay M-Pesa STK Push failed (HTTP ${gatewayRes.status}).`),
          },
          400
        );
      }

      return json({
        success: true,
        transactionId: txRecordId,
        checkoutRequestId: gatewayTxId || undefined,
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
        const { data: adminRow } = await admin.from('admins').select('id').eq('id', user.id).maybeSingle();
        if (!adminRow) return json({ success: false, status: 'pending', message: 'Forbidden.' }, 403);
      }

      if (tx.status === 'completed' || tx.status === 'failed' || tx.status === 'cancelled') {
        return json({
          success: true,
          status: tx.status,
          transactionId: tx.id,
          mpesaReceiptNumber: tx.mpesa_receipt_number || undefined,
          amountKes: tx.amount_kes,
        });
      }

      if (!isConfigured || !tx.gifted_transaction_id) {
        return json({ success: true, status: 'pending', transactionId: tx.id });
      }

      const gatewayRes = await fetch(`${baseUrl}/query/${encodeURIComponent(tx.gifted_transaction_id)}`, {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${apiKey}`,
          'X-API-KEY': apiKey,
        },
      });
      const data = safeParseJson(await gatewayRes.text());
      const statusText = String(data.status || '').toLowerCase();
      const resultCode = data.ResultCode ?? data.result_code ?? data.resultCode;

      const isComplete =
        gatewayRes.ok &&
        (statusText === 'completed' || statusText === 'success' || statusText === 'paid' || resultCode === '0' || resultCode === 0);
      const isCancelled = statusText === 'cancelled' || statusText === 'canceled' || String(resultCode) === '1032';
      const isFailed =
        statusText === 'failed' ||
        isCancelled ||
        (resultCode !== undefined && resultCode !== null && resultCode !== '' && String(resultCode) !== '0');

      const receipt = data.mpesa_receipt_number || data.MpesaReceiptNumber || data.receipt_number || null;

      if (isComplete) {
        const nowIso = new Date().toISOString();
        await admin
          .from('payment_transactions')
          .update({ status: 'completed', mpesa_receipt_number: receipt, updated_at: nowIso })
          .eq('id', tx.id)
          .eq('status', 'pending');

        if (tx.payment_request_id) {
          const { data: pr } = await admin
            .from('payment_requests')
            .select('*')
            .eq('id', tx.payment_request_id)
            .maybeSingle();

          if (pr && pr.status === 'requested') {
            await admin
              .from('payment_requests')
              .update({
                status: 'held_in_escrow',
                payment_method: 'mpesa',
                external_reference: receipt,
                paid_at: nowIso,
                updated_at: nowIso,
              })
              .eq('id', pr.id)
              .eq('status', 'requested');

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
        });
      }

      if (isFailed) {
        const finalStatus = isCancelled ? 'cancelled' : 'failed';
        await admin
          .from('payment_transactions')
          .update({
            status: finalStatus,
            error_message: String(data.ResultDesc || data.message || 'M-Pesa payment was not completed.'),
            updated_at: new Date().toISOString(),
          })
          .eq('id', tx.id)
          .eq('status', 'pending');

        return json({ success: true, status: finalStatus, transactionId: tx.id });
      }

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

      const gatewayRes = await fetch(`${baseUrl}/b2c/payout`, {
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
          message: String(data.message || data.error || (ok ? `Payout sent to ${phone}.` : 'Payout failed.')),
        },
        ok ? 200 : 400
      );
    }

    if (path.endsWith('/refund') && req.method === 'POST') {
      if (!isConfigured) {
        return json({ success: false, code: 'PAYMENT_GATEWAY_NOT_CONFIGURED', message: 'M-Pesa payment gateway is not configured.' }, 503);
      }

      const { data: adminRow } = await admin.from('admins').select('id').eq('id', user.id).maybeSingle();
      if (!adminRow) {
        return json({ success: false, message: 'Admin privileges required for refunds.' }, 403);
      }

      const { transactionId, amountKes, phoneNumber, reason } = await req.json();
      const phone = normalizeKenyanPhone(String(phoneNumber || ''));
      if (!transactionId || !isValidKenyanPhone(phone) || !Number.isFinite(Number(amountKes))) {
        return json({ success: false, message: 'Missing transactionId, valid phoneNumber, or amountKes.' }, 400);
      }

      const gatewayRes = await fetch(`${baseUrl}/refund`, {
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
          message: String(data.message || data.error || (ok ? 'Refund issued.' : 'Refund failed.')),
        },
        ok ? 200 : 400
      );
    }

    return json({ success: false, message: 'Endpoint not found.' }, 404);
  } catch (err: unknown) {
    return json({ success: false, message: err instanceof Error ? err.message : 'Internal server error.' }, 500);
  }
});
