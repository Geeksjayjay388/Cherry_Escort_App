/**
 * GIFTEDPAY API INTEGRATION SERVICE (SERVER & EDGE SIDE HELPER)
 * Handles M-Pesa STK Push collection, status verification, B2C payouts, and refunds via GiftedPay API.
 * Never exposes API keys or secrets to frontend client.
 */

export interface StkPushOptions {
  phoneNumber: string;
  amountKes: number;
  accountReference: string;
  transactionDesc: string;
  callbackUrl?: string;
  metadata?: Record<string, any>;
}

export interface StkPushResult {
  success: boolean;
  transactionId: string;
  checkoutRequestId?: string;
  mpesaReceiptNumber?: string;
  message: string;
  isSimulated?: boolean;
}

export interface PaymentStatusResult {
  success: boolean;
  status: 'pending' | 'completed' | 'failed' | 'cancelled';
  transactionId: string;
  mpesaReceiptNumber?: string;
  amountKes?: number;
  phoneNumber?: string;
  message?: string;
  rawResponse?: any;
  isSimulated?: boolean;
}

export interface PayoutOptions {
  phoneNumber: string;
  amountKes: number;
  recipientName: string;
  reference: string;
  remarks?: string;
}

export interface PayoutResult {
  success: boolean;
  payoutId: string;
  mpesaReceiptNumber?: string;
  message: string;
  isSimulated?: boolean;
}

export interface RefundOptions {
  transactionId: string;
  amountKes: number;
  phoneNumber: string;
  reason: string;
}

export interface RefundResult {
  success: boolean;
  refundId: string;
  message: string;
  isSimulated?: boolean;
}

import { normalizeKenyanPhoneNumber, isValidKenyanPhone } from '../utils/mpesa';
export { normalizeKenyanPhoneNumber, isValidKenyanPhone };

export interface GiftedPayServerConfig {
  baseUrl?: string;
  apiKey?: string;
  webhookSecret?: string;
  stkPushPath?: string;
  queryPath?: string;
  payoutPath?: string;
  refundPath?: string;
}

const DEFAULT_GIFTED_API_BASE_URL = 'https://mpesa.gifted.co.ke/api';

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

function isPlaceholderValue(val: string): boolean {
  const trimmed = stripWrappingQuotes(val);
  return !trimmed || trimmed === 'YOUR_GIFTED_API_KEY' || trimmed === 'YOUR_WEBHOOK_SECRET';
}

