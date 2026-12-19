// GET & POST /api/admin/payments
// Admin endpoints to view all payment transactions, re-verify stuck payments, and run batch reconciliation
import type { IncomingMessage, ServerResponse } from 'node:http';
import { requireAdmin, sendJson, readJson, q } from '../_lib.mjs';
import {
  listPaymentsAdmin,
  getPaymentByTxRef,
  updatePaymentStatus,
  completeVerifiedPaymentAndCommission,
  getPlanByCode,
} from '../lib/supabase-server';
import { getFlutterwaveSecretKey } from '../lib/flutterwave';
import {
  extractFlutterwaveFeeAndSettlement,
  getReferralSettingsServer,
  nairaToKobo,
} from '../lib/referrals-server';

export default async function handler(req: IncomingMessage, res: ServerResponse): Promise<void> {
  const admin = await requireAdmin(req, res);
  if (!admin) return;

  const url = new URL(req.url || '', 'http://localhost');

  if (req.method === 'GET') {
    const search = url.searchParams.get('search') || '';
    const status = url.searchParams.get('status') || 'all';
    const page = parseInt(url.searchParams.get('page') || '1', 10);
    const pageSize = parseInt(url.searchParams.get('pageSize') || '20', 10);

    const result = await listPaymentsAdmin({ search, status, page, pageSize });
    return sendJson(res, 200, { ok: true, ...result });
  }

  if (req.method === 'POST') {
    try {
      const body = (await readJson(req)) as any;
      const { action, tx_ref } = body;

      // 1. Re-verify a single stuck or pending transaction with Flutterwave API
      if (action === 'reverify' && tx_ref) {
        const payment = await getPaymentByTxRef(tx_ref);
        if (!payment) {
          return sendJson(res, 404, { error: 'Payment record not found' });
        }

        const flwSecretKey = getFlutterwaveSecretKey();
        if (!flwSecretKey || flwSecretKey.includes('placeholder')) {
          return sendJson(res, 400, {
            error: 'Flutterwave secret key is not configured for live verification.',
          });
        }

        const flwRes = await fetch(
          `https://api.flutterwave.com/v3/transactions/verify-by-reference?tx_ref=${encodeURIComponent(tx_ref)}`,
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
            error: (errData as any).message || 'Flutterwave was unable to verify reference.',
          });
        }

        const flwData = (await flwRes.json()) as any;
        if (flwData?.status === 'success' && flwData?.data?.status === 'successful') {
          const data = flwData.data;
          const amountPaid = Number(data.amount);
          const flwTxId = String(data.id || '');
          const flwRef = data.flw_ref;

          const requiredAmount = payment.amount;
          if (amountPaid < requiredAmount) {
            await updatePaymentStatus(tx_ref, {
              status: 'underpaid',
              flw_id: flwTxId,
              flw_ref: flwRef,
              amount_paid: amountPaid,
            });
            return sendJson(res, 200, {
              ok: false,
              status: 'underpaid',
              message: `Underpayment detected: received ₦${amountPaid}, required ₦${requiredAmount}.`,
            });
          }

          const finalStatus = amountPaid > requiredAmount ? 'overpaid' : 'successful';
          const plan = await getPlanByCode(payment.plan_code);
          const durationDays = plan?.duration_days || 30;
          const feeDetails = extractFlutterwaveFeeAndSettlement(
            data,
            nairaToKobo(amountPaid),
            await getReferralSettingsServer()
          );

          await completeVerifiedPaymentAndCommission({
            txRef: tx_ref,
            finalStatus,
            flwId: flwTxId,
            flwRef,
            amountPaid,
            appFeeKobo: feeDetails.appFeeKobo,
            amountSettledKobo: feeDetails.amountSettledKobo,
            flwPaymentType: feeDetails.paymentType,
            paymentFingerprintHash: feeDetails.paymentFingerprintHash,
            durationDays,
            verifiedByFlwApi: true,
            userId: payment.user_id,
            userEmail: payment.user_email || '',
            planCode: payment.plan_code,
          });

          return sendJson(res, 200, {
            ok: true,
            status: finalStatus,
            message: 'Transaction successfully verified and user premium activated!',
          });
        }

        return sendJson(res, 200, {
          ok: false,
          status: flwData?.data?.status || 'pending',
          message: 'Transaction is not marked successful in Flutterwave.',
        });
      }

      // 2. Batch Reconciliation Job: re-verify all pending payments in the last 24h
      if (action === 'reconcile') {
        const flwSecretKey = getFlutterwaveSecretKey();
        if (!flwSecretKey || flwSecretKey.includes('placeholder')) {
          return sendJson(res, 400, {
            error: 'Flutterwave secret key is not configured for live reconciliation.',
          });
        }

        const { rows } = await q(
          `SELECT * FROM payments 
           WHERE status = 'pending' AND created_at > now() - interval '24 hours' 
           ORDER BY created_at DESC LIMIT 50`
        ).catch(() => ({ rows: [] }));

        let checked = 0;
        let activated = 0;

        for (const p of rows || []) {
          checked++;
          try {
            const flwRes = await fetch(
              `https://api.flutterwave.com/v3/transactions/verify-by-reference?tx_ref=${encodeURIComponent(p.tx_ref)}`,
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
                const amountPaid = Number(data.amount);
                if (amountPaid < p.amount) {
                  await updatePaymentStatus(p.tx_ref, {
                    status: 'underpaid',
                    flw_id: String(data.id || ''),
                    flw_ref: data.flw_ref,
                    amount_paid: amountPaid,
                  });
                  continue;
                }
                const finalStatus = amountPaid > p.amount ? 'overpaid' : 'successful';
                const plan = await getPlanByCode(p.plan_code);
                const feeDetails = extractFlutterwaveFeeAndSettlement(
                  data,
                  nairaToKobo(amountPaid),
                  await getReferralSettingsServer()
                );

                await completeVerifiedPaymentAndCommission({
                  txRef: p.tx_ref,
                  finalStatus,
                  flwId: String(data.id || ''),
                  flwRef: data.flw_ref,
                  amountPaid,
                  appFeeKobo: feeDetails.appFeeKobo,
                  amountSettledKobo: feeDetails.amountSettledKobo,
                  flwPaymentType: feeDetails.paymentType,
                  paymentFingerprintHash: feeDetails.paymentFingerprintHash,
                  durationDays: plan?.duration_days || 30,
                  verifiedByFlwApi: true,
                  userId: p.user_id,
                  userEmail: '',
                  planCode: p.plan_code,
                });
                activated++;
              }
            }
          } catch (e) {
            console.warn(`[reconcile] Error checking ${p.tx_ref}:`, e);
          }
        }

        return sendJson(res, 200, {
          ok: true,
          checked,
          activated,
          message: `Reconciliation completed: ${checked} checked, ${activated} activated.`,
        });
      }

      return sendJson(res, 400, { error: 'Unknown action' });
    } catch (err: any) {
      console.error('[admin/payments] Error:', err);
      return sendJson(res, 500, { error: err?.message || 'Server error' });
    }
  }

  return sendJson(res, 405, { error: 'Method not allowed' });
}
