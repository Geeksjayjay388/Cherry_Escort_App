/**
 * VITE DEV SERVER PAYMENT API PLUGIN
 * Provides secure server-side endpoints for GiftedPay M-Pesa operations during local web development.
 * Reads GIFTED_* and SUPABASE_SERVICE_ROLE_KEY strictly on the server (never exposed to browser).
 */

import crypto from 'crypto';
import type { Plugin, Connect } from 'vite';
import { createClient } from '@supabase/supabase-js';
import {
  initiateStkPush,
  queryTransactionStatus,
  initiatePayout,
  initiateRefund,
  getGiftedPayConfig,
  type GiftedPayServerConfig,
} from '../services/giftedPayClient';

export interface PaymentApiPluginOptions extends GiftedPayServerConfig {
  supabaseUrl?: string;
  supabaseAnonKey?: string;
  supabaseServiceRoleKey?: string;
}

function parseRequestBody(req: Connect.IncomingMessage): Promise<Record<string, any>> {
  return new Promise((resolve, reject) => {
    let body = '';
    req.on('data', (chunk) => {
      body += chunk.toString();
      if (body.length > 100_000) {
        reject(new Error('Request payload too large'));
      }
    });
    req.on('end', () => {
      if (!body) return resolve({});
      try {
        const parsed = JSON.parse(body);
        resolve(parsed && typeof parsed === 'object' ? parsed : {});
      } catch {
        reject(new Error('Invalid JSON payload'));
      }
    });
    req.on('error', (err) => reject(err));
  });
}

function sendJsonResponse(res: any, statusCode: number, data: any) {
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(data));
}

function sha256Hex(value: string): string {
  return crypto.createHash('sha256').update(value).digest('hex');
}

function getAllowedCallbackBase(supabaseUrl?: string): string | null {
  if (!supabaseUrl) return null;
  try {
    const u = new URL(supabaseUrl);
    if (u.protocol !== 'https:') return null;
    return `${u.origin}/functions/v1/gifted-payment-callback`;
  } catch {
    return null;
  }
}

