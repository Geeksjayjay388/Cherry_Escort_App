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

async function getAuthHeaders(forceRefresh = false): Promise<Record<string, string>> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  const anonKey = getAnonKey();
  if (anonKey) {
    headers.apikey = anonKey;
  }
  if (supabase) {
    let token: string | undefined;
    const { data, error: sessionErr } = await supabase.auth.getSession();
    if (sessionErr && isInvalidRefreshTokenError(sessionErr)) {
      await clearCorruptSupabaseSession(supabase);
      return headers;
    }

    const session = data.session;
    const nowSec = Math.floor(Date.now() / 1000);
    if (
      !forceRefresh &&
      session?.access_token &&
      (!session.expires_at || session.expires_at > nowSec + 60)
    ) {
      token = session.access_token;
    } else if (session?.refresh_token) {
      const { data: refreshed, error: refreshErr } = await supabase.auth.refreshSession();
      if (refreshErr && isInvalidRefreshTokenError(refreshErr)) {
        await clearCorruptSupabaseSession(supabase);
        return headers;
      }
      token = refreshed.session?.access_token || session.access_token;
    } else {
      token = session?.access_token;
    }
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }
  }
  return headers;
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

  const base = getEdgeFunctionBaseUrl();
  if (!base) {
    return {
      success: false,
      transactionId: '',
      message: 'Supabase URL is not configured for M-Pesa checkout.',
    };
  }

  try {
    const headers = await getAuthHeaders();
    const res = await fetch(`${base}/stk-push`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        phoneNumber: phone,
        amountKes: Math.round(payload.amountKes),
        accountReference: payload.accountReference,
        transactionDesc: payload.transactionDesc,
        paymentRequestId: payload.paymentRequestId,
        bookingId: payload.bookingId,
      }),
    });

    const text = await res.text();
    let data: Record<string, any> = {};
    try {
      data = text ? JSON.parse(text) : {};
    } catch {
      const cleaned = /^<!doctype\s+html|^<html/i.test(text.trim()) || /<pre[\s>]/i.test(text)
        ? (text.match(/<pre[^>]*>([\s\S]*?)<\/pre>/i)?.[1] || text.replace(/<script[\s\S]*?<\/script>/gi, ' ').replace(/<style[\s\S]*?<\/style>/gi, ' '))
            .replace(/<[^>]+>/g, ' ')
            .replace(/\s+/g, ' ')
            .trim()
            .slice(0, 200)
        : text.slice(0, 200);
      data = { success: false, message: cleaned || `HTTP ${res.status}` };
    }

    return {
      success: Boolean(data.success),
      transactionId: String(data.transactionId || ''),
      checkoutRequestId: data.checkoutRequestId,
      message: String(data.message || (res.ok ? 'STK Push sent.' : 'Could not initiate M-Pesa payment.')),
      code: data.code,
    };
  } catch (error) {
    return {
      success: false,
      transactionId: '',
      message: error instanceof Error ? error.message : 'Network error connecting to M-Pesa service.',
    };
  }
}

export async function verifyMobileMpesaPayment(
  transactionId: string
): Promise<MobileVerifyResponse> {
  const base = getEdgeFunctionBaseUrl();
  if (!base) {
    return { success: false, status: 'pending', transactionId };
  }

  try {
    const headers = await getAuthHeaders();
    const res = await fetch(`${base}/verify`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ transactionId }),
    });
    const text = await res.text();
    let data: Record<string, any> = {};
    try {
      data = text ? JSON.parse(text) : {};
    } catch {
      data = {};
    }

    return {
      success: Boolean(data.success),
      status: data.status || 'pending',
      transactionId,
      mpesaReceiptNumber: data.mpesaReceiptNumber,
      message: data.message,
    };
  } catch {
    return { success: false, status: 'pending', transactionId };
  }
}
