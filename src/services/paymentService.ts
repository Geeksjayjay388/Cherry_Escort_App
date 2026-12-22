/**
 * WEB PAYMENT SERVICE FOR GIFTEDPAY M-PESA
 * Sends authenticated requests to the local server plugin during development
 * and automatically uses the Supabase Edge Function (`gifted-pay`) in production.
 */

import { supabase } from '../lib/supabase';
import { normalizeKenyanPhoneNumber, isValidKenyanPhone } from '../utils/mpesa';

export interface StkRequestPayload {
  phoneNumber: string;
  amountKes: number;
  accountReference: string;
  transactionDesc: string;
  callbackUrl?: string;
  bookingId?: string;
  paymentRequestId?: string;
}

export interface StkRequestResponse {
  success: boolean;
  transactionId: string;
  checkoutRequestId?: string;
  mpesaReceiptNumber?: string;
  message: string;
  code?: string;
  recordedByServer?: boolean;
}

export interface VerificationResponse {
  success: boolean;
  status: 'pending' | 'completed' | 'failed' | 'cancelled';
  transactionId: string;
  mpesaReceiptNumber?: string;
  amountKes?: number;
  message?: string;
}

export interface PayoutRequestPayload {
  phoneNumber: string;
  amountKes: number;
  recipientName: string;
  reference: string;
}

export interface PayoutResponse {
  success: boolean;
  payoutId: string;
  mpesaReceiptNumber?: string;
  message: string;
}

export interface GatewayStatus {
  configured: boolean;
  gateway: string;
  mode: 'live' | 'unconfigured';
}

function getEdgeFunctionBaseUrl(): string {
  const url = (import.meta.env.VITE_SUPABASE_URL || '').trim().replace(/\/+$/, '');
  return url ? `${url}/functions/v1/gifted-pay` : '';
}

function getSupabaseAnonKey(): string {
  return (import.meta.env.VITE_SUPABASE_ANON_KEY || '').trim();
}

async function getAuthHeaders(forceRefresh = false): Promise<Record<string, string>> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  const anonKey = getSupabaseAnonKey();
  if (anonKey) {
    headers.apikey = anonKey;
  }
  if (supabase) {
    let token: string | undefined;
    if (forceRefresh) {
      const { data: refreshed } = await supabase.auth.refreshSession();
      token = refreshed.session?.access_token;
    } else {
      const { data } = await supabase.auth.getSession();
      const session = data.session;
      const nowSec = Math.floor(Date.now() / 1000);
      if (session?.access_token && (!session.expires_at || session.expires_at > nowSec + 60)) {
        token = session.access_token;
      } else {
        const { data: refreshed } = await supabase.auth.refreshSession();
        token = refreshed.session?.access_token || session?.access_token;
      }
    }
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }
  }
  return headers;
}

