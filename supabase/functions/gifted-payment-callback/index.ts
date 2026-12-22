import { serve } from 'https://deno.land/std@0.177.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.1';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-webhook-secret, x-gifted-signature',
  'Content-Type': 'application/json',
  'Cache-Control': 'no-store',
};

function json(body: Record<string, unknown>, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: corsHeaders });
}

function timingSafeEqual(a: string, b: string): boolean {
  if (!a || !b || a.length !== b.length) return false;
  let mismatch = 0;
  for (let i = 0; i < a.length; i++) {
    mismatch |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return mismatch === 0;
}

async function sha256Hex(value: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value));
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
}

function randomHex(byteLength: number): string {
  const bytes = new Uint8Array(byteLength);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

function isPlaceholder(val: string): boolean {
  const trimmed = val.trim();
  return !trimmed || trimmed === 'YOUR_WEBHOOK_SECRET';
}

function parseCallbackPayload(payload: Record<string, any>) {
  // Daraja nested callback format: { Body: { stkCallback: { ... } } }
  const stk = payload?.Body?.stkCallback;
  if (stk && typeof stk === 'object') {
    const items: Array<{ Name?: string; Value?: unknown }> = Array.isArray(stk.CallbackMetadata?.Item)
      ? stk.CallbackMetadata.Item
      : [];
    const getItem = (name: string) => items.find((i) => i?.Name === name)?.Value;
    const resultCode = stk.ResultCode;
    const receiptRaw = getItem('MpesaReceiptNumber');
    const receipt = receiptRaw ? String(receiptRaw).trim() : null;
    const isOk = resultCode === 0 || resultCode === '0';
    return {
      checkoutRequestId: String(stk.CheckoutRequestID || ''),
      resultCode,
      resultDesc: String(stk.ResultDesc || ''),
      receipt,
      amount: getItem('Amount') ? Number(getItem('Amount')) : null,
      statusText: isOk && receipt ? 'completed' : isOk ? 'pending' : String(resultCode) === '1032' ? 'cancelled' : 'failed',
    };
  }

  // Flat or nested GiftedPay webhook format
  const nested = payload.data && typeof payload.data === 'object' ? (payload.data as Record<string, any>) : null;
  const nestedStatus = String(
    nested?.status ?? nested?.state ?? nested?.payment_status ?? nested?.transaction_status ?? ''
  )
    .trim()
    .toLowerCase();
  const topStatus = String(
    payload.payment_status ?? payload.transaction_status ?? payload.state ?? (nested ? '' : payload.status) ?? ''
  )
    .trim()
    .toLowerCase();
  const rawStatus = nestedStatus || topStatus;

  const rawResultCode =
    nested?.result_code ??
    nested?.ResultCode ??
    nested?.resultCode ??
    payload.ResultCode ??
    payload.result_code ??
    payload.resultCode;
  const hasResultCode = rawResultCode !== undefined && rawResultCode !== null && String(rawResultCode).trim() !== '';
  const resultCodeStr = hasResultCode ? String(rawResultCode).trim() : '';

  const resultDesc = String(
    nested?.result_desc ??
      nested?.ResultDesc ??
      nested?.resultDesc ??
      nested?.message ??
      nested?.error ??
      payload.ResultDesc ??
      payload.result_desc ??
      payload.resultDesc ??
      payload.message ??
      ''
  ).trim();

  const receiptRaw =
    nested?.mpesa_receipt_number ??
    nested?.MpesaReceiptNumber ??
    nested?.mpesaReceiptNumber ??
    nested?.receipt_number ??
    nested?.receiptNumber ??
    nested?.receipt ??
    nested?.transaction_code ??
    nested?.mpesa_code ??
    payload.MpesaReceiptNumber ??
    payload.mpesa_receipt_number ??
    payload.mpesaReceiptNumber ??
    payload.receipt_number ??
    payload.receiptNumber ??
    payload.receipt ??
    payload.transaction_code ??
    payload.mpesa_code ??
    null;
  const receiptCandidate = receiptRaw ? String(receiptRaw).trim() : '';
  const receipt = /^[A-Za-z0-9]{6,24}$/.test(receiptCandidate) && !/^(null|undefined|none|pending)$/i.test(receiptCandidate)
    ? receiptCandidate
    : null;

  const amountRaw = nested?.amount ?? nested?.Amount ?? payload.amount ?? payload.Amount;
  const amount = amountRaw !== undefined && amountRaw !== null && Number.isFinite(Number(amountRaw))
    ? Number(amountRaw)
    : null;

  const isCancelled =
    rawStatus === 'cancelled' ||
    rawStatus === 'canceled' ||
    rawStatus === 'user_cancelled' ||
    resultCodeStr === '1032' ||
    /cancel(l)?ed\s+by\s+user|request\s+cancel(l)?ed|user\s+cancel(l)?ed|payment\s+cancel(l)?ed/i.test(resultDesc);

  const isTimeout =
    rawStatus === 'timeout' ||
    rawStatus === 'timed_out' ||
    rawStatus === 'expired' ||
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
      rawStatus === 'failed' ||
      rawStatus === 'declined' ||
      rawStatus === 'rejected' ||
      rawStatus === 'reversed' ||
      rawStatus === 'error' ||
      /insufficient\s+(balance|funds)|wrong\s+pin|invalid\s+pin|transaction\s+failed|payment\s+failed|rejected|cannot\s+complete\s+payment|please\s+try\s+again\s+shortly/i.test(
        resultDesc
      ) ||
      (payload.success === false && !isAcceptedProcessing));

  const hasPositiveCompletionSignal =
    Boolean(receipt) &&
    (resultCodeStr === '0' ||
      rawStatus === 'completed' ||
      rawStatus === 'paid' ||
      rawStatus === 'success');

  const isPending =
    !isCancelled &&
    !isTimeout &&
    !isFailed &&
    ((isAcceptedProcessing && !hasPositiveCompletionSignal) ||
      rawStatus === 'pending' ||
      rawStatus === 'processing' ||
      rawStatus === 'accepted' ||
      rawStatus === 'initiated' ||
      rawStatus === 'queued' ||
      rawStatus === 'waiting');

  // Fail-closed: NEVER mark paid without BOTH a positive payment confirmation AND a valid M-Pesa receipt code.
  const isSuccess =
    !isCancelled &&
    !isTimeout &&
    !isFailed &&
    !isPending &&
    hasPositiveCompletionSignal;

  return {
    checkoutRequestId: String(
      nested?.checkout_request_id ||
        nested?.CheckoutRequestID ||
        payload.CheckoutRequestID ||
        payload.checkout_request_id ||
        payload.transaction_id ||
        payload.reference ||
        ''
    ),
    resultCode: rawResultCode,
    resultDesc,
    receipt,
    amount,
    statusText: isSuccess ? 'completed' : isCancelled ? 'cancelled' : isPending ? 'pending' : 'failed',
  };
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }
  if (req.method !== 'POST') {
    return json({ ok: false, message: 'Method not allowed.' }, 405);
  }

  try {
    const supabaseUrl = (Deno.env.get('SUPABASE_URL') || '').trim();
    const serviceRoleKey = (Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '').trim();
    const rawSecret = (Deno.env.get('GIFTED_WEBHOOK_SECRET') || '').trim();
    const webhookSecret = isPlaceholder(rawSecret) ? '' : rawSecret;

    if (!supabaseUrl || !serviceRoleKey) {
      return json({ ok: false, message: 'Server configuration incomplete.' }, 500);
    }

    const admin = createClient(supabaseUrl, serviceRoleKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    const url = new URL(req.url);
    const txIdParam = (url.searchParams.get('tx') || '').trim();
    const tokenParam = (url.searchParams.get('token') || '').trim();
    const headerSecret = (req.headers.get('x-webhook-secret') || req.headers.get('x-gifted-signature') || '').trim();

    const payload = (await req.json().catch(() => ({}))) as Record<string, any>;
    const parsed = parseCallbackPayload(payload);

    let tx: Record<string, any> | null = null;
    if (txIdParam) {
      const { data } = await admin.from('payment_transactions').select('*').eq('id', txIdParam).maybeSingle();
      tx = data;
    }
    if (!tx && parsed.checkoutRequestId) {
      const { data } = await admin
        .from('payment_transactions')
        .select('*')
        .eq('gifted_transaction_id', parsed.checkoutRequestId)
        .maybeSingle();
      tx = data;
    }

    if (!tx) {
      return json({ ok: false, message: 'Transaction not found.' }, 404);
    }

    // Verify authenticity via per-request callback token hash OR optional static webhook secret
    const storedHash = String(tx.metadata?.callback_token_hash || '');
    const tokenValid = Boolean(tokenParam && storedHash && timingSafeEqual(await sha256Hex(tokenParam), storedHash));
    const secretValid = Boolean(webhookSecret && headerSecret && timingSafeEqual(headerSecret, webhookSecret));

    if (!tokenValid && !secretValid) {
      return json({ ok: false, message: 'Unauthorized callback.' }, 401);
    }

    // Idempotent exit if already finalized
    if (tx.status === 'completed') {
      return json({ ok: true, alreadyProcessed: true, status: 'completed' });
    }

    const nowIso = new Date().toISOString();

    if (parsed.statusText === 'completed') {
      // Optional amount sanity check when callback supplies an amount
      if (parsed.amount !== null && Number.isFinite(parsed.amount) && Math.round(parsed.amount) < Number(tx.amount_kes)) {
        await admin
          .from('payment_transactions')
          .update({
            status: 'failed',
            error_message: `Paid amount (KSh ${parsed.amount}) is less than required amount (KSh ${tx.amount_kes}).`,
            updated_at: nowIso,
          })
          .eq('id', tx.id)
          .eq('status', 'pending');
        return json({ ok: true, status: 'failed', reason: 'amount_mismatch' });
      }

      const receipt = parsed.receipt ? String(parsed.receipt) : tx.mpesa_receipt_number || null;

      const { data: transitioned } = await admin
        .from('payment_transactions')
        .update({
          status: 'completed',
          mpesa_receipt_number: receipt,
          gifted_transaction_id: tx.gifted_transaction_id || parsed.checkoutRequestId || null,
          updated_at: nowIso,
        })
        .eq('id', tx.id)
        .eq('status', 'pending')
        .select('id')
        .maybeSingle();

      if (!transitioned) {
        const { data: latest } = await admin
          .from('payment_transactions')
          .select('status')
          .eq('id', tx.id)
          .maybeSingle();
        return json({ ok: true, alreadyProcessed: true, status: latest?.status || tx.status });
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

      return json({ ok: true, status: 'completed', mpesaReceiptNumber: receipt });
    }

    if (parsed.statusText === 'pending') {
      return json({ ok: true, status: 'pending' });
    }

    const finalStatus = parsed.statusText === 'cancelled' ? 'cancelled' : 'failed';
    const failMessage =
      parsed.resultDesc ||
      (finalStatus === 'cancelled'
        ? 'M-Pesa prompt was cancelled. No money was charged.'
        : 'M-Pesa payment was not completed. No money was charged.');
    await admin
      .from('payment_transactions')
      .update({
        status: finalStatus,
        error_message: failMessage,
        updated_at: nowIso,
      })
      .eq('id', tx.id)
      .eq('status', 'pending');

    return json({ ok: true, status: finalStatus, message: failMessage });
  } catch (err: unknown) {
    return json({ ok: false, message: err instanceof Error ? err.message : 'Callback error.' }, 500);
  }
});
