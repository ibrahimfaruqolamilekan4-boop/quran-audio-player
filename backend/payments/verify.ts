// POST /api/payments/verify-flutterwave
// Verifies card, USSD, or standard checkout transactions with Flutterwave API and activates Premium.
// Amount is read strictly from the plans table (never trusted from the client).
import type { IncomingMessage, ServerResponse } from 'node:http';
import { requireAuth, sendJson, readJson } from '../_lib.mjs';
import {
  getPlanByCode,
  getPaymentByTxRef,
  createPaymentRecord,
  completeVerifiedPaymentAndCommission,
} from '../lib/supabase-server';
import { getFlutterwaveSecretKey } from '../lib/flutterwave';
import {
  extractFlutterwaveFeeAndSettlement,
  getReferralSettingsServer,
  isUnverifiedTestModeAllowed,
  isValidFlutterwaveKey,
  nairaToKobo,
} from '../lib/referrals-server';

interface VerifyRequestBody {
  transaction_id?: string | number;
  tx_ref?: string;
  plan_code?: string;
}

export default async function handler(req: IncomingMessage, res: ServerResponse): Promise<void> {
  if (req.method !== 'POST') {
    return sendJson(res, 405, { error: 'Method not allowed' });
  }

  const user = await requireAuth(req, res);
  if (!user) return;

  try {
    const body = (await readJson(req)) as VerifyRequestBody;
    const { transaction_id, tx_ref, plan_code = 'premium_monthly' } = body;

    if (!transaction_id) {
      return sendJson(res, 400, { error: 'Transaction ID is required.' });
    }

    const txIdStr = String(transaction_id).trim();
    const flwSecretKey = getFlutterwaveSecretKey();
    const hasValidKey = isValidFlutterwaveKey(flwSecretKey);
    const allowMock = isUnverifiedTestModeAllowed();

    // 1. Fetch plan from database (single source of truth for pricing)
    const plan = await getPlanByCode(plan_code);
    if (!plan || !plan.is_active) {
      return sendJson(res, 400, { error: 'Selected plan is not currently available.' });
    }

    let isVerified = false;
    let verifiedAmount = 0;
    let verifiedCurrency = 'NGN';
    let verifiedTxRef = tx_ref || '';
    let flwRef: string | null = null;
    let flwPayloadData: any = null;

    if (hasValidKey) {
      // 2. Call official Flutterwave v3 transaction verification endpoint
      const flwRes = await fetch(
        `https://api.flutterwave.com/v3/transactions/${encodeURIComponent(txIdStr)}/verify`,
        {
          headers: {
            Authorization: `Bearer ${flwSecretKey}`,
            'Content-Type': 'application/json',
          },
        }
      );

      if (!flwRes.ok) {
        const errData = await flwRes.json().catch(() => ({}));
        return sendJson(res, 400, {
          error: (errData as any).message || 'Unable to verify transaction with Flutterwave.',
        });
      }

      const flwData = (await flwRes.json()) as any;
      if (flwData?.status !== 'success' || flwData?.data?.status !== 'successful') {
        return sendJson(res, 400, {
          error: 'Transaction was not successful or has been cancelled.',
        });
      }

      verifiedAmount = Number(flwData?.data?.amount || 0);
      verifiedCurrency = (flwData?.data?.currency || 'NGN').toUpperCase();
      verifiedTxRef = flwData?.data?.tx_ref || verifiedTxRef;
      flwRef = flwData?.data?.flw_ref || null;
      flwPayloadData = flwData?.data || null;
      isVerified = true;
    } else if (allowMock) {
      // Strictly gated: non-production only AND explicit ALLOW_UNVERIFIED_TEST_PAYMENTS=true
      console.warn('[Payments] Non-production ALLOW_UNVERIFIED_TEST_PAYMENTS mock verification used.');
      isVerified = Boolean(txIdStr);
      verifiedAmount = plan.amount;
      verifiedCurrency = plan.currency || 'NGN';
    } else {
      console.error('[Payments] FLW_SECRET_KEY is missing or placeholder; refusing unverified payment verification.');
      return sendJson(res, 503, {
        error: 'Payment verification gateway is not configured on the server.',
      });
    }

    if (!isVerified) {
      return sendJson(res, 400, { error: 'Payment verification failed.' });
    }

    // 3. Verify currency
    if (verifiedCurrency !== (plan.currency || 'NGN').toUpperCase()) {
      return sendJson(res, 400, {
        error: `Currency mismatch: expected ${plan.currency}, received ${verifiedCurrency}.`,
      });
    }

    // 4. Verify amount >= required plan amount
    if (verifiedAmount < plan.amount) {
      return sendJson(res, 400, {
        error: `Underpayment detected: received ₦${verifiedAmount}, required ₦${plan.amount}.`,
      });
    }

    // 5. Ensure payment record exists and check idempotency before granting Premium
    const finalTxRef = verifiedTxRef || `qf-card-${Date.now()}-${user.uid.slice(0, 8)}`;
    const existing = await getPaymentByTxRef(finalTxRef);
    const finalStatus = verifiedAmount > plan.amount ? 'overpaid' : 'successful';

    if (existing && (existing.status === 'successful' || existing.status === 'overpaid')) {
      return sendJson(res, 200, {
        ok: true,
        success: true,
        isPremium: true,
        alreadyProcessed: true,
        amount: verifiedAmount,
        plan: plan.code,
        message: 'Premium membership is already active for this payment.',
      });
    }

    if (!existing) {
      await createPaymentRecord({
        user_id: user.uid,
        plan_code: plan.code,
        amount: plan.amount,
        currency: plan.currency || 'NGN',
        tx_ref: finalTxRef,
        method: 'card',
        status: 'pending',
        flw_id: txIdStr,
        flw_ref: flwRef,
        expiry_date: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
        metadata: {
          verified_amount: verifiedAmount,
          verified_at: new Date().toISOString(),
        },
      });
    }

    // 6. Atomically update payment, stack Premium, and create idempotent referral commission
    const verifiedByApi = hasValidKey;
    const feeDetails = extractFlutterwaveFeeAndSettlement(
      flwPayloadData,
      nairaToKobo(verifiedAmount),
      await getReferralSettingsServer()
    );

    const outcome = await completeVerifiedPaymentAndCommission({
      txRef: finalTxRef,
      finalStatus,
      flwId: txIdStr,
      flwRef,
      amountPaid: verifiedAmount,
      appFeeKobo: feeDetails.appFeeKobo,
      amountSettledKobo: feeDetails.amountSettledKobo,
      flwPaymentType: feeDetails.paymentType,
      paymentFingerprintHash: feeDetails.paymentFingerprintHash,
      durationDays: plan.duration_days,
      verifiedByFlwApi: verifiedByApi,
      userId: user.uid,
      userEmail: user.email,
      planCode: plan.code,
    });

    return sendJson(res, 200, {
      ok: true,
      success: true,
      isPremium: outcome.isPremium,
      expiresAt: outcome.expiresAt,
      bonusDaysGranted: outcome.bonusDaysGranted,
      amount: verifiedAmount,
      plan: plan.code,
      message: 'Premium membership activated successfully!',
    });
  } catch (err: any) {
    console.error('[Payments] Verify error:', err);
    return sendJson(res, 500, {
      error: err?.message || 'Payment verification failed. Please contact support.',
    });
  }
}
