/**
 * MOBILE PAYMENT SERVICE FOR GIFTEDPAY M-PESA
 * Sends authenticated requests directly to the Supabase Edge Function (`gifted-pay`).
 * Never stores GiftedPay API keys or Supabase service-role keys on device.
 */

import {
  clearCorruptSupabaseSession,
  isInvalidRefreshTokenError,
  supabase,
} from '../lib/supabase';
import { normalizeKenyanPhoneNumber, isValidKenyanPhone } from '../utils/mpesa';

export interface MobileStkRequestPayload {
  phoneNumber: string;
  amountKes: number;
  accountReference: string;
  transactionDesc: string;
  paymentRequestId?: string;
  bookingId?: string;
}

export interface MobileStkResponse {
  success: boolean;
  transactionId: string;
  checkoutRequestId?: string;
  message: string;
  code?: string;
}

export interface MobileVerifyResponse {
  success: boolean;
  status: 'pending' | 'completed' | 'failed' | 'cancelled';
  transactionId: string;
  mpesaReceiptNumber?: string;
  message?: string;
}

function getEdgeFunctionBaseUrl(): string {
  const url = (process.env.EXPO_PUBLIC_SUPABASE_URL || '').trim().replace(/\/+$/, '');
  return url ? `${url}/functions/v1/gifted-pay` : '';
}

function getAnonKey(): string {
  return (process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY || '').trim();
}

function parseGatewayResponseText(text: string, status: number): Record<string, any> {
  if (!text) return {};
  try {
    const parsed = JSON.parse(text);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    const cleaned =
      /^<!doctype\s+html|^<html/i.test(text.trim()) || /<pre[\s>]/i.test(text)
        ? (
            text.match(/<pre[^>]*>([\s\S]*?)<\/pre>/i)?.[1] ||
            text
              .replace(/<script[\s\S]*?<\/script>/gi, ' ')
              .replace(/<style[\s\S]*?<\/style>/gi, ' ')
          )
            .replace(/<[^>]+>/g, ' ')
            .replace(/\s+/g, ' ')
            .trim()
            .slice(0, 200)
        : text.slice(0, 200);
    return { success: false, message: cleaned || `HTTP ${status}` };
  }
}

async function getAuthHeaders(forceRefresh = false): Promise<Record<string, string>> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  const anonKey = getAnonKey();
  if (anonKey) {
    headers.apikey = anonKey;
  }
  if (!supabase) return headers;

  let token: string | undefined;
  try {
    if (forceRefresh) {
      const { data: refreshed, error: refreshErr } = await supabase.auth.refreshSession();
      if (refreshErr && isInvalidRefreshTokenError(refreshErr)) {
        await clearCorruptSupabaseSession(supabase);
        return headers;
      }
      token = refreshed.session?.access_token;
    } else {
      const { data, error: sessionErr } = await supabase.auth.getSession();
      if (sessionErr && isInvalidRefreshTokenError(sessionErr)) {
        await clearCorruptSupabaseSession(supabase);
        return headers;
      }

      const session = data.session;
      const nowSec = Math.floor(Date.now() / 1000);
      if (
        session?.access_token &&
        (!session.expires_at || session.expires_at > nowSec + 180)
      ) {
        token = session.access_token;
      } else if (session?.refresh_token) {
        const { data: refreshed, error: refreshErr } = await supabase.auth.refreshSession();
        if (refreshErr && isInvalidRefreshTokenError(refreshErr)) {
          await clearCorruptSupabaseSession(supabase);
          return headers;
        }
        token = refreshed.session?.access_token;
      } else {
        token = session?.access_token;
      }
    }
  } catch (err) {
    if (isInvalidRefreshTokenError(err)) {
      await clearCorruptSupabaseSession(supabase);
      return headers;
    }
  }

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  return headers;
}

