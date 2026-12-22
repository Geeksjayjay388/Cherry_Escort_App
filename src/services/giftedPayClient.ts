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
      account_reference: sanitizeGatewayAccountReference(options.accountReference || 'CHERRY ESCROW'),
      transaction_desc: sanitizeGatewayTransactionDesc(options.transactionDesc || 'Cherry Escrow'),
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
    const rawMsg = String(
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
        `GiftedPay M-Pesa STK Push failed (HTTP ${response.status}).`
    ).trim();
    const isAcceptedMsg = /request\s+accepted\s+for\s+processing|success\.\s*request\s+accepted/i.test(rawMsg);

    if (
      response.ok &&
      (Boolean(checkoutId) ||
        String(stkResponseCode ?? '').trim() === '0' ||
        data.success === true ||
        stkLayer1?.success === true ||
        stkNested?.success === true ||
        ['success', 'pending', 'accepted', 'initiated', 'processing', 'queued'].includes(stkStatus) ||
        isAcceptedMsg)
    ) {
      const txId = String(
        checkoutId ||
          stkNested?.transactionId ||
          stkNested?.transaction_id ||
          stkLayer1?.transactionId ||
          stkLayer1?.transaction_id ||
          data.transactionId ||
          data.transaction_id ||
          `GP_${Date.now()}`
      );
      return {
        success: true,
        transactionId: txId,
        checkoutRequestId: checkoutId || undefined,
        message:
          data.CustomerMessage ||
          stkNested?.CustomerMessage ||
          rawMsg ||
          `STK Push prompt sent to ${phone}. Enter your M-Pesa PIN to complete.`,
      };
    }

    const friendlyMsg = /cannot\s+post/i.test(rawMsg)
      ? `GiftedPay STK Push endpoint (${stkPushPath}) was not found on ${baseUrl}. Confirm the exact endpoint path in your GiftedPay API Docs and set GIFTED_STK_PUSH_PATH.`
      : response.status === 401
      ? `GiftedPay rejected the API key (${rawMsg}). Verify GIFTED_API_KEY matches your app key with no extra quotes or spaces.`
      : response.status >= 500 || /request failed with status code 5\d\d/i.test(rawMsg)
      ? 'M-Pesa gateway (GiftedPay / I&M Bank) returned a temporary server error (500). Please wait a moment and try again.'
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
      const nested = data.data && typeof data.data === 'object' ? (data.data as Record<string, any>) : null;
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
        nested?.result_code ??
        nested?.ResultCode ??
        nested?.resultCode ??
        data.result_code ??
        data.ResultCode ??
        data.resultCode;
      const hasResultCode = rawResultCode !== undefined && rawResultCode !== null && String(rawResultCode).trim() !== '';
      const resultCodeStr = hasResultCode ? String(rawResultCode).trim() : '';

      const resultDesc = String(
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
        nested?.mpesa_receipt_number ??
        nested?.MpesaReceiptNumber ??
        nested?.mpesaReceiptNumber ??
        nested?.receipt_number ??
        nested?.receiptNumber ??
        nested?.receipt ??
        nested?.transaction_code ??
        nested?.mpesa_code ??
        data.mpesa_receipt_number ??
        data.MpesaReceiptNumber ??
        data.mpesaReceiptNumber ??
        data.receipt_number ??
        data.receiptNumber ??
        data.receipt ??
        data.transaction_code ??
        data.mpesa_code ??
        undefined;
      const receiptCandidate = receiptRaw ? String(receiptRaw).trim() : '';
      const receipt = /^[A-Za-z0-9]{6,24}$/.test(receiptCandidate) && !/^(null|undefined|none|pending)$/i.test(receiptCandidate)
        ? receiptCandidate
        : undefined;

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

      const isComplete = !isCancelled && !isTimeout && !isFailed && !isPendingStatus && hasPositiveCompletionSignal;

      const isBankChannelError = /im\s+bank|i&m\s+bank|cannot\s+complete\s+payment/i.test(resultDesc);
      const message = isComplete
        ? 'Payment confirmed and secured in Cherry escrow.'
        : isCancelled
        ? resultDesc || 'M-Pesa prompt was cancelled. No money was charged.'
        : isTimeout
        ? resultDesc || 'M-Pesa prompt timed out. No money was charged — please try again.'
        : isFailed
        ? isBankChannelError
          ? `${resultDesc} No money was charged. This is a temporary Safaricom M-Pesa / I&M Bank C2B gateway error — wait a few minutes and retry, or contact GiftedPay support if it keeps happening.`
          : resultDesc || 'M-Pesa payment was not completed. No money was charged.'
        : undefined;

      return {
        success: true,
        status: isComplete ? 'completed' : isCancelled ? 'cancelled' : isFailed || isTimeout ? 'failed' : 'pending',
        transactionId,
        mpesaReceiptNumber: receipt,
        amountKes: (nested?.amount ?? data.amount) ? Number(nested?.amount ?? data.amount) : undefined,
        phoneNumber: nested?.phone_number || data.phone_number || data.phoneNumber,
        message,
        rawResponse: data,
      };
    }

    return {
      success: false,
      status: 'pending',
      transactionId,
      message:
        String(data.detail || data.message || data.error || data.errorMessage || '').trim() ||
        `Payment verification returned HTTP ${response.status}.`,
    };
  } catch (error) {
    return {
      success: false,
      status: 'pending',
      transactionId,
      message: error instanceof Error ? error.message : 'Unable to reach M-Pesa verification service.',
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