function normalizeEndpointPath(raw: string | undefined, fallback: string): string {
  const value = stripWrappingQuotes(raw || fallback);
  if (!value) return fallback;
  const withLeadingSlash = value.startsWith('/') ? value : `/${value}`;
  return withLeadingSlash.replace(/\/+$/, '') || fallback;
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

/**
 * Helper to retrieve GiftedPay credentials from explicit server config or process.env.
 */
export function getGiftedPayConfig(overrides?: GiftedPayServerConfig) {
  const rawBaseUrl = stripWrappingQuotes(overrides?.baseUrl || process.env.GIFTED_API_BASE_URL || DEFAULT_GIFTED_API_BASE_URL);
  const baseUrl = rawBaseUrl.replace(/\/+$/, '');
  const stkPushPath = normalizeEndpointPath(overrides?.stkPushPath || process.env.GIFTED_STK_PUSH_PATH, '/payments/process');
  const queryPath = normalizeEndpointPath(overrides?.queryPath || process.env.GIFTED_QUERY_PATH, '/payments/verify');
  const payoutPath = normalizeEndpointPath(overrides?.payoutPath || process.env.GIFTED_PAYOUT_PATH, '/b2c/payout');
  const refundPath = normalizeEndpointPath(overrides?.refundPath || process.env.GIFTED_REFUND_PATH, '/refund');
  const apiKey = stripWrappingQuotes(overrides?.apiKey || process.env.GIFTED_API_KEY || '');
  const rawWebhookSecret = stripWrappingQuotes(overrides?.webhookSecret || process.env.GIFTED_WEBHOOK_SECRET || '');
  const webhookSecret = isPlaceholderValue(rawWebhookSecret) ? '' : rawWebhookSecret;
  const isConfigured = !isPlaceholderValue(apiKey);

  return { baseUrl, stkPushPath, queryPath, payoutPath, refundPath, apiKey, webhookSecret, isConfigured };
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

/**
 * Initiates M-Pesa STK Push prompt to user's mobile device via GiftedPay API.
 */
export async function initiateStkPush(
  options: StkPushOptions,
  configOverrides?: GiftedPayServerConfig
): Promise<StkPushResult> {
  const { baseUrl, stkPushPath, apiKey, isConfigured } = getGiftedPayConfig(configOverrides);
  const phone = normalizeKenyanPhoneNumber(options.phoneNumber);

  if (!isValidKenyanPhone(phone)) {
    return {
      success: false,
      transactionId: '',
      message: 'Invalid M-Pesa phone number format. Please use 07XXXXXXXX or 01XXXXXXXX.',
    };
  }

  if (!Number.isFinite(options.amountKes) || Math.round(options.amountKes) < 1) {
    return {
      success: false,
      transactionId: '',
      message: 'Payment amount must be at least KSh 1.',
    };
  }

  if (!isConfigured) {
    return {
      success: false,
      transactionId: '',
      message: 'M-Pesa payment gateway is not configured. Set GIFTED_API_KEY in server environment or Supabase Edge Function secrets.',
    };
  }

  try {
    const stkPayload: Record<string, unknown> = {
      phone_number: phone,
      amount: Math.round(options.amountKes),
      account_reference: options.accountReference || 'CHERRY ESCROW',
      transaction_desc: options.transactionDesc || 'Cherry Escrow Booking Payment',
    };
    if (options.callbackUrl) {
      stkPayload.callback_url = options.callbackUrl;
    }

    const response = await fetch(`${baseUrl}${stkPushPath}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`,
      },
      body: JSON.stringify(stkPayload),
    });

    const data = safeParseJson(await response.text());

    if (
      response.ok &&
      (data.success === true ||
        data.status === 'success' ||
        data.status === 'pending' ||
        data.ResponseCode === '0' ||
        data.ResponseCode === 0 ||
        Boolean(data.checkout_request_id) ||
        Boolean(data.CheckoutRequestID))
    ) {
      const txId = String(
        data.checkout_request_id || data.CheckoutRequestID || data.transaction_id || data.checkout_id || `GP_${Date.now()}`
      );
      return {
        success: true,
        transactionId: txId,
        checkoutRequestId: data.checkout_request_id || data.CheckoutRequestID || data.checkout_id,
        message: data.message || data.CustomerMessage || `STK Push prompt sent to ${phone}. Enter your M-Pesa PIN to complete.`,
      };
    }

    const rawMsg = String(data.detail || data.message || data.error || data.errorMessage || `GiftedPay M-Pesa STK Push failed (HTTP ${response.status}).`);
    const friendlyMsg = /cannot\s+post/i.test(rawMsg)
      ? `GiftedPay STK Push endpoint (${stkPushPath}) was not found on ${baseUrl}. Confirm the exact endpoint path in your GiftedPay API Docs and set GIFTED_STK_PUSH_PATH.`
      : response.status === 401
      ? `GiftedPay rejected the API key (${rawMsg}). Verify GIFTED_API_KEY matches your app key with no extra quotes or spaces.`
      : rawMsg;

    return {
      success: false,
      transactionId: String(data.transaction_id || ''),
      message: friendlyMsg,
    };
  } catch (error) {
    return {
      success: false,
      transactionId: '',
      message: error instanceof Error ? error.message : 'Network error connecting to GiftedPay API.',
    };
  }
}

/**
 * Queries payment status for a transaction from GiftedPay API.
 */
