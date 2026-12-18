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

/**
 * Normalizes Kenyan phone numbers into international 2547XXXXXXXX / 2541XXXXXXXX format.
 */
export function normalizeKenyanPhoneNumber(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  if (digits.startsWith('254') && digits.length === 12) {
    return digits;
  }
  if (digits.startsWith('0') && (digits.length === 10)) {
    return `254${digits.slice(1)}`;
  }
  if ((digits.startsWith('7') || digits.startsWith('1')) && digits.length === 9) {
    return `254${digits}`;
  }
  return digits;
}

/**
 * Validates whether a string is a valid Kenyan M-Pesa phone number.
 */
export function isValidKenyanPhone(phone: string): boolean {
  const normalized = normalizeKenyanPhoneNumber(phone);
  return /^254(7\d{8}|1\d{8})$/.test(normalized);
}

/**
 * Helper to retrieve GiftedPay credentials from server process environment.
 */
export function getGiftedPayConfig() {
  const baseUrl = process.env.GIFTED_API_BASE_URL || 'https://api.giftedpay.com/v1';
  const apiKey = process.env.GIFTED_API_KEY || '';
  const webhookSecret = process.env.GIFTED_WEBHOOK_SECRET || '';
  const isConfigured = Boolean(apiKey && apiKey !== 'YOUR_GIFTED_API_KEY');

  return { baseUrl, apiKey, webhookSecret, isConfigured };
}

/**
 * Initiates M-Pesa STK Push prompt to user's mobile device via GiftedPay API.
 */
export async function initiateStkPush(options: StkPushOptions): Promise<StkPushResult> {
  const { baseUrl, apiKey, isConfigured } = getGiftedPayConfig();
  const phone = normalizeKenyanPhoneNumber(options.phoneNumber);

  if (!isValidKenyanPhone(phone)) {
    return {
      success: false,
      transactionId: '',
      message: 'Invalid M-Pesa phone number format. Please use 07XXXXXXXX or 01XXXXXXXX.',
    };
  }

  // If GiftedPay API Key is not yet set in environment, use simulation mode to allow testing
  if (!isConfigured) {
    const simTxId = `SIM_STK_${Date.now()}_${Math.random().toString(36).slice(2, 7).toUpperCase()}`;
    return {
      success: true,
      transactionId: simTxId,
      checkoutRequestId: `ws_CO_${Date.now()}`,
      message: `STK Push prompt sent to ${phone}. (Simulation Mode — Enter API Key in environment to use live GiftedPay API)`,
      isSimulated: true,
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

    const data = await response.json();

    if (response.ok && (data.success === true || data.status === 'success' || data.ResponseCode === '0')) {
      return {
        success: true,
        transactionId: data.transaction_id || data.CheckoutRequestID || `GP_${Date.now()}`,
        checkoutRequestId: data.CheckoutRequestID || data.checkout_id,
        message: data.message || `STK Push prompt sent to ${phone}. Enter your M-Pesa PIN to complete.`,
      };
    }

    return {
      success: false,
      transactionId: data.transaction_id || '',
      message: data.message || data.errorMessage || 'GiftedPay M-Pesa STK Push could not be initiated.',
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
export async function queryTransactionStatus(transactionId: string): Promise<PaymentStatusResult> {
  const { baseUrl, apiKey, isConfigured } = getGiftedPayConfig();

  if (!isConfigured || transactionId.startsWith('SIM_STK_')) {
    return {
      success: true,
      status: 'completed',
      transactionId,
      mpesaReceiptNumber: `RKS${Date.now().toString().slice(-6)}${Math.floor(Math.random() * 90 + 10)}`,
      amountKes: 1000,
      isSimulated: true,
    };
  }

  try {
    const response = await fetch(`${baseUrl}/query/${transactionId}`, {
      method: 'GET',
      headers: {
        'Authorization': `Bearer ${apiKey}`,
        'X-API-KEY': apiKey,
      },
    });

    const data = await response.json();

    if (response.ok && data) {
      const isComplete =
        data.status === 'completed' ||
        data.status === 'SUCCESS' ||
        data.ResultCode === '0' ||
        data.ResultCode === 0;

      const isFailed =
        data.status === 'failed' ||
        data.status === 'CANCELLED' ||
        (data.ResultCode && data.ResultCode !== '0' && data.ResultCode !== 0);

      return {
        success: true,
        status: isComplete ? 'completed' : isFailed ? 'failed' : 'pending',
        transactionId,
        mpesaReceiptNumber: data.mpesa_receipt_number || data.MpesaReceiptNumber,
        amountKes: data.amount,
        phoneNumber: data.phone_number,
        rawResponse: data,
      };
    }

    return {
      success: false,
      status: 'pending',
      transactionId,
    };
  } catch (error) {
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
export async function initiatePayout(options: PayoutOptions): Promise<PayoutResult> {
  const { baseUrl, apiKey, isConfigured } = getGiftedPayConfig();
  const phone = normalizeKenyanPhoneNumber(options.phoneNumber);

  if (!isValidKenyanPhone(phone)) {
    return {
      success: false,
      payoutId: '',
      message: 'Invalid recipient M-Pesa phone number.',
    };
  }

  if (!isConfigured) {
    const simId = `SIM_PAYOUT_${Date.now()}`;
    return {
      success: true,
      payoutId: simId,
      mpesaReceiptNumber: `B2C${Date.now().toString().slice(-6)}`,
      message: `KSh ${options.amountKes.toLocaleString()} payout sent to ${options.recipientName} (${phone}). (Simulation Mode)`,
      isSimulated: true,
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

    const data = await response.json();

    if (response.ok && (data.success === true || data.status === 'success' || data.ResponseCode === '0')) {
      return {
        success: true,
        payoutId: data.payout_id || data.transaction_id || `PO_${Date.now()}`,
        mpesaReceiptNumber: data.mpesa_receipt_number,
        message: data.message || `Payout of KSh ${options.amountKes} successfully sent to ${phone}.`,
      };
    }

    return {
      success: false,
      payoutId: '',
      message: data.message || data.errorMessage || 'GiftedPay payout could not be processed.',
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
export async function initiateRefund(options: RefundOptions): Promise<RefundResult> {
  const { baseUrl, apiKey, isConfigured } = getGiftedPayConfig();
  const phone = normalizeKenyanPhoneNumber(options.phoneNumber);

  if (!isConfigured) {
    return {
      success: true,
      refundId: `SIM_REFUND_${Date.now()}`,
      message: `KSh ${options.amountKes.toLocaleString()} refund processed to ${phone}. (Simulation Mode)`,
      isSimulated: true,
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

    const data = await response.json();

    if (response.ok && (data.success === true || data.status === 'success')) {
      return {
        success: true,
        refundId: data.refund_id || `RF_${Date.now()}`,
        message: data.message || `Refund of KSh ${options.amountKes} issued to ${phone}.`,
      };
    }

    return {
      success: false,
      refundId: '',
      message: data.message || 'Refund could not be issued.',
    };
  } catch (error) {
    return {
      success: false,
      refundId: '',
      message: error instanceof Error ? error.message : 'Network error issuing refund.',
    };
  }
}