async function callPaymentEndpoint(
  route: string,
  init: RequestInit
): Promise<{ ok: boolean; status: number; data: Record<string, any> }> {
  const edgeBase = getEdgeFunctionBaseUrl();
  const candidates: string[] = [];

  if (import.meta.env.DEV) {
    candidates.push(`/api/payments${route}`);
  }
  if (edgeBase) {
    candidates.push(`${edgeBase}${route}`);
  }
  if (!import.meta.env.DEV && !edgeBase) {
    candidates.push(`/api/payments${route}`);
  }

  let lastResult: { ok: boolean; status: number; data: Record<string, any> } = {
    ok: false,
    status: 503,
    data: { success: false, message: 'Payment service is unavailable.' },
  };

  const anonKey = getSupabaseAnonKey();
  let requestInit = init;
  if (route !== '/config-status') {
    const existingHeaders = new Headers(init.headers);
    if (!existingHeaders.get('Authorization')) {
      const refreshedHeaders = await getAuthHeaders(true);
      if (!refreshedHeaders.Authorization) {
        return {
          ok: false,
          status: 401,
          data: {
            success: false,
            message: 'Your sign-in session expired. Please sign out and sign back in to continue.',
          },
        };
      }
      requestInit = { ...init, headers: refreshedHeaders };
    }
  }

  for (const endpoint of candidates) {
    if (endpoint.includes('/functions/v1/') && !anonKey) {
      lastResult = {
        ok: false,
        status: 503,
        data: {
          success: false,
          message: 'Payment service key (VITE_SUPABASE_ANON_KEY) is missing in this web build.',
        },
      };
      continue;
    }
    try {
      let res = await fetch(endpoint, requestInit);
      if (res.status === 401 && supabase && route !== '/config-status') {
        const refreshedHeaders = await getAuthHeaders(true);
        if (refreshedHeaders.Authorization) {
          res = await fetch(endpoint, { ...requestInit, headers: refreshedHeaders });
        }
      }
      const text = await res.text();
      let parsed: Record<string, any> = {};
      try {
        parsed = text ? JSON.parse(text) : {};
      } catch {
        const cleaned = /^<!doctype\s+html|^<html/i.test(text.trim()) || /<pre[\s>]/i.test(text)
          ? (text.match(/<pre[^>]*>([\s\S]*?)<\/pre>/i)?.[1] || text.replace(/<script[\s\S]*?<\/script>/gi, ' ').replace(/<style[\s\S]*?<\/style>/gi, ' '))
              .replace(/<[^>]+>/g, ' ')
              .replace(/\s+/g, ' ')
              .trim()
              .slice(0, 200)
          : text.slice(0, 200);
        parsed = { success: false, message: cleaned || `HTTP ${res.status}` };
      }
      if (typeof parsed.message === 'string' && /no api key found/i.test(parsed.message)) {
        parsed = {
          ...parsed,
          success: false,
          message:
            'Missing Supabase API key header. Verify VITE_SUPABASE_ANON_KEY is set and redeploy gifted-pay with --no-verify-jwt.',
        };
      }
      lastResult = { ok: res.ok, status: res.status, data: parsed };

      // If dev middleware isn't configured or endpoint not deployed, try next candidate
      if (res.status === 404 || parsed.code === 'PAYMENT_GATEWAY_NOT_CONFIGURED') {
        continue;
      }
      return lastResult;
    } catch (error) {
      lastResult = {
        ok: false,
        status: 0,
        data: {
          success: false,
          message: error instanceof Error ? error.message : 'Network error connecting to payment gateway.',
        },
      };
    }
  }

  return lastResult;
}

/**
 * Checks backend Payment Gateway & API Key configuration status.
 */
export async function getGatewayConfigStatus(): Promise<GatewayStatus> {
  const anonKey = getSupabaseAnonKey();
  const headers: Record<string, string> = anonKey ? { apikey: anonKey } : {};
  const result = await callPaymentEndpoint('/config-status', { method: 'GET', headers });
  if (result.ok && typeof result.data.configured === 'boolean') {
    return {
      configured: result.data.configured,
      gateway: result.data.gateway || 'GiftedPay M-Pesa API',
      mode: result.data.configured ? 'live' : 'unconfigured',
    };
  }
  return { configured: false, gateway: 'GiftedPay M-Pesa API', mode: 'unconfigured' };
}

/**
 * Triggers M-Pesa STK Push prompt on client's mobile device.
 */