async function callMobilePaymentEndpoint(
  route: string,
  payload: Record<string, unknown>
): Promise<{ ok: boolean; status: number; data: Record<string, any> }> {
  const base = getEdgeFunctionBaseUrl();
  if (!base) {
    return {
      ok: false,
      status: 503,
      data: {
        success: false,
        message: 'Supabase URL is not configured for M-Pesa checkout.',
      },
    };
  }

  const anonKey = getAnonKey();
  if (!anonKey) {
    return {
      ok: false,
      status: 503,
      data: {
        success: false,
        message:
          'Supabase API key (EXPO_PUBLIC_SUPABASE_ANON_KEY) is missing in this mobile build. Add it to your EAS environment variables and rebuild.',
      },
    };
  }

  try {
    let headers = await getAuthHeaders(false);
    if (!headers.Authorization) {
      headers = await getAuthHeaders(true);
    }
    if (!headers.Authorization) {
      return {
        ok: false,
        status: 401,
        data: {
          success: false,
          message: 'Your sign-in session expired. Please sign out and sign back in to continue.',
        },
      };
    }

    let res = await fetch(`${base}${route}`, {
      method: 'POST',
      headers,
      body: JSON.stringify(payload),
    });

    if (res.status === 401 && supabase) {
      const refreshedHeaders = await getAuthHeaders(true);
      if (refreshedHeaders.Authorization) {
        res = await fetch(`${base}${route}`, {
          method: 'POST',
          headers: refreshedHeaders,
          body: JSON.stringify(payload),
        });
      }
    }

    const text = await res.text();
    const data = parseGatewayResponseText(text, res.status);

    if (typeof data.message === 'string' && /no api key found/i.test(data.message)) {
      return {
        ok: false,
        status: res.status || 401,
        data: {
          success: false,
          message:
            'Missing Supabase API key header. Verify EXPO_PUBLIC_SUPABASE_ANON_KEY is set in this build and redeploy gifted-pay with --no-verify-jwt.',
        },
      };
    }

    if (res.status === 401) {
      return {
        ok: false,
        status: 401,
        data: {
          success: false,
          message:
            'Your session expired or was signed out. Please sign out and sign back in once to pay via M-Pesa.',
        },
      };
    }

    return { ok: res.ok, status: res.status, data };
  } catch (error) {
    return {
      ok: false,
      status: 0,
      data: {
        success: false,
        message:
          error instanceof Error ? error.message : 'Network error connecting to M-Pesa service.',
      },
    };
  }
}

export async function requestMobileMpesaStkPush(
  payload: MobileStkRequestPayload
): Promise<MobileStkResponse> {
  const phone = normalizeKenyanPhoneNumber(payload.phoneNumber);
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

  const result = await callMobilePaymentEndpoint('/stk-push', {
    phoneNumber: phone,
    amountKes: Math.round(payload.amountKes),
    accountReference: cleanRef,
    transactionDesc: cleanDesc,
    paymentRequestId: payload.paymentRequestId,
    bookingId: payload.bookingId,
  });

  const rawMsg = String(
    result.data.message ||
      (result.ok ? 'STK Push sent.' : 'Could not initiate M-Pesa payment.')
  );
  const friendlyMsg =
    !result.data.success && /request failed with status code 5\d\d/i.test(rawMsg)
      ? 'M-Pesa gateway (GiftedPay / I&M Bank) returned a temporary server error (500). Please wait a moment and try again.'
      : rawMsg;

  return {
    success: Boolean(result.data.success),
    transactionId: String(result.data.transactionId || ''),
    checkoutRequestId: result.data.checkoutRequestId,
    message: friendlyMsg,
    code: result.data.code,
  };
}

export async function verifyMobileMpesaPayment(
  transactionId: string
): Promise<MobileVerifyResponse> {
  const result = await callMobilePaymentEndpoint('/verify', { transactionId });
  const status = result.data.status || 'pending';

  return {
    success: Boolean(result.ok && result.data.success),
    status,
    transactionId,
    mpesaReceiptNumber: result.data.mpesaReceiptNumber,
    message: result.data.message,
  };
}
