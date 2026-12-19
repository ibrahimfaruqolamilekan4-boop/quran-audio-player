// POST /api/webhooks/flutterwave
// Handles asynchronous Flutterwave webhook events (charge.completed, refund.completed, charge.refunded, chargeback)
// Verifies verif-hash (fails closed in production), verifies transaction server-side with Flutterwave v3 API,
// checks currency, tx_ref, amount >= plan.amount, and atomically activates Premium + idempotent referral commission.
import type { IncomingMessage, ServerResponse } from 'node:http';
import crypto from 'node:crypto';
import { sendJson, readJson } from '../_lib.mjs';
import {
  getPaymentByTxRef,
  updatePaymentStatus,
  completeVerifiedPaymentAndCommission,
  reversePaymentCommissionByTxRef,
  getPlanByCode,
} from '../lib/supabase-server';
import { getFlutterwaveSecretKey, getFlutterwaveWebhookHash } from '../lib/flutterwave';
import {
  extractFlutterwaveFeeAndSettlement,
  getReferralSettingsServer,
  nairaToKobo,
} from '../lib/referrals-server';

function safeEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  return bufA.length === bufB.length && crypto.timingSafeEqual(bufA, bufB);
}

export default async function handler(req: IncomingMessage, res: ServerResponse): Promise<void> {
  if (req.method !== 'POST') {
    return sendJson(res, 405, { error: 'Method not allowed' });
  }

  // 1. Verify webhook signature hash against FLW_WEBHOOK_HASH (fail closed in production)
  const secretHash = getFlutterwaveWebhookHash();
  const signature = String(req.headers['verif-hash'] || '').trim();
  const isProd = Boolean(process.env.VERCEL || process.env.NODE_ENV === 'production');

  if (!secretHash && isProd) {
    console.error('[flw-webhook] FLW_WEBHOOK_HASH is missing in production; rejecting webhook.');
    return sendJson(res, 500, { error: 'Webhook verification secret is not configured.' });
  }

  if (secretHash && (!signature || !safeEqual(signature, secretHash))) {
    console.warn('[flw-webhook] Signature mismatch received');
    return sendJson(res, 401, { error: 'Invalid webhook signature hash.' });
  }

  try {
    const payload = (await readJson(req)) as any;
    const event = String(payload?.event || '').toLowerCase();
    const data = payload?.data;

    if (!data) {
      return sendJson(res, 200, { received: true, ignored: true });
    }

    // 1b. Handle refunds & chargebacks -> reverse any pending/available commission automatically
    if (
      event.includes('refund') ||
      event.includes('chargeback') ||
      String(data.status || '').toLowerCase() === 'refunded'
    ) {
      const txRef = String(data.tx_ref || data.transaction_ref || '');
      if (txRef) {
        const reversalStatus = event.includes('chargeback') ? 'chargeback' : 'refunded';
        const reason = event || 'flutterwave_refund_webhook';
        const result = await reversePaymentCommissionByTxRef(txRef, reversalStatus, reason);
        return sendJson(res, 200, { received: true, reversed: result.reversed, status: reversalStatus });
      }
      return sendJson(res, 200, { received: true, ignored: true, warning: 'No tx_ref in refund webhook' });
    }

    if (event !== 'charge.completed') {
      return sendJson(res, 200, { received: true, ignored: true });
    }

    const txId = String(data.id || '');
    const txRef = String(data.tx_ref || '');
    const customerEmail = data.customer?.email || '';

    if (!txRef) {
      return sendJson(res, 200, { received: true, warning: 'No tx_ref in webhook' });
    }

    // 2. Fetch stored payment row from database
    const payment = await getPaymentByTxRef(txRef);
    if (!payment) {
      console.warn(`[flw-webhook] Payment row not found for tx_ref: ${txRef}`);
      return sendJson(res, 200, { received: true, warning: 'Payment not found' });
    }

    // 3. Idempotency: if already processed, return 200 immediately without double-granting
    if (payment.status === 'successful' || payment.status === 'overpaid') {
      return sendJson(res, 200, { received: true, message: 'Payment already processed' });
    }

    // 4. Server-side verification with official Flutterwave API
    const flwSecretKey = (process.env.FLW_SECRET_KEY || '').trim();
    let verifiedByApi = false;
    let verifiedStatus = String(data.status || '');
    let verifiedAmount = Number(data.amount) || 0;
    let verifiedCurrency = (data.currency || 'NGN').toUpperCase();
    let flwRef = data.flw_ref || null;
    let verifiedTxRef = txRef;
    let flwVerifyPayload: any = data;

    if (flwSecretKey && !flwSecretKey.includes('placeholder') && txId) {
      try {
        const verifyRes = await fetch(
          `https://api.flutterwave.com/v3/transactions/${encodeURIComponent(txId)}/verify`,
          {
            headers: {
              Authorization: `Bearer ${flwSecretKey}`,
              'Content-Type': 'application/json',
            },
          }
        );

        if (verifyRes.ok) {
          const verifyData = (await verifyRes.json()) as any;
          if (verifyData?.status === 'success' && verifyData?.data) {
            verifiedByApi = true;
            flwVerifyPayload = verifyData.data;
            verifiedStatus = String(verifyData.data.status || '');
            verifiedAmount = Number(verifyData.data.amount);
            verifiedCurrency = (verifyData.data.currency || 'NGN').toUpperCase();
            flwRef = verifyData.data.flw_ref || flwRef;
            verifiedTxRef = String(verifyData.data.tx_ref || txRef);
          }
        }
      } catch (err) {
        console.warn('[flw-webhook] Flutterwave server verification call error:', err);
      }
    }

    // Fail closed if API verification was required and did not succeed
    if (flwSecretKey && !flwSecretKey.includes('placeholder') && !verifiedByApi) {
      console.warn(`[flw-webhook] Refusing unverified webhook payload for tx_ref=${txRef}`);
      return sendJson(res, 502, { error: 'Could not verify transaction with Flutterwave API. Will retry.' });
    }

    // Ensure tx_ref matches the verified transaction
    if (verifiedTxRef !== txRef) {
      console.warn(`[flw-webhook] tx_ref mismatch: webhook=${txRef}, verify=${verifiedTxRef}`);
      return sendJson(res, 400, { error: 'Transaction reference mismatch.' });
    }

    // 5. Verify status & currency
    if (verifiedStatus !== 'successful') {
      await updatePaymentStatus(txRef, {
        status: 'failed',
        flw_id: txId,
        flw_ref: flwRef,
        amount_paid: verifiedAmount,
      });
      return sendJson(res, 200, { received: true, status: 'failed' });
    }

    if (verifiedCurrency !== (payment.currency || 'NGN').toUpperCase()) {
      await updatePaymentStatus(txRef, {
        status: 'failed',
        flw_id: txId,
        flw_ref: flwRef,
        metadata: { ...payment.metadata, currencyMismatch: verifiedCurrency },
      });
      return sendJson(res, 200, { received: true, error: 'Currency mismatch' });
    }

    // 6. Check amount against stored plan amount for this payment
    const requiredAmount = payment.amount;

    // Underpayment: do NOT activate premium or create commission
    if (verifiedAmount < requiredAmount) {
      await updatePaymentStatus(txRef, {
        status: 'underpaid',
        flw_id: txId,
        flw_ref: flwRef,
        amount_paid: verifiedAmount,
        metadata: {
          ...payment.metadata,
          underpayment: true,
          shortfall: requiredAmount - verifiedAmount,
        },
      });
      console.warn(`[flw-webhook] Underpayment on ${txRef}: received ₦${verifiedAmount}, required ₦${requiredAmount}`);
      return sendJson(res, 200, { received: true, status: 'underpaid' });
    }

    // 7. Extract real Flutterwave fee & settlement (integer kobo) and atomically activate Premium + Commission
    const isOverpaid = verifiedAmount > requiredAmount;
    const finalStatus = isOverpaid ? 'overpaid' : 'successful';
    const settings = await getReferralSettingsServer();
    const feeDetails = extractFlutterwaveFeeAndSettlement(
      flwVerifyPayload,
      nairaToKobo(verifiedAmount),
      settings
    );

    const plan = await getPlanByCode(payment.plan_code);
    const durationDays = plan?.duration_days || 30;

    const outcome = await completeVerifiedPaymentAndCommission({
      txRef,
      finalStatus,
      flwId: txId,
      flwRef,
      amountPaid: verifiedAmount,
      appFeeKobo: feeDetails.appFeeKobo,
      amountSettledKobo: feeDetails.amountSettledKobo,
      flwPaymentType: feeDetails.paymentType,
      paymentFingerprintHash: feeDetails.paymentFingerprintHash,
      durationDays,
      verifiedByFlwApi: verifiedByApi,
      userId: payment.user_id,
      userEmail: customerEmail,
      planCode: payment.plan_code,
      metadata: {
        ...payment.metadata,
        overpayment: isOverpaid,
        excess: isOverpaid ? verifiedAmount - requiredAmount : 0,
      },
    });

    return sendJson(res, 200, {
      received: true,
      activated: true,
      status: finalStatus,
      already_processed: outcome.alreadyProcessed,
      commission_created: outcome.commissionCreated,
    });
  } catch (err: any) {
    console.error('[flw-webhook] Error processing webhook:', err);
    return sendJson(res, 500, { error: 'Webhook processing failed.' });
  }
}
