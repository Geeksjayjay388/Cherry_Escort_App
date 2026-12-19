/**
 * WEB PAYMENT SERVICE FOR GIFTEDPAY M-PESA
 * Used by Web Frontend components to interact securely with server payment API endpoints.
 */

import { normalizeKenyanPhoneNumber, isValidKenyanPhone } from './giftedPayClient';

export interface StkRequestPayload {
  phoneNumber: string;
  amountKes: number;
  accountReference: string;
  transactionDesc: string;
  bookingId?: string;
  paymentRequestId?: string;
}

export interface StkRequestResponse {
  success: boolean;
  transactionId: string;
  checkoutRequestId?: string;
  mpesaReceiptNumber?: string;
  message: string;
  isSimulated?: boolean;
}

export interface VerificationResponse {
  success: boolean;
  status: 'pending' | 'completed' | 'failed' | 'cancelled';
  transactionId: string;
  mpesaReceiptNumber?: string;
  amountKes?: number;
  isSimulated?: boolean;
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
  isSimulated?: boolean;
}

export interface GatewayStatus {
  configured: boolean;
  gateway: string;
  mode: 'live' | 'simulation';
}

/**
 * Checks backend Payment Gateway & API Key configuration status.
 */
export async function getGatewayConfigStatus(): Promise<GatewayStatus> {
  try {
    const res = await fetch('/api/payments/config-status');
    if (res.ok) {
      return await res.json();
    }
  } catch {}
  return { configured: false, gateway: 'GiftedPay M-Pesa API', mode: 'simulation' };
}

/**
 * Triggers M-Pesa STK Push prompt on user's mobile device via server API.
 */
export async function requestMpesaStkPush(payload: StkRequestPayload): Promise<StkRequestResponse> {
  const phone = normalizeKenyanPhoneNumber(payload.phoneNumber);

  if (!isValidKenyanPhone(phone)) {
    return {
      success: false,
      transactionId: '',
      message: 'Please enter a valid M-Pesa phone number (e.g. 0712345678 or 0799887766).',
    };
  }

  try {
    const res = await fetch('/api/payments/stk-push', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        phoneNumber: phone,
        amountKes: Math.round(payload.amountKes),
        accountReference: payload.accountReference,
        transactionDesc: payload.transactionDesc,
        callbackUrl: payload.callbackUrl,
        metadata: {
          bookingId: payload.bookingId,
          paymentRequestId: payload.paymentRequestId,
        },
      }),
    });

    const data = await res.json();
    return data;
  } catch (error) {
    return {
      success: false,
      transactionId: '',
      message: error instanceof Error ? error.message : 'Network error connecting to payment gateway.',
    };
  }
}

/**
 * Polls or verifies transaction status for a given transaction ID.
 */
export async function verifyMpesaPayment(transactionId: string): Promise<VerificationResponse> {
  try {
    const res = await fetch('/api/payments/verify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ transactionId }),
    });

    const data = await res.json();
    return data;
  } catch (error) {
    return {
      success: false,
      status: 'pending',
      transactionId,
    };
  }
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

  try {
    const res = await fetch('/api/payments/payout', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        phoneNumber: phone,
        amountKes: Math.round(payload.amountKes),
        recipientName: payload.recipientName,
        reference: payload.reference,
      }),
    });

    const data = await res.json();
    return data;
  } catch (error) {
    return {
      success: false,
      payoutId: '',
      message: error instanceof Error ? error.message : 'Network error initiating payout.',
    };
  }
}

/**
 * Issues M-Pesa refund for a transaction.
 */
export async function requestPaymentRefund(
  transactionId: string,
  amountKes: number,
  phoneNumber: string,
  reason: string
) {
  try {
    const res = await fetch('/api/payments/refund', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        transactionId,
        amountKes: Math.round(amountKes),
        phoneNumber: normalizeKenyanPhoneNumber(phoneNumber),
        reason,
      }),
    });

    return await res.json();
  } catch (error) {
    return {
      success: false,
      message: error instanceof Error ? error.message : 'Network error processing refund.',
    };
  }
}
