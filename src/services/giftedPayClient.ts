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
}

const DEFAULT_GIFTED_API_BASE_URL = 'https://mpesa.gifted.co.ke/api';

function isPlaceholderValue(val: string): boolean {
  const trimmed = val.trim();
  return !trimmed || trimmed === 'YOUR_GIFTED_API_KEY' || trimmed === 'YOUR_WEBHOOK_SECRET';
}

/**
 * Helper to retrieve GiftedPay credentials from explicit server config or process.env.
 */
export function getGiftedPayConfig(overrides?: GiftedPayServerConfig) {
  const rawBaseUrl = (overrides?.baseUrl || process.env.GIFTED_API_BASE_URL || DEFAULT_GIFTED_API_BASE_URL).trim();
  const baseUrl = rawBaseUrl.replace(/\/+$/, '');
  const apiKey = (overrides?.apiKey || process.env.GIFTED_API_KEY || '').trim();
  const rawWebhookSecret = (overrides?.webhookSecret || process.env.GIFTED_WEBHOOK_SECRET || '').trim();
  const webhookSecret = isPlaceholderValue(rawWebhookSecret) ? '' : rawWebhookSecret;
  const isConfigured = !isPlaceholderValue(apiKey);

  return { baseUrl, apiKey, webhookSecret, isConfigured };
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

/**
 * Initiates M-Pesa STK Push prompt to user's mobile device via GiftedPay API.
 */
export async function initiateStkPush(
  options: StkPushOptions,
  configOverrides?: GiftedPayServerConfig
): Promise<StkPushResult> {
  const { baseUrl, apiKey, isConfigured } = getGiftedPayConfig(configOverrides);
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
    const response = await fetch(`${baseUrl}/stkpush`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`,
        'X-API-KEY': apiKey,
      },
      body: JSON.stringify({
        phone_number: phone,
        amount: Math.round(options.amountKes),
        account_reference: options.accountReference || 'CHERRY ESCROW',
        transaction_desc: options.transactionDesc || 'Cherry Escrow Booking Payment',
        callback_url: options.callbackUrl,
        metadata: options.metadata,
      }),
    });

    const data = safeParseJson(await response.text());

    if (
      response.ok &&
      (data.success === true ||
        data.status === 'success' ||
        data.status === 'pending' ||
        data.ResponseCode === '0' ||
        data.ResponseCode === 0 ||
        Boolean(data.CheckoutRequestID))
    ) {
      const txId = String(
        data.transaction_id || data.CheckoutRequestID || data.checkout_request_id || data.checkout_id || `GP_${Date.now()}`
      );
      return {
        success: true,
        transactionId: txId,
        checkoutRequestId: data.CheckoutRequestID || data.checkout_request_id || data.checkout_id,
        message: data.message || data.CustomerMessage || `STK Push prompt sent to ${phone}. Enter your M-Pesa PIN to complete.`,
      };
    }

    return {
      success: false,
      transactionId: String(data.transaction_id || ''),
      message: data.message || data.error || data.errorMessage || `GiftedPay M-Pesa STK Push failed (HTTP ${response.status}).`,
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
  const { baseUrl, apiKey, isConfigured } = getGiftedPayConfig(configOverrides);

  if (!isConfigured) {
    return {
      success: false,
      status: 'pending',
      transactionId,
    };
  }

  try {
    const response = await fetch(`${baseUrl}/query/${encodeURIComponent(transactionId)}`, {
      method: 'GET',
      headers: {
        'Authorization': `Bearer ${apiKey}`,
        'X-API-KEY': apiKey,
      },
    });

    const data = safeParseJson(await response.text());

    if (response.ok && data) {
      const statusText = String(data.status || '').toLowerCase();
      const resultCode = data.ResultCode ?? data.result_code ?? data.resultCode;
      const isComplete =
        statusText === 'completed' ||
        statusText === 'success' ||
        statusText === 'paid' ||
        resultCode === '0' ||
        resultCode === 0;

      const isCancelled = statusText === 'cancelled' || statusText === 'canceled' || String(resultCode) === '1032';
      const isFailed =
        statusText === 'failed' ||
        isCancelled ||
        (resultCode !== undefined && resultCode !== null && resultCode !== '' && String(resultCode) !== '0');

      return {
        success: true,
        status: isComplete ? 'completed' : isCancelled ? 'cancelled' : isFailed ? 'failed' : 'pending',
        transactionId,
        mpesaReceiptNumber: data.mpesa_receipt_number || data.MpesaReceiptNumber || data.receipt_number,
        amountKes: data.amount ? Number(data.amount) : undefined,
        phoneNumber: data.phone_number || data.phoneNumber,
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
  const { baseUrl, apiKey, isConfigured } = getGiftedPayConfig(configOverrides);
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
    const response = await fetch(`${baseUrl}/b2c/payout`, {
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
      message: data.message || data.error || data.errorMessage || `GiftedPay payout failed (HTTP ${response.status}).`,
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
  const { baseUrl, apiKey, isConfigured } = getGiftedPayConfig(configOverrides);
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
    const response = await fetch(`${baseUrl}/refund`, {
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
      message: data.message || data.error || 'Refund could not be issued.',
    };
  } catch (error) {
    return {
      success: false,
      refundId: '',
      message: error instanceof Error ? error.message : 'Network error issuing refund.',
    };
  }
}
