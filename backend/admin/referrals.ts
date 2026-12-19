/**
 * /api/admin/referrals/* — Admin Referral, Ambassador, Payout & Fraud Console API
 *
 * Protected strictly by `requireAdmin`.
 * Routes:
 *   GET  /api/admin/referrals
 *   GET  /api/admin/referrals/export-payouts-csv
 *   POST /api/admin/referrals
 */
import type { IncomingMessage, ServerResponse } from 'node:http';
import { requireAdmin, sendJson, readJson } from '../_lib.mjs';
import { getSupabaseAdmin } from '../lib/supabase-server';
import {
  getReferralSettingsServer,
  normalizeReferralCode,
  isValidReferralCodeFormat,
  escapeCsvCell,
  writeReferralAuditLog,
  resolveSupabaseProfileId,
} from '../lib/referrals-server';

export default async function handler(req: IncomingMessage, res: ServerResponse): Promise<void> {
  const admin = await requireAdmin(req, res);
  if (!admin) return;

  const sb = getSupabaseAdmin();
  if (!sb) {
    return sendJson(res, 503, { error: 'Supabase admin client is not configured.' });
  }

  const parsedUrl = new URL(req.url || '', 'http://localhost');
  const path = parsedUrl.pathname;
  const adminProfileId = await resolveSupabaseProfileId(admin);

  try {
    // 1. GET /api/admin/referrals/export-payouts-csv
    if (path.endsWith('/export-payouts-csv') && req.method === 'GET') {
      const ALLOWED_PAYOUT_STATUSES = new Set(['all', 'requested', 'approved', 'paid', 'rejected', 'cancelled']);
      const rawStatus = (parsedUrl.searchParams.get('status') || 'approved').trim().toLowerCase();
      if (!ALLOWED_PAYOUT_STATUSES.has(rawStatus)) {
        return sendJson(res, 400, {
          error: 'Invalid status filter. Allowed values: requested, approved, paid, rejected, cancelled, all.',
        });
      }
      const statusFilter = rawStatus;
      let query = sb
        .from('payouts')
        .select('*, profiles:ambassador_user_id(full_name, email)')
        .order('requested_at', { ascending: false });

      if (statusFilter !== 'all') {
        query = query.eq('status', statusFilter);
      }

      const { data, error } = await query.limit(500);
      if (error) throw error;

      const header = [
        'payout_id',
        'status',
        'ambassador_name',
        'ambassador_email',
        'is_donation',
        'donation_target',
        'bank_name',
        'bank_code',
        'account_number',
        'account_name',
        'gross_amount_ngn',
        'transfer_fee_ngn',
        'net_payout_ngn',
        'requested_at',
        'transfer_reference',
      ];

      const lines = [header.join(',')];
      for (const row of data || []) {
        lines.push(
          [
            row.id,
            row.status,
            row.profiles?.full_name || '',
            row.profiles?.email || '',
            row.is_donation ? 'YES' : 'NO',
            row.donation_target || '',
            row.bank_name || '',
            row.bank_code || '',
            row.account_number || '',
            row.account_name || '',
            (Number(row.amount_kobo || 0) / 100).toFixed(2),
            (Number(row.transfer_fee_kobo || 0) / 100).toFixed(2),
            (Number(row.net_payout_kobo || 0) / 100).toFixed(2),
            row.requested_at || '',
            row.transfer_reference || '',
          ]
            .map(escapeCsvCell)
            .join(',')
        );
      }

      res.statusCode = 200;
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="nooraya-payouts-${statusFilter}-${new Date().toISOString().slice(0, 10)}.csv"`);
      res.end(lines.join('\n'));
      return;
    }

    // 2. GET /api/admin/referrals
    if (req.method === 'GET') {
      const search = (parsedUrl.searchParams.get('search') || '').trim().toLowerCase();
      const status = parsedUrl.searchParams.get('status') || 'all';

      const [
        settings,
        { data: ambassadors },
        { data: referrals },
        { data: commissions },
        { data: payouts },
        { data: fraudFlags },
        { data: rejections },
        { data: auditLogs },
      ] = await Promise.all([
        getReferralSettingsServer(),
        sb.from('ambassadors').select('*, profiles:user_id(full_name, email)').order('created_at', { ascending: false }).limit(200),
        sb.from('referrals').select('*, referrer:referrer_user_id(full_name, email), referred:referred_user_id(full_name, email)').order('created_at', { ascending: false }).limit(200),
        sb.from('commissions').select('*, referrer:referrer_user_id(full_name, email), referred:referred_user_id(full_name, email)').order('created_at', { ascending: false }).limit(200),
        sb.from('payouts').select('*, profiles:ambassador_user_id(full_name, email)').order('requested_at', { ascending: false }).limit(200),
        sb.from('referral_fraud_flags').select('*, referrer:referrer_user_id(full_name, email), referred:referred_user_id(full_name, email)').order('created_at', { ascending: false }).limit(200),
        sb.from('referral_rejections').select('*').order('created_at', { ascending: false }).limit(100),
        sb.from('referral_audit_log').select('*').order('created_at', { ascending: false }).limit(150),
      ]);

      const matchSearch = (row: any) => {
        if (!search) return true;
        return JSON.stringify(row).toLowerCase().includes(search);
      };

      const commList = (commissions || []).filter(
        (c: any) => (status === 'all' || c.status === status) && matchSearch(c)
      );
      const refList = (referrals || []).filter(matchSearch);
      const ambList = (ambassadors || []).filter(
        (a: any) => (status === 'all' || a.status === status) && matchSearch(a)
      );
      const payoutList = (payouts || []).filter(
        (p: any) => (status === 'all' || p.status === status) && matchSearch(p)
      );

      const allComms = commissions || [];
      const summary = {
        total_referrals: (referrals || []).length,
        paying_referrals: (referrals || []).filter((r: any) => r.first_paid_at).length,
        pending_ambassadors: (ambassadors || []).filter((a: any) => a.status === 'pending').length,
        pending_payouts: (payouts || []).filter((p: any) => p.status === 'requested').length,
        open_fraud_flags: (fraudFlags || []).filter((f: any) => f.status === 'open').length,
        commissions_pending_kobo: allComms.filter((c: any) => c.status === 'pending').reduce((s: number, c: any) => s + Number(c.commission_amount_kobo || 0), 0),
        commissions_available_kobo: allComms.filter((c: any) => c.status === 'available').reduce((s: number, c: any) => s + Number(c.commission_amount_kobo || 0), 0),
        commissions_paid_kobo: allComms.filter((c: any) => c.status === 'paid').reduce((s: number, c: any) => s + Number(c.commission_amount_kobo || 0), 0),
        commissions_reversed_kobo: allComms.filter((c: any) => c.status === 'reversed').reduce((s: number, c: any) => s + Number(c.commission_amount_kobo || 0), 0),
        recent_paid_referrals_7d: (referrals || []).filter(
          (r: any) => r.first_paid_at && Date.now() - new Date(r.first_paid_at).getTime() <= 7 * 24 * 60 * 60 * 1000
        ).length,
      };

      return sendJson(res, 200, {
        ok: true,
        settings,
        summary,
        ambassadors: ambList,
        referrals: refList,
        commissions: commList,
        payouts: payoutList,
        fraud_flags: fraudFlags || [],
        rejections: rejections || [],
        audit_logs: auditLogs || [],
      });
    }

    // 3. POST /api/admin/referrals (mutations)
    if (req.method === 'POST') {
      const body = (await readJson(req).catch(() => ({}))) as any;
      const action = String(body.action || '');

      // 3a. Update singleton referral settings (applies ONLY to new payments!)
      if (action === 'update_settings') {
        const update: Record<string, any> = { updated_by: adminProfileId, updated_at: new Date().toISOString() };
        if (typeof body.referrals_enabled === 'boolean') update.referrals_enabled = body.referrals_enabled;
        if (body.commission_rate_bps !== undefined) {
          const bps = Math.round(Number(body.commission_rate_bps));
          if (bps < 0 || bps > 5000) return sendJson(res, 400, { error: 'Commission rate must be between 0% and 50%.' });
          update.commission_rate_bps = bps;
        }
        if (body.commission_base === 'gross' || body.commission_base === 'net') {
          update.commission_base = body.commission_base;
        }
        if (['first_payment', 'months', 'lifetime'].includes(body.commission_mode)) {
          update.commission_mode = body.commission_mode;
        }
        if (body.commission_months !== undefined) {
          update.commission_months = Math.min(120, Math.max(1, Math.round(Number(body.commission_months))));
        }
        if (body.hold_days !== undefined) {
          update.hold_days = Math.min(180, Math.max(0, Math.round(Number(body.hold_days))));
        }
        if (body.min_payout_kobo !== undefined) {
          update.min_payout_kobo = Math.max(0, Math.round(Number(body.min_payout_kobo)));
        }
        if (body.referred_user_reward_days !== undefined) {
          update.referred_user_reward_days = Math.min(90, Math.max(0, Math.round(Number(body.referred_user_reward_days))));
        }
        if (body.late_code_window_days !== undefined) {
          update.late_code_window_days = Math.min(90, Math.max(0, Math.round(Number(body.late_code_window_days))));
        }
        if (body.payout_fee_payer === 'ambassador' || body.payout_fee_payer === 'platform') {
          update.payout_fee_payer = body.payout_fee_payer;
        }
        if (body.rounding_mode === 'half_up' || body.rounding_mode === 'floor') {
          update.rounding_mode = body.rounding_mode;
        }

        const { data, error } = await sb
          .from('referral_settings')
          .update(update)
          .eq('id', 1)
          .select('*')
          .single();
        if (error) throw error;

        return sendJson(res, 200, { ok: true, settings: data, message: 'Referral rules saved (applies to new payments).' });
      }

      // 3b. Approve / suspend ambassador
      if (action === 'update_ambassador') {
        const ambassadorId = String(body.ambassador_id || '');
        if (!ambassadorId) return sendJson(res, 400, { error: 'ambassador_id is required.' });

        const { data: existing } = await sb.from('ambassadors').select('*').eq('id', ambassadorId).maybeSingle();
        if (!existing) return sendJson(res, 404, { error: 'Ambassador not found.' });

        const updates: Record<string, any> = { updated_at: new Date().toISOString() };
        if (['pending', 'approved', 'suspended'].includes(body.status)) {
          updates.status = body.status;
          if (body.status === 'approved') {
            updates.approved_by = adminProfileId;
            updates.approved_at = new Date().toISOString();
            updates.suspended_reason = null;
          } else if (body.status === 'suspended') {
            updates.suspended_reason = String(body.reason || 'Suspended by admin').slice(0, 200);
          }
        }
        if (body.commission_rate_bps_override !== undefined) {
          if (body.commission_rate_bps_override === null || body.commission_rate_bps_override === '') {
            updates.commission_rate_bps_override = null;
          } else {
            const bps = Math.round(Number(body.commission_rate_bps_override));
            if (bps < 0 || bps > 5000) return sendJson(res, 400, { error: 'Override rate must be between 0% and 50%.' });
            updates.commission_rate_bps_override = bps;
          }
        }

        // Optional vanity code assignment (e.g., MSSN-LOKOJA)
        if (body.vanity_code !== undefined) {
          const vanity = normalizeReferralCode(body.vanity_code);
          if (!vanity) {
            await sb
              .from('referral_codes')
              .update({ is_active: false })
              .eq('user_id', existing.user_id)
              .eq('is_vanity', true);
            updates.vanity_code = null;
          } else {
            if (!isValidReferralCodeFormat(vanity)) {
              return sendJson(res, 400, { error: 'Vanity code must be 4–32 uppercase letters, digits, or hyphens (e.g. MSSN-LOKOJA).' });
            }
            const { data: taken } = await sb
              .from('referral_codes')
              .select('id, user_id, is_active, is_vanity')
              .ilike('code', vanity)
              .maybeSingle();
            if (taken && taken.user_id !== existing.user_id) {
              return sendJson(res, 409, { error: `Vanity code ${vanity} is already taken.` });
            }

            // Deactivate any other vanity codes owned by this user
            await sb
              .from('referral_codes')
              .update({ is_active: false })
              .eq('user_id', existing.user_id)
              .eq('is_vanity', true)
              .neq('code', vanity);

            if (taken) {
              // Ensure the existing row belonging to this user is active
              if (!taken.is_active) {
                const { error: reactivateErr } = await sb
                  .from('referral_codes')
                  .update({ is_active: true })
                  .eq('id', taken.id);
                if (reactivateErr) throw reactivateErr;
              }
            } else {
              const { error: insertCodeErr } = await sb.from('referral_codes').insert({
                user_id: existing.user_id,
                code: vanity,
                is_vanity: true,
                is_active: true,
                created_by: adminProfileId,
              });
              if (insertCodeErr) {
                if (insertCodeErr.code === '23505') {
                  return sendJson(res, 409, { error: `Vanity code ${vanity} is already taken.` });
                }
                throw insertCodeErr;
              }
            }
            updates.vanity_code = vanity;
          }
        }

        const { data: updated, error } = await sb
          .from('ambassadors')
          .update(updates)
          .eq('id', ambassadorId)
          .select('*')
          .single();
        if (error) throw error;

        await writeReferralAuditLog({
          actorUserId: adminProfileId,
          actorRole: 'admin',
          action: 'ambassador_updated',
          entityType: 'ambassador',
          entityId: ambassadorId,
          oldValues: { status: existing.status, vanity_code: existing.vanity_code, override: existing.commission_rate_bps_override },
          newValues: updates,
        });

        return sendJson(res, 200, { ok: true, ambassador: updated, message: 'Ambassador updated.' });
      }

      // 3c. Release matured pending commissions -> available
      if (action === 'release_matured') {
        const { data: count, error } = await sb.rpc('release_matured_commissions');
        if (error) throw error;
        return sendJson(res, 200, {
          ok: true,
          released_count: Number(count || 0),
          message: `Released ${count || 0} matured commission(s) to available balance.`,
        });
      }

      // 3d. Manually reverse a commission
      if (action === 'reverse_commission') {
        const paymentId = String(body.payment_id || '');
        const reason = String(body.reason || 'manual_admin_reversal').slice(0, 200);
        if (!paymentId) return sendJson(res, 400, { error: 'payment_id is required.' });
        const { data, error } = await sb.rpc('reverse_payment_commission', {
          p_payment_id: paymentId,
          p_new_payment_status: 'refunded',
          p_reason: reason,
        });
        if (error) throw error;
        return sendJson(res, 200, { ok: true, result: data, message: 'Commission reversal processed.' });
      }

      // 3e. Payout lifecycle: approve / mark_paid / reject
      if (action === 'payout_action') {
        const payoutId = String(body.payout_id || '');
        const payoutAction = String(body.payout_action || '');
        const transferRef = String(body.transfer_reference || '').trim().slice(0, 120);
        const notes = String(body.admin_notes || '').trim().slice(0, 240);

        const { data: payout } = await sb.from('payouts').select('*').eq('id', payoutId).maybeSingle();
        if (!payout) return sendJson(res, 404, { error: 'Payout not found.' });

        // Verify linked available commissions still match the payout snapshot (prevents overpayment after refunds)
        const verifyLinkedCommissions = async () => {
          const { data: linked, error: linkErr } = await sb
            .from('commissions')
            .select('id, status, commission_amount_kobo')
            .eq('payout_id', payoutId);
          if (linkErr) throw linkErr;
          const rows = linked || [];
          const availableRows = rows.filter((c: any) => c.status === 'available');
          const availableSumKobo = availableRows.reduce(
            (sum: number, c: any) => sum + Number(c.commission_amount_kobo || 0),
            0
          );
          const hasInvalidLinked = rows.some((c: any) => c.status !== 'available');
          return {
            matches: !hasInvalidLinked && availableSumKobo > 0 && availableSumKobo === Number(payout.amount_kobo),
            availableSumKobo,
          };
        };

        if (payoutAction === 'approve') {
          if (payout.status !== 'requested') return sendJson(res, 400, { error: 'Only requested payouts can be approved.' });
          const check = await verifyLinkedCommissions();
          if (!check.matches) {
            return sendJson(res, 409, {
              error: `Linked available commissions (₦${(check.availableSumKobo / 100).toFixed(2)}) no longer match this payout request (₦${(Number(payout.amount_kobo) / 100).toFixed(2)}). Reject this stale payout so the ambassador can request the updated balance.`,
            });
          }
          const { data, error } = await sb
            .from('payouts')
            .update({
              status: 'approved',
              approved_by: adminProfileId,
              approved_at: new Date().toISOString(),
              admin_notes: notes || payout.admin_notes,
              updated_at: new Date().toISOString(),
            })
            .eq('id', payoutId)
            .select('*')
            .single();
          if (error) throw error;
          await writeReferralAuditLog({
            actorUserId: adminProfileId,
            actorRole: 'admin',
            action: 'payout_approved',
            entityType: 'payout',
            entityId: payoutId,
            newValues: { status: 'approved' },
          });
          return sendJson(res, 200, { ok: true, payout: data, message: 'Payout approved. Ready for bank transfer CSV export.' });
        }

        if (payoutAction === 'mark_paid') {
          if (!['requested', 'approved'].includes(payout.status)) {
            return sendJson(res, 400, { error: 'Only requested or approved payouts can be marked paid.' });
          }
          if (!payout.is_donation && !transferRef) {
            return sendJson(res, 400, { error: 'Please enter the bank transfer reference before marking paid.' });
          }
          const check = await verifyLinkedCommissions();
          if (!check.matches) {
            return sendJson(res, 409, {
              error: `Cannot mark paid: available linked commissions (₦${(check.availableSumKobo / 100).toFixed(2)}) do not match payout amount (₦${(Number(payout.amount_kobo) / 100).toFixed(2)}), likely due to a reversed commission. Reject this payout instead.`,
            });
          }
          const nowIso = new Date().toISOString();
          const { data, error } = await sb
            .from('payouts')
            .update({
              status: 'paid',
              transfer_reference: transferRef || 'DONATION-INTERNAL',
              paid_by: adminProfileId,
              paid_at: nowIso,
              admin_notes: notes || payout.admin_notes,
              updated_at: nowIso,
            })
            .eq('id', payoutId)
            .select('*')
            .single();
          if (error) throw error;

          // Mark linked commissions as paid
          await sb
            .from('commissions')
            .update({ status: 'paid', paid_at: nowIso, updated_at: nowIso })
            .eq('payout_id', payoutId)
            .eq('status', 'available');

          await writeReferralAuditLog({
            actorUserId: adminProfileId,
            actorRole: 'admin',
            action: 'payout_marked_paid',
            entityType: 'payout',
            entityId: payoutId,
            newValues: { status: 'paid', transfer_reference: transferRef || 'DONATION-INTERNAL' },
          });
          return sendJson(res, 200, { ok: true, payout: data, message: 'Payout marked as paid.' });
        }

        if (payoutAction === 'reject') {
          if (!['requested', 'approved'].includes(payout.status)) {
            return sendJson(res, 400, { error: 'Only requested or approved payouts can be rejected.' });
          }
          const { data, error } = await sb
            .from('payouts')
            .update({
              status: 'rejected',
              admin_notes: notes || 'Rejected by admin',
              updated_at: new Date().toISOString(),
            })
            .eq('id', payoutId)
            .select('*')
            .single();
          if (error) throw error;

          // Release linked commissions back to available unassigned pool
          await sb
            .from('commissions')
            .update({ payout_id: null, updated_at: new Date().toISOString() })
            .eq('payout_id', payoutId)
            .eq('status', 'available');

          await writeReferralAuditLog({
            actorUserId: adminProfileId,
            actorRole: 'admin',
            action: 'payout_rejected',
            entityType: 'payout',
            entityId: payoutId,
            newValues: { status: 'rejected', reason: notes },
          });
          return sendJson(res, 200, { ok: true, payout: data, message: 'Payout rejected and commissions returned to available balance.' });
        }

        return sendJson(res, 400, { error: 'Invalid payout_action.' });
      }

      // 3f. Resolve fraud flag
      if (action === 'resolve_fraud_flag') {
        const flagId = String(body.flag_id || '');
        const newStatus = ['reviewed', 'dismissed', 'confirmed'].includes(body.status) ? body.status : 'reviewed';
        const { data, error } = await sb
          .from('referral_fraud_flags')
          .update({
            status: newStatus,
            reviewed_by: adminProfileId,
            reviewed_at: new Date().toISOString(),
          })
          .eq('id', flagId)
          .select('*')
          .single();
        if (error) throw error;
        await writeReferralAuditLog({
          actorUserId: adminProfileId,
          actorRole: 'admin',
          action: 'fraud_flag_resolved',
          entityType: 'referral_fraud_flag',
          entityId: flagId,
          newValues: { status: newStatus },
        });
        return sendJson(res, 200, { ok: true, flag: data });
      }

      return sendJson(res, 400, { error: 'Unknown admin referral action.' });
    }

    return sendJson(res, 405, { error: 'Method not allowed' });
  } catch (err: any) {
    console.error('[admin/referrals] Error:', err);
    return sendJson(res, 500, { error: err?.message || 'Admin referral server error' });
  }
}