export async function queryTransactionStatus(
  transactionId: string,
  configOverrides?: GiftedPayServerConfig
): Promise<PaymentStatusResult> {
  const { baseUrl, queryPath, apiKey, isConfigured } = getGiftedPayConfig(configOverrides);

  if (!isConfigured) {
    return {
      success: false,
      status: 'pending',
      transactionId,
    };
  }

  try {
    const response = await fetch(`${baseUrl}${queryPath}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        checkoutRequestId: transactionId,
      }),
    });

    const data = safeParseJson(await response.text());

    if (response.ok && data) {
      const nested = data.data && typeof data.data === 'object' ? (data.data as Record<string, any>) : {};
      const statusText = String(data.status || nested.status || '').toLowerCase();
      const resultCode = nested.result_code ?? data.ResultCode ?? data.result_code ?? data.resultCode;
      const resultDesc = String(nested.result_desc || data.ResultDesc || data.result_desc || data.message || '').trim();
      const isComplete =
        statusText === 'completed' ||
        statusText === 'success' ||
        statusText === 'paid' ||
        resultCode === '0' ||
        resultCode === 0;

      const isCancelled = statusText === 'cancelled' || statusText === 'canceled' || String(resultCode) === '1032';
      const isTimeout = statusText === 'timeout' || String(resultCode) === '1037';
      const isFailed =
        statusText === 'failed' ||
        isCancelled ||
        isTimeout ||
        (resultCode !== undefined && resultCode !== null && resultCode !== '' && String(resultCode) !== '0');

      const message = isComplete
        ? 'Payment confirmed and secured in Cherry escrow.'
        : isCancelled
        ? resultDesc || 'M-Pesa prompt was cancelled.'
        : isTimeout
        ? resultDesc || 'M-Pesa prompt timed out. Please try again.'
        : isFailed
        ? resultDesc || 'M-Pesa payment was not completed.'
        : undefined;

      return {
        success: true,
        status: isComplete ? 'completed' : isCancelled ? 'cancelled' : isFailed ? 'failed' : 'pending',
        transactionId,
        mpesaReceiptNumber:
          nested.mpesa_receipt_number || data.mpesa_receipt_number || data.MpesaReceiptNumber || data.receipt_number,
        amountKes: nested.amount ?? data.amount ? Number(nested.amount ?? data.amount) : undefined,
        phoneNumber: nested.phone_number || data.phone_number || data.phoneNumber,
        message,
        rawResponse: data,
      };
    }

    return {
      success: false,
      status: 'pending',
      transactionId,
    };
  } catch {
    return {
      success: false,
      status: 'pending',
      transactionId,
    };
  }
}

/**
 * Initiates B2C M-Pesa payout to provider phone number via GiftedPay API.
 */
export async function initiatePayout(
  options: PayoutOptions,
  configOverrides?: GiftedPayServerConfig
): Promise<PayoutResult> {
  const { baseUrl, payoutPath, apiKey, isConfigured } = getGiftedPayConfig(configOverrides);
  const phone = normalizeKenyanPhoneNumber(options.phoneNumber);

  if (!isValidKenyanPhone(phone)) {
    return {
      success: false,
      payoutId: '',
      message: 'Invalid recipient M-Pesa phone number.',
    };
  }

  if (!isConfigured) {
    return {
      success: false,
      payoutId: '',
      message: 'M-Pesa payment gateway is not configured. Set GIFTED_API_KEY in server environment or Supabase Edge Function secrets.',
    };
  }

  try {
    const response = await fetch(`${baseUrl}${payoutPath}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`,
        'X-API-KEY': apiKey,
      },
      body: JSON.stringify({
        phone_number: phone,
        amount: Math.round(options.amountKes),
        recipient_name: options.recipientName,
        reference: options.reference,
        remarks: options.remarks || 'Cherry Companion Payout',
      }),
    });

    const data = safeParseJson(await response.text());

    if (response.ok && (data.success === true || data.status === 'success' || data.ResponseCode === '0' || data.ResponseCode === 0)) {
      return {
        success: true,
        payoutId: String(data.payout_id || data.transaction_id || `PO_${Date.now()}`),
        mpesaReceiptNumber: data.mpesa_receipt_number || data.MpesaReceiptNumber,
        message: data.message || `Payout of KSh ${Math.round(options.amountKes).toLocaleString()} sent to ${phone}.`,
      };
    }

    return {
      success: false,
      payoutId: '',
      message: data.detail || data.message || data.error || data.errorMessage || `GiftedPay payout failed (HTTP ${response.status}).`,
    };
  } catch (error) {
    return {
      success: false,
      payoutId: '',
      message: error instanceof Error ? error.message : 'Network error during payout.',
    };
  }
}

/**
 * Initiates M-Pesa refund for a transaction via GiftedPay API.
 */
export async function initiateRefund(
  options: RefundOptions,
  configOverrides?: GiftedPayServerConfig
): Promise<RefundResult> {
  const { baseUrl, refundPath, apiKey, isConfigured } = getGiftedPayConfig(configOverrides);
  const phone = normalizeKenyanPhoneNumber(options.phoneNumber);

  if (!isValidKenyanPhone(phone)) {
    return {
      success: false,
      refundId: '',
      message: 'Invalid refund recipient M-Pesa phone number.',
    };
  }

  if (!isConfigured) {
    return {
      success: false,
      refundId: '',
      message: 'M-Pesa payment gateway is not configured. Set GIFTED_API_KEY in server environment or Supabase Edge Function secrets.',
    };
  }

  try {
    const response = await fetch(`${baseUrl}${refundPath}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`,
        'X-API-KEY': apiKey,
      },
      body: JSON.stringify({
        transaction_id: options.transactionId,
        amount: Math.round(options.amountKes),
        phone_number: phone,
        reason: options.reason,
      }),
    });

    const data = safeParseJson(await response.text());

    if (response.ok && (data.success === true || data.status === 'success')) {
      return {
        success: true,
        refundId: String(data.refund_id || `RF_${Date.now()}`),
        message: data.message || `Refund of KSh ${Math.round(options.amountKes).toLocaleString()} issued to ${phone}.`,
      };
    }

    return {
      success: false,
      refundId: '',
      message: data.detail || data.message || data.error || 'Refund could not be issued.',
    };
  } catch (error) {
    return {
      success: false,
      refundId: '',
      message: error instanceof Error ? error.message : 'Network error issuing refund.',
    };
  }
}