export async function requestMpesaStkPush(payload: StkRequestPayload): Promise<StkRequestResponse> {
  const phone = normalizeKenyanPhoneNumber(payload.phoneNumber);


  // Additional client validation: ensure phone is not empty and has reasonable length
   if (!phone || phone.length < 10) {
     return {
       success: false,
       transactionId: "",
       message: "Phone number is too short. Please enter a valid Kenyan M-Pesa number (e.g. 0712345678 or 254712345678).",
     };
   }

  if (!isValidKenyanPhone(phone)) {
    return {
      success: false,
      transactionId: '',
      message: 'Please enter a valid Kenyan M-Pesa number (e.g. 0712345678 or 254712345678).',
    };
  }

  const cleanRef = (payload.accountReference || 'CHERRYESCROW').replace(/[^A-Za-z0-9]/g, '').toUpperCase().slice(0, 12) || 'CHERRYESCROW';
  const cleanDesc = (payload.transactionDesc || 'Cherry Escrow')
    .replace(/&/g, ' and ')
    .replace(/[^A-Za-z0-9 ]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 13)
    .trim() || 'Cherry Escrow';

  const headers = await getAuthHeaders();
  const result = await callPaymentEndpoint('/stk-push', {
    method: 'POST',
    headers,
    body: JSON.stringify({
      phoneNumber: phone,
      amountKes: Math.round(payload.amountKes),
      accountReference: cleanRef,
      transactionDesc: cleanDesc,
      callbackUrl: payload.callbackUrl,
      paymentRequestId: payload.paymentRequestId,
      bookingId: payload.bookingId,
      metadata: {
        bookingId: payload.bookingId,
        paymentRequestId: payload.paymentRequestId,
      },
    }),
  });

  const rawMsg = String(result.data.message || (result.ok ? 'STK Push sent.' : 'Could not initiate M-Pesa payment.'));
  const friendlyMsg =
    !result.data.success && /request failed with status code 5\d\d/i.test(rawMsg)
      ? 'M-Pesa gateway (GiftedPay / I&M Bank) returned a temporary server error (500). Please wait a moment and try again.'
      : rawMsg;

  return {
    success: Boolean(result.data.success),
    transactionId: String(result.data.transactionId || ''),
    checkoutRequestId: result.data.checkoutRequestId,
    mpesaReceiptNumber: result.data.mpesaReceiptNumber,
    message: friendlyMsg,
    code: result.data.code,
    recordedByServer: Boolean(result.data.recordedByServer),
  };
}

/**
 * Polls or verifies transaction status for a given transaction ID.
 */
export async function verifyMpesaPayment(transactionId: string): Promise<VerificationResponse> {
  const headers = await getAuthHeaders();
  const result = await callPaymentEndpoint('/verify', {
    method: 'POST',
    headers,
    body: JSON.stringify({ transactionId }),
  });

  return {
    success: Boolean(result.ok && result.data.success),
    status: result.data.status || 'pending',
    transactionId,
    mpesaReceiptNumber: result.data.mpesaReceiptNumber,
    amountKes: result.data.amountKes,
    message: result.data.message,
  };
}

/**
 * Sends B2C M-Pesa Payout to provider's mobile device.
 */
export async function requestProviderPayout(payload: PayoutRequestPayload): Promise<PayoutResponse> {
  const phone = normalizeKenyanPhoneNumber(payload.phoneNumber);

  if (!isValidKenyanPhone(phone)) {
    return {
      success: false,
      payoutId: '',
      message: 'Invalid provider M-Pesa recipient phone number.',
    };
  }

  const headers = await getAuthHeaders();
  const result = await callPaymentEndpoint('/payout', {
    method: 'POST',
    headers,
    body: JSON.stringify({
      phoneNumber: phone,
      amountKes: Math.round(payload.amountKes),
      recipientName: payload.recipientName,
      reference: payload.reference,
    }),
  });

  return {
    success: Boolean(result.data.success),
    payoutId: String(result.data.payoutId || ''),
    mpesaReceiptNumber: result.data.mpesaReceiptNumber,
    message: String(result.data.message || (result.ok ? 'Payout initiated.' : 'Payout could not be processed.')),
  };
}

/**
 * Issues M-Pesa refund for a transaction (admin only).
 */
export async function requestPaymentRefund(
  transactionId: string,
  amountKes: number,
  phoneNumber: string,
  reason: string
) {
  const headers = await getAuthHeaders();
  const result = await callPaymentEndpoint('/refund', {
    method: 'POST',
    headers,
    body: JSON.stringify({
      transactionId,
      amountKes: Math.round(amountKes),
      phoneNumber: normalizeKenyanPhoneNumber(phoneNumber),
      reason,
    }),
  });

  return result.data;
}
