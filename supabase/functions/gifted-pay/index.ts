import { serve } from 'https://deno.land/std@0.177.0/http/server.ts';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Content-Type': 'application/json',
};

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const url = new URL(req.url);
    const path = url.pathname.replace(/\/$/, '');

    const baseUrl = Deno.env.get('GIFTED_API_BASE_URL') || 'https://api.giftedpay.com/v1';
    const apiKey = Deno.env.get('GIFTED_API_KEY') || '';
    const isConfigured = Boolean(apiKey && apiKey !== 'YOUR_GIFTED_API_KEY');

    if (path.endsWith('/config-status')) {
      return new Response(
        JSON.stringify({
          configured: isConfigured,
          gateway: 'GiftedPay M-Pesa API',
          mode: isConfigured ? 'live' : 'simulation',
        }),
        { headers: corsHeaders }
      );
    }

    if (path.endsWith('/stk-push') && req.method === 'POST') {
      const { phoneNumber, amountKes, accountReference, transactionDesc, callbackUrl } = await req.json();

      if (!isConfigured) {
        return new Response(
          JSON.stringify({
            success: true,
            transactionId: `SIM_STK_${Date.now()}`,
            message: `STK Push prompt sent to ${phoneNumber}. (Simulation Mode)`,
            isSimulated: true,
          }),
          { headers: corsHeaders }
        );
      }

      const res = await fetch(`${baseUrl}/stkpush`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${apiKey}`,
          'X-API-KEY': apiKey,
        },
        body: JSON.stringify({
          phone_number: phoneNumber,
          amount: amountKes,
          account_reference: accountReference || 'CHERRY ESCROW',
          transaction_desc: transactionDesc || 'Cherry Payment',
          callback_url: callbackUrl,
        }),
      });

      const data = await res.json();
      return new Response(JSON.stringify(data), { status: res.status, headers: corsHeaders });
    }

    if (path.endsWith('/payout') && req.method === 'POST') {
      const { phoneNumber, amountKes, recipientName, reference } = await req.json();

      if (!isConfigured) {
        return new Response(
          JSON.stringify({
            success: true,
            payoutId: `SIM_PO_${Date.now()}`,
            message: `KSh ${amountKes} payout sent to ${recipientName} (${phoneNumber}). (Simulation Mode)`,
            isSimulated: true,
          }),
          { headers: corsHeaders }
        );
      }

      const res = await fetch(`${baseUrl}/b2c/payout`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${apiKey}`,
          'X-API-KEY': apiKey,
        },
        body: JSON.stringify({
          phone_number: phoneNumber,
          amount: amountKes,
          recipient_name: recipientName,
          reference: reference || 'CHERRY_PAYOUT',
        }),
      });

      const data = await res.json();
      return new Response(JSON.stringify(data), { status: res.status, headers: corsHeaders });
    }

    return new Response(JSON.stringify({ error: 'Endpoint not found' }), {
      status: 404,
      headers: corsHeaders,
    });
  } catch (err: any) {
    return new Response(JSON.stringify({ error: err.message }), {
      status: 500,
      headers: corsHeaders,
    });
  }
});