async function verifyBearerUser(
  req: Connect.IncomingMessage,
  supabaseUrl?: string,
  supabaseAnonKey?: string
): Promise<{ id: string; email?: string } | null> {
  const authHeader = String(req.headers.authorization || '');
  if (!authHeader.startsWith('Bearer ') || !supabaseUrl || !supabaseAnonKey) return null;
  const token = authHeader.slice(7).trim();
  if (!token) return null;
  try {
    const res = await fetch(`${supabaseUrl.replace(/\/+$/, '')}/auth/v1/user`, {
      headers: {
        Authorization: `Bearer ${token}`,
        apikey: supabaseAnonKey,
      },
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { id?: string; email?: string };
    return data?.id ? { id: data.id, email: data.email } : null;
  } catch {
    return null;
  }
}

export function paymentApiPlugin(options: PaymentApiPluginOptions = {}): Plugin {
  const giftedConfig: GiftedPayServerConfig = {
    baseUrl: options.baseUrl,
    apiKey: options.apiKey,
    webhookSecret: options.webhookSecret,
    stkPushPath: options.stkPushPath,
    queryPath: options.queryPath,
    payoutPath: options.payoutPath,
    refundPath: options.refundPath,
  };
  const supabaseUrl = (options.supabaseUrl || process.env.VITE_SUPABASE_URL || '').trim();
  const supabaseAnonKey = (options.supabaseAnonKey || process.env.VITE_SUPABASE_ANON_KEY || '').trim();
  const supabaseServiceRoleKey = (options.supabaseServiceRoleKey || process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();

  const supabaseAdmin =
    supabaseUrl && supabaseServiceRoleKey
      ? createClient(supabaseUrl, supabaseServiceRoleKey, {
          auth: { persistSession: false, autoRefreshToken: false },
        })
      : null;

  return {
    name: 'cherry-giftedpay-api',
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        const rawUrl = req.url || '';
        const url = rawUrl.split('?')[0];

        if (!url.startsWith('/api/payments')) {
          return next();
        }

        try {
          if (url === '/api/payments/config-status' && req.method === 'GET') {
            const { isConfigured } = getGiftedPayConfig(giftedConfig);
            return sendJsonResponse(res, 200, {
              configured: isConfigured,
              gateway: 'GiftedPay M-Pesa API',
              mode: isConfigured ? 'live' : 'unconfigured',
            });
          }

          if (url === '/api/payments/stk-push' && req.method === 'POST') {
            const { isConfigured } = getGiftedPayConfig(giftedConfig);
            if (!isConfigured) {
              return sendJsonResponse(res, 503, {
                success: false,
                code: 'PAYMENT_GATEWAY_NOT_CONFIGURED',
                message: 'M-Pesa payment gateway is not configured. Set GIFTED_API_KEY in server environment or Supabase Edge Function secrets.',
              });
            }

            const user = await verifyBearerUser(req, supabaseUrl, supabaseAnonKey);
            if (!user) {
              return sendJsonResponse(res, 401, {
                success: false,
                message: 'Please sign in before initiating an M-Pesa payment.',
              });
            }

            const body = await parseRequestBody(req);
            const phoneNumber = String(body.phoneNumber || '').trim();
            const paymentRequestId = body.paymentRequestId || body.metadata?.paymentRequestId || null;
            const bookingId = body.bookingId || body.metadata?.bookingId || null;

            let amountKes = Math.round(Number(body.amountKes));
            let accountReference = String(body.accountReference || 'CHERRY ESCROW').slice(0, 40);
            let transactionDesc = String(body.transactionDesc || 'Cherry Escrow M-Pesa Payment').slice(0, 120);

            if (paymentRequestId && supabaseAdmin) {
              const { data: pr, error: prErr } = await supabaseAdmin
                .from('payment_requests')
                .select('id, client_id, amount_kes, description, status')
                .eq('id', paymentRequestId)
                .single();

              if (prErr || !pr) {
                return sendJsonResponse(res, 404, { success: false, message: 'Escrow payment request not found.' });
              }
              if (pr.client_id !== user.id) {
                return sendJsonResponse(res, 403, { success: false, message: 'You are not authorized to pay this escrow request.' });
              }
              if (pr.status !== 'requested') {
                return sendJsonResponse(res, 409, { success: false, message: 'This payment request is no longer awaiting payment.' });
              }
              amountKes = pr.amount_kes;
              accountReference = `CHERRY-${String(pr.id).slice(0, 10)}`;
              transactionDesc = String(pr.description || 'Cherry Escrow Payment').slice(0, 120);
            } else if (bookingId && supabaseAdmin) {
              const { data: bk, error: bkErr } = await supabaseAdmin
                .from('bookings')
                .select('id, client_id, total_amount_kes, reference_code, service_title')
                .eq('id', bookingId)
                .single();

              if (bkErr || !bk) {
                return sendJsonResponse(res, 404, { success: false, message: 'Booking not found.' });
              }
              if (bk.client_id !== user.id) {
                return sendJsonResponse(res, 403, { success: false, message: 'You are not authorized to pay this booking.' });
              }
              amountKes = bk.total_amount_kes;
              accountReference = `CHERRY-${String(bk.reference_code || bk.id).slice(0, 10)}`;
              transactionDesc = String(bk.service_title || 'Cherry Booking Payment').slice(0, 120);
            }

            if (!phoneNumber || !Number.isFinite(amountKes) || amountKes < 1) {
              return sendJsonResponse(res, 400, {
                success: false,
                message: 'Missing required parameters: phoneNumber and amountKes.',
              });
            }

            const useCustomCallback = (process.env.GIFTED_USE_CUSTOM_CALLBACK || '').trim().toLowerCase() === 'true';
            const callbackBase = getAllowedCallbackBase(supabaseUrl);
            const txRecordId = `tx_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;
            const callbackToken = crypto.randomBytes(24).toString('hex');
            const callbackUrl = useCustomCallback && callbackBase
              ? `${callbackBase}?tx=${encodeURIComponent(txRecordId)}&token=${encodeURIComponent(callbackToken)}`
              : undefined;

            const result = await initiateStkPush(
              {
                phoneNumber,
                amountKes,
                accountReference,
                transactionDesc,
                callbackUrl,
                metadata: {
                  txId: txRecordId,
                  bookingId,
                  paymentRequestId,
                  userId: user.id,
                },
              },
              giftedConfig
            );

            let recordedByServer = false;
            if (supabaseAdmin) {
              const nowIso = new Date().toISOString();
              const { error: insertError } = await supabaseAdmin.from('payment_transactions').insert({
                id: txRecordId,
                payment_request_id: paymentRequestId,
                booking_id: bookingId,
                user_id: user.id,
                transaction_type: 'stk_push',
                phone_number: phoneNumber,
                amount_kes: amountKes,
                status: result.success ? 'pending' : 'failed',
                external_reference: accountReference,
                gifted_transaction_id: result.checkoutRequestId || result.transactionId || null,
                error_message: result.success ? null : result.message,
                metadata: {
                  callback_token_hash: sha256Hex(callbackToken),
                  checkout_request_id: result.checkoutRequestId || null,
                },
                created_at: nowIso,
                updated_at: nowIso,
              });
              recordedByServer = !insertError;
            }

            return sendJsonResponse(res, result.success ? 200 : 400, {
              ...result,
              transactionId: txRecordId,
              gatewayTransactionId: result.transactionId,
              recordedByServer,
            });
          }

          if (url === '/api/payments/verify' && req.method === 'POST') {
            const user = await verifyBearerUser(req, supabaseUrl, supabaseAnonKey);
            if (!user) {
              return sendJsonResponse(res, 401, { success: false, status: 'pending', message: 'Unauthorized.' });
            }

            const body = await parseRequestBody(req);
            const transactionId = String(body.transactionId || '').trim();
            if (!transactionId) {
              return sendJsonResponse(res, 400, { success: false, status: 'pending', message: 'Missing transactionId.' });
            }

            let gatewayLookupId = transactionId;
            let txRecord: Record<string, any> | null = null;
            if (supabaseAdmin) {
              const { data: tx } = await supabaseAdmin
                .from('payment_transactions')
                .select('*')
                .eq('id', transactionId)
                .maybeSingle();

              if (tx) {
                txRecord = tx;
                if (tx.user_id !== user.id) {
                  const { data: adminRow } = await supabaseAdmin
                    .from('admins')
                    .select('user_id')
                    .eq('user_id', user.id)
                    .maybeSingle();
                  if (!adminRow) {
                    return sendJsonResponse(res, 403, { success: false, status: 'pending', message: 'Forbidden.' });
                  }
                }
                if (tx.status === 'completed') {
                  return sendJsonResponse(res, 200, {
                    success: true,
                    status: 'completed',
                    transactionId: tx.id,
                    mpesaReceiptNumber: tx.mpesa_receipt_number || undefined,
                    amountKes: tx.amount_kes,
                    message: 'Payment confirmed and secured in Cherry escrow.',
                  });
                }
                if (tx.status === 'failed' || tx.status === 'cancelled') {
                  return sendJsonResponse(res, 200, {
                    success: true,
                    status: tx.status,
                    transactionId: tx.id,
                    message:
                      tx.error_message ||
                      (tx.status === 'cancelled'
                        ? 'M-Pesa prompt was cancelled. No money was charged.'
                        : 'M-Pesa payment was not completed. No money was charged.'),
                  });
                }
                if (tx.gifted_transaction_id) {
                  gatewayLookupId = tx.gifted_transaction_id;
                }
              }
            }

            const result = await queryTransactionStatus(gatewayLookupId, giftedConfig);

            if (supabaseAdmin && txRecord && result.success) {
              const nowIso = new Date().toISOString();
              const nextMetadata = {
                ...(txRecord.metadata && typeof txRecord.metadata === 'object' ? txRecord.metadata : {}),
                last_verify_response: {
                  checked_at: nowIso,
                  status: result.status,
                  has_receipt: Boolean(result.mpesaReceiptNumber),
                  message: result.message ? String(result.message).slice(0, 180) : null,
                },
              };

              if (result.status === 'completed') {
                if (
                  result.amountKes !== undefined &&
                  Number.isFinite(result.amountKes) &&
                  Math.round(result.amountKes) < Number(txRecord.amount_kes)
                ) {
                  const mismatchMsg = `Paid amount (KSh ${Math.round(result.amountKes)}) is less than required amount (KSh ${txRecord.amount_kes}). Escrow was not funded.`;
                  await supabaseAdmin
                    .from('payment_transactions')
                    .update({ status: 'failed', error_message: mismatchMsg, metadata: nextMetadata, updated_at: nowIso })
                    .eq('id', txRecord.id)
                    .eq('status', 'pending');
                  return sendJsonResponse(res, 200, {
                    success: true,
                    status: 'failed',
                    transactionId: txRecord.id,
                    message: mismatchMsg,
                  });
                }

                const { data: transitioned } = await supabaseAdmin
                  .from('payment_transactions')
                  .update({
                    status: 'completed',
                    mpesa_receipt_number: result.mpesaReceiptNumber || null,
                    metadata: nextMetadata,
                    updated_at: nowIso,
                  })
                  .eq('id', txRecord.id)
                  .eq('status', 'pending')
                  .select('id')
                  .maybeSingle();

                if (transitioned) {
                  if (txRecord.payment_request_id) {
                    const { data: pr } = await supabaseAdmin
                      .from('payment_requests')
                      .select('*')
                      .eq('id', txRecord.payment_request_id)
                      .maybeSingle();

                    if (pr && pr.status === 'requested') {
                      const { data: updatedPr } = await supabaseAdmin
                        .from('payment_requests')
                        .update({
                          status: 'held_in_escrow',
                          payment_method: 'mpesa',
                          external_reference: result.mpesaReceiptNumber || null,
                          paid_at: nowIso,
                          updated_at: nowIso,
                        })
                        .eq('id', pr.id)
                        .eq('status', 'requested')
                        .select('id')
                        .maybeSingle();

                      if (updatedPr) {
                        if (pr.booking_id) {
                          await supabaseAdmin
                            .from('bookings')
                            .update({ escrow_status: 'held_in_escrow', updated_at: nowIso })
                            .eq('id', pr.booking_id);
                        }
                        const receiptNote = result.mpesaReceiptNumber ? ` (${result.mpesaReceiptNumber})` : '';
                        const systemText = `Payment of KSh ${Number(pr.amount_kes).toLocaleString()} via M-Pesa${receiptNote} received. Cherry is holding these funds safely in escrow and will release payout after the service is completed.`;
                        await supabaseAdmin.from('messages').insert({
                          id: `msg_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
                          conversation_id: pr.conversation_id,
                          sender_id: pr.client_id,
                          sender_role: 'system',
                          message_type: 'system',
                          payment_request_id: pr.id,
                          text: systemText,
                          read: false,
                          created_at: nowIso,
                        });
                        const { data: conv } = await supabaseAdmin
                          .from('conversations')
                          .select('unread_by_provider')
                          .eq('id', pr.conversation_id)
                          .maybeSingle();
                        await supabaseAdmin
                          .from('conversations')
                          .update({
                            last_message_text: systemText.slice(0, 600),
                            last_message_sender_id: pr.client_id,
                            unread_by_provider: Number(conv?.unread_by_provider || 0) + 1,
                            updated_at: nowIso,
                          })
                          .eq('id', pr.conversation_id);
                        await supabaseAdmin.from('notifications').insert({
                          id: `ntf_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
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
                  } else if (txRecord.booking_id) {
                    await supabaseAdmin
                      .from('bookings')
                      .update({ escrow_status: 'held_in_escrow', updated_at: nowIso })
                      .eq('id', txRecord.booking_id);
                  }
                }
              } else if (result.status === 'failed' || result.status === 'cancelled') {
                const failMessage =
                  result.message ||
                  (result.status === 'cancelled'
                    ? 'M-Pesa prompt was cancelled. No money was charged.'
                    : 'M-Pesa payment was not completed. No money was charged.');
                await supabaseAdmin
                  .from('payment_transactions')
                  .update({
                    status: result.status,
                    error_message: failMessage,
                    metadata: nextMetadata,
                    updated_at: nowIso,
                  })
                  .eq('id', txRecord.id)
                  .eq('status', 'pending');
              } else {
                await supabaseAdmin
                  .from('payment_transactions')
                  .update({ metadata: nextMetadata, updated_at: nowIso })
                  .eq('id', txRecord.id)
                  .eq('status', 'pending');
              }
            }

            return sendJsonResponse(res, 200, {
              ...result,
              transactionId,
            });
          }

          if (url === '/api/payments/payout' && req.method === 'POST') {
            const { isConfigured } = getGiftedPayConfig(giftedConfig);
            if (!isConfigured) {
              return sendJsonResponse(res, 503, {
                success: false,
                code: 'PAYMENT_GATEWAY_NOT_CONFIGURED',
                message: 'M-Pesa payment gateway is not configured.',
              });
            }

            const user = await verifyBearerUser(req, supabaseUrl, supabaseAnonKey);
            if (!user) {
              return sendJsonResponse(res, 401, { success: false, message: 'Unauthorized.' });
            }

            const body = await parseRequestBody(req);
            const phoneNumber = String(body.phoneNumber || '').trim();
            const amountKes = Math.round(Number(body.amountKes));

            if (!phoneNumber || !Number.isFinite(amountKes) || amountKes < 1) {
              return sendJsonResponse(res, 400, {
                success: false,
                message: 'Missing required parameters: phoneNumber and amountKes.',
              });
            }

            const result = await initiatePayout(
              {
                phoneNumber,
                amountKes,
                recipientName: String(body.recipientName || 'Cherry Companion').slice(0, 80),
                reference: String(body.reference || 'CHERRY_PAYOUT').slice(0, 40),
                remarks: body.remarks ? String(body.remarks).slice(0, 120) : undefined,
              },
              giftedConfig
            );

            return sendJsonResponse(res, result.success ? 200 : 400, result);
          }

          if (url === '/api/payments/refund' && req.method === 'POST') {
            const { isConfigured } = getGiftedPayConfig(giftedConfig);
            if (!isConfigured) {
              return sendJsonResponse(res, 503, {
                success: false,
                code: 'PAYMENT_GATEWAY_NOT_CONFIGURED',
                message: 'M-Pesa payment gateway is not configured.',
              });
            }

            const user = await verifyBearerUser(req, supabaseUrl, supabaseAnonKey);
            if (!user || !supabaseAdmin) {
              return sendJsonResponse(res, 401, { success: false, message: 'Unauthorized.' });
            }

            const { data: adminRow } = await supabaseAdmin
              .from('admins')
              .select('user_id')
              .eq('user_id', user.id)
              .maybeSingle();
            if (!adminRow) {
              return sendJsonResponse(res, 403, { success: false, message: 'Admin privileges required for refunds.' });
            }

            const body = await parseRequestBody(req);
            const { transactionId, amountKes, phoneNumber, reason } = body;
            if (!transactionId || !amountKes || !phoneNumber) {
              return sendJsonResponse(res, 400, {
                success: false,
                message: 'Missing transactionId, amountKes, or phoneNumber.',
              });
            }

            const result = await initiateRefund(
              {
                transactionId: String(transactionId),
                amountKes: Math.round(Number(amountKes)),
                phoneNumber: String(phoneNumber),
                reason: String(reason || 'Dispute Refund').slice(0, 160),
              },
              giftedConfig
            );

            return sendJsonResponse(res, result.success ? 200 : 400, result);
          }

          next();
        } catch (error) {
          sendJsonResponse(res, 500, {
            success: false,
            message: error instanceof Error ? error.message : 'Server error processing payment API request.',
          });
        }
      });
    },
  };
}
