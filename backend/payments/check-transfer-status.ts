// GET /api/payments/check-transfer-status?tx_ref=...
// Polls transfer status from database and verifies with Flutterwave API.
// Activates Premium with stacking upon confirmed payment.
import type { IncomingMessage, ServerResponse } from 'node:http';
import { requireAuth, sendJson } from '../_lib.mjs';
import {
  getPaymentByTxRef,
  updatePaymentStatus,
  completeVerifiedPaymentAndCommission,
  getPlanByCode,
} from '../lib/supabase-server';
import { getFlutterwaveSecretKey } from '../lib/flutterwave';
import {
  extractFlutterwaveFeeAndSettlement,
  getReferralSettingsServer,
  isUnverifiedTestModeAllowed,
  isValidFlutterwaveKey,
  nairaToKobo,
} from '../lib/referrals-server';

export default async function handler(req: IncomingMessage, res: ServerResponse): Promise<void> {
  if (req.method !== 'GET') {
    return sendJson(res, 405, { error: 'Method not allowed' });
  }

  const user = await requireAuth(req, res);
  if (!user) return;

  try {
    const parsedUrl = new URL(req.url || '', 'http://localhost');
    const txRef = parsedUrl.searchParams.get('tx_ref');

    if (!txRef) {
      return sendJson(res, 400, { error: 'tx_ref query param is required' });
    }

    const payment = await getPaymentByTxRef(txRef);
    if (!payment) {
      return sendJson(res, 404, { error: 'Payment transaction not found' });
    }

    // 1. If already marked successful or overpaid in database, return immediately
    if (payment.status === 'successful' || payment.status === 'overpaid') {
      return sendJson(res, 200, {
        status: 'successful',
        isPremium: true,
        amount: payment.amount,
        paidAt: payment.paid_at,
        txRef: payment.tx_ref,
      });
    }

    // 2. Query Flutterwave API by tx_ref to verify if transfer completed
    const flwSecretKey = getFlutterwaveSecretKey();
    const hasValidKey = isValidFlutterwaveKey(flwSecretKey);
    const allowMock = isUnverifiedTestModeAllowed();

    if (!hasValidKey && !allowMock) {
      return sendJson(res, 503, { error: 'Payment verification gateway is not configured on the server.' });
    }

    let isSuccess = false;
    let flwTxId: string | undefined = undefined;
    let flwRef: string | undefined = undefined;
    let amountPaid = 0;
    let verifiedByApi = false;
    let flwPayloadData: any = null;

    if (hasValidKey) {
      try {
        const flwRes = await fetch(
          `https://api.flutterwave.com/v3/transactions/verify-by-reference?tx_ref=${encodeURIComponent(txRef)}`,
          {
            headers: {
              Authorization: `Bearer ${flwSecretKey}`,
              'Content-Type': 'application/json',
            },
          }
        );

        if (flwRes.ok) {
          const flwData = (await flwRes.json()) as any;
          if (flwData?.status === 'success' && flwData?.data?.status === 'successful') {
            const data = flwData.data;
            if ((data.currency || 'NGN').toUpperCase() === (payment.currency || 'NGN').toUpperCase()) {
              amountPaid = Number(data.amount);
              flwTxId = String(data.id || '');
              flwRef = data.flw_ref;
              flwPayloadData = data;
              verifiedByApi = true;
              isSuccess = true;
            }
          }
        }
      } catch (err) {
        console.warn('[Payments] Flutterwave check status call error:', err);
      }
    }

    // Test simulation fallback strictly gated to non-production + ALLOW_UNVERIFIED_TEST_PAYMENTS=true
    const forceSimulate = parsedUrl.searchParams.get('simulate') === 'true';
    if (!isSuccess && !hasValidKey && allowMock && forceSimulate) {
      isSuccess = true;
      amountPaid = payment.amount;
    }

    // 3. If verified, activate premium and update payment status
    if (isSuccess) {
      const requiredAmount = payment.amount;

      if (amountPaid < requiredAmount) {
        await updatePaymentStatus(txRef, {
          status: 'underpaid',
          flw_id: flwTxId,
          flw_ref: flwRef,
          amount_paid: amountPaid,
        });
        return sendJson(res, 200, {
          status: 'underpaid',
          isPremium: false,
          message: `Received ₦${amountPaid}, but required amount is ₦${requiredAmount}.`,
        });
      }

      const finalStatus = amountPaid > requiredAmount ? 'overpaid' : 'successful';
      const plan = await getPlanByCode(payment.plan_code);
      const durationDays = plan?.duration_days || 30;
      const feeDetails = extractFlutterwaveFeeAndSettlement(
        flwPayloadData,
        nairaToKobo(amountPaid),
        await getReferralSettingsServer()
      );

      const outcome = await completeVerifiedPaymentAndCommission({
        txRef,
        finalStatus,
        flwId: flwTxId,
        flwRef: flwRef || null,
        amountPaid,
        appFeeKobo: feeDetails.appFeeKobo,
        amountSettledKobo: feeDetails.amountSettledKobo,
        flwPaymentType: feeDetails.paymentType,
        paymentFingerprintHash: feeDetails.paymentFingerprintHash,
        durationDays,
        verifiedByFlwApi: verifiedByApi,
        userId: payment.user_id,
        userEmail: user.email,
        planCode: payment.plan_code,
      });

      return sendJson(res, 200, {
        status: 'successful',
        isPremium: outcome.isPremium,
        expiresAt: outcome.expiresAt,
        bonusDaysGranted: outcome.bonusDaysGranted,
        amountPaid,
      });
    }

    return sendJson(res, 200, {
      status: payment.status || 'pending',
      isPremium: false,
      message: 'Transfer not yet confirmed. Inter-bank transfers typically take 30–90 seconds to clear.',
    });
  } catch (err: any) {
    console.error('[Payments] Check transfer status error:', err);
    return sendJson(res, 500, { error: 'Failed to verify transfer status' });
  }
}
