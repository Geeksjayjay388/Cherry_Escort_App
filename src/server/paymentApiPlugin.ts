/**
 * VITE DEV SERVER PAYMENT API PLUGIN
 * Provides secure server-side endpoints for GiftedPay API operations during web app development.
 * Never exposes API keys or secrets to the browser.
 */

import type { Plugin, Connect } from 'vite';
import {
  initiateStkPush,
  queryTransactionStatus,
  initiatePayout,
  initiateRefund,
  getGiftedPayConfig,
} from '../services/giftedPayClient';

function parseRequestBody(req: Connect.IncomingMessage): Promise<any> {
  return new Promise((resolve, reject) => {
    let body = '';
    req.on('data', (chunk) => {
      body += chunk.toString();
    });
    req.on('end', () => {
      if (!body) return resolve({});
      try {
        resolve(JSON.parse(body));
      } catch (e) {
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

export function paymentApiPlugin(): Plugin {
  return {
    name: 'cherry-giftedpay-api',
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        const url = req.url || '';

        if (!url.startsWith('/api/payments')) {
          return next();
        }

        try {
          // Status / Config check endpoint
          if (url === '/api/payments/config-status' && req.method === 'GET') {
            const { isConfigured } = getGiftedPayConfig();
            return sendJsonResponse(res, 200, {
              configured: isConfigured,
              gateway: 'GiftedPay M-Pesa API',
              mode: isConfigured ? 'live' : 'simulation',
            });
          }

          // STK Push initiation endpoint
          if (url === '/api/payments/stk-push' && req.method === 'POST') {
            const body = await parseRequestBody(req);
            const { phoneNumber, amountKes, accountReference, transactionDesc, callbackUrl, metadata } = body;

            if (!phoneNumber || !amountKes) {
              return sendJsonResponse(res, 400, {
                success: false,
                message: 'Missing required parameters: phoneNumber and amountKes.',
              });
            }

            const result = await initiateStkPush({
              phoneNumber,
              amountKes: Number(amountKes),
              accountReference: accountReference || '',
              transactionDesc: transactionDesc || '',
              callbackUrl: callbackUrl || 'https://fgxhfojwzrututchbpyx.supabase.co/functions/v1/gifted-payment-callback',
              metadata: metadata || {},
            });

            return sendJsonResponse(res, result.success ? 200 : 400, result);
          }

          // Transaction Status verification polling endpoint
          if (url === '/api/payments/verify' && req.method === 'POST') {
            const body = await parseRequestBody(req);
            const { transactionId } = body;

            if (!transactionId) {
              return sendJsonResponse(res, 400, {
                success: false,
                message: 'Missing transactionId.',
              });
            }

            const result = await queryTransactionStatus(transactionId);
            return sendJsonResponse(res, 200, result);
          }

          // Provider B2C Payout endpoint
          if (url === '/api/payments/payout' && req.method === 'POST') {
            const body = await parseRequestBody(req);
            const { phoneNumber, amountKes, recipientName, reference, remarks } = body;

            if (!phoneNumber || !amountKes) {
              return sendJsonResponse(res, 400, {
                success: false,
                message: 'Missing required parameters: phoneNumber and amountKes.',
              });
            }

            const result = await initiatePayout({
              phoneNumber,
              amountKes: Number(amountKes),
              recipientName: recipientName || 'Cherry Companion',
              reference: reference || 'CHERRY_PAYOUT',
              remarks,
            });

            return sendJsonResponse(res, result.success ? 200 : 400, result);
          }

          // Refund endpoint
          if (url === '/api/payments/refund' && req.method === 'POST') {
            const body = await parseRequestBody(req);
            const { transactionId, amountKes, phoneNumber, reason } = body;

            if (!transactionId || !amountKes || !phoneNumber) {
              return sendJsonResponse(res, 400, {
                success: false,
                message: 'Missing transactionId, amountKes, or phoneNumber.',
              });
            }

            const result = await initiateRefund({
              transactionId,
              amountKes: Number(amountKes),
              phoneNumber,
              reason: reason || 'Dispute Refund',
            });

            return sendJsonResponse(res, result.success ? 200 : 400, result);
          }

          // Webhook Callback endpoint
          if (url === '/api/payments/webhook' && req.method === 'POST') {
            const body = await parseRequestBody(req);
            // GiftedPay Webhook Handler
            return sendJsonResponse(res, 200, {
              status: 'received',
              timestamp: new Date().toISOString(),
            });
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
