/**
 * /api/referrals/* — Public & Authenticated Referral/Ambassador Endpoints
 *
 * Routes:
 *   GET  /api/referrals/config
 *   POST /api/referrals/validate
 *   GET  /api/referrals/me
 *   POST /api/referrals/attribute
 *   POST /api/referrals/apply-ambassador
 *   POST /api/referrals/update-bank
 *   POST /api/referrals/payout-request
 *   GET  /api/referrals/branches
 */
import type { IncomingMessage, ServerResponse } from 'node:http';
import { getAuthUser, requireAuth, sendJson, readJson } from './_lib.mjs';
import { getSupabaseAdmin } from './lib/supabase-server';
import {
  getReferralSettingsServer,
  normalizeReferralCode,
  isValidReferralCodeFormat,
  ensureUserReferralCode,
  resolveSupabaseProfileId,
  getClientIpHash,
  hashPrivacySignal,
  logReferralRejection,
  writeReferralAuditLog,
  isUserAdmin,
} from './lib/referrals-server';

function sanitizePublicSettings(s: Awaited<ReturnType<typeof getReferralSettingsServer>>) {
  return {
    referrals_enabled: s.referrals_enabled,
    commission_rate_bps: s.commission_rate_bps,
    commission_base: s.commission_base,
    commission_mode: s.commission_mode,
    commission_months: s.commission_months,
    hold_days: s.hold_days,
    min_payout_kobo: s.min_payout_kobo,
    referred_user_reward_days: s.referred_user_reward_days,
    late_code_window_days: s.late_code_window_days,
    payout_fee_payer: s.payout_fee_payer,
    rounding_mode: s.rounding_mode,
  };
}

function maskFirstNameInitial(fullName?: string | null): string {
  const cleaned = (fullName || '').trim();
  if (!cleaned) return 'Member';
  const parts = cleaned.split(/\s+/);
  if (parts.length >= 2 && parts[1].length > 0) {
    return `${parts[0]} ${parts[1][0].toUpperCase()}.`;
  }
  return parts[0];
}

export default async function handler(req: IncomingMessage, res: ServerResponse): Promise<void> {
  const urlPath = (req.url || '').split('?')[0];
  const sub = urlPath.replace(/^\/api\/referrals\/?/, '');
  const sb = getSupabaseAdmin();

  try {
    // 1. GET /api/referrals/config
    if (sub === 'config' && req.method === 'GET') {
      const settings = await getReferralSettingsServer();
      const user = await getAuthUser(req).catch(() => null);
      return sendJson(res, 200, {
        ok: true,
        config: sanitizePublicSettings(settings),
        is_admin_preview: isUserAdmin(user),
      });
    }

    // 2. POST /api/referrals/validate
    if (sub === 'validate' && req.method === 'POST') {
      const body = (await readJson(req).catch(() => ({}))) as any;
      const code = normalizeReferralCode(body.code);
      const deviceHash = hashPrivacySignal(body.deviceId);
      const ipHash = getClientIpHash(req);
      const authUser = await getAuthUser(req).catch(() => null);
      const profileId = authUser ? await resolveSupabaseProfileId(authUser) : null;
      const settings = await getReferralSettingsServer();

      if (!settings.referrals_enabled && !isUserAdmin(authUser)) {
        return sendJson(res, 200, {
          ok: true,
          valid: false,
          reason: 'feature_disabled',
          message: 'The referral program is not active yet.',
        });
      }

      if (!code || !isValidReferralCodeFormat(code)) {
        return sendJson(res, 200, {
          ok: true,
          valid: false,
          reason: 'invalid_format',
          message: 'Please enter a valid referral code (letters and numbers, e.g. K7MP4Q2X or MSSN-LOKOJA).',
        });
      }

      if (!sb) {
        return sendJson(res, 503, { ok: false, error: 'Database unavailable. Please try again.' });
      }

      const { data: codeRow } = await sb
        .from('referral_codes')
        .select('id, user_id, code, is_active, is_vanity')
        .ilike('code', code)
        .maybeSingle();

      if (!codeRow) {
        await logReferralRejection({ attemptedUserId: profileId, attemptedCode: code, reason: 'not_found', ipHash, deviceHash });
        return sendJson(res, 200, {
          ok: true,
          valid: false,
          reason: 'not_found',
          message: 'We could not find that referral code. Double-check the spelling and try again.',
        });
      }

      if (!codeRow.is_active) {
        await logReferralRejection({ attemptedUserId: profileId, attemptedCode: code, reason: 'inactive_code', ipHash, deviceHash });
        return sendJson(res, 200, {
          ok: true,
          valid: false,
          reason: 'inactive_code',
          message: 'That referral code is no longer active.',
        });
      }

      if (profileId && codeRow.user_id === profileId) {
        await logReferralRejection({ attemptedUserId: profileId, attemptedCode: code, reason: 'self_referral', ipHash, deviceHash });
        return sendJson(res, 200, {
          ok: true,
          valid: false,
          reason: 'self_referral',
          message: 'You cannot use your own referral code.',
        });
      }

      const { data: ambRow } = await sb
        .from('ambassadors')
        .select('status, organization_name')
        .eq('user_id', codeRow.user_id)
        .maybeSingle();

      if (ambRow?.status === 'suspended') {
        await logReferralRejection({ attemptedUserId: profileId, attemptedCode: code, reason: 'ambassador_suspended', ipHash, deviceHash });
        return sendJson(res, 200, {
          ok: true,
          valid: false,
          reason: 'ambassador_suspended',
          message: 'This ambassador code is temporarily suspended.',
        });
      }

      const { data: refProfile } = await sb
        .from('profiles')
        .select('full_name')
        .eq('id', codeRow.user_id)
        .maybeSingle();

      const label = ambRow?.organization_name || maskFirstNameInitial(refProfile?.full_name);
      const rewardDays = settings.referred_user_reward_days;

      return sendJson(res, 200, {
        ok: true,
        valid: true,
        code: codeRow.code,
        referrer_label: label,
        reward_days: rewardDays,
        message:
          rewardDays > 0
            ? `Valid code from ${label}! You'll get +${rewardDays} extra Premium days on your first paid month.`
            : `Valid code from ${label}!`,
      });
    }

    // 3. GET /api/referrals/me (authenticated)
    if (sub === 'me' && req.method === 'GET') {
      const user = await requireAuth(req, res);
      if (!user) return;
      if (!sb) return sendJson(res, 503, { error: 'Database unavailable.' });

      const profileId = await resolveSupabaseProfileId(user);
      if (!profileId) {
        return sendJson(res, 404, { error: 'Profile record not found in Supabase.' });
      }

      const settings = await getReferralSettingsServer();
      const codes = await ensureUserReferralCode(profileId);

      // Release matured commissions on read for freshness (best effort)
      try {
        await sb.rpc('release_matured_commissions');
      } catch {}

      const [
        { data: profile },
        { data: ambassador },
        { data: referredBy },
        { data: referrals },
        { data: commissions },
        { data: payouts },
        { count: paidPaymentsCount },
      ] = await Promise.all([
        sb.from('profiles').select('id, created_at, full_name, is_premium').eq('id', profileId).maybeSingle(),
        sb.from('ambassadors').select('*').eq('user_id', profileId).maybeSingle(),
        sb.from('referrals').select('code_used, attribution_source, created_at, first_paid_at, reward_days_granted').eq('referred_user_id', profileId).maybeSingle(),
        sb.from('referrals').select('id, referred_user_id, code_used, created_at, first_paid_at, profiles:referred_user_id(full_name)').eq('referrer_user_id', profileId).order('created_at', { ascending: false }).limit(100),
        sb.from('commissions').select('id, referral_id, plan_code, gross_amount_kobo, processor_fee_kobo, net_amount_kobo, base_type, base_amount_kobo, rate_bps, commission_amount_kobo, payment_sequence, status, available_at, paid_at, reversed_at, payout_id, created_at').eq('referrer_user_id', profileId).order('created_at', { ascending: false }).limit(100),
        sb.from('payouts').select('*').eq('ambassador_user_id', profileId).order('requested_at', { ascending: false }).limit(50),
        sb.from('payments').select('*', { count: 'exact', head: true }).eq('user_id', profileId).in('status', ['successful', 'overpaid']),
      ]);

      const commRows = Array.isArray(commissions) ? commissions : [];
      const pendingKobo = commRows
        .filter((c: any) => c.status === 'pending')
        .reduce((acc: number, c: any) => acc + Number(c.commission_amount_kobo || 0), 0);
      const availableUnassignedKobo = commRows
        .filter((c: any) => c.status === 'available' && !c.payout_id)
        .reduce((acc: number, c: any) => acc + Number(c.commission_amount_kobo || 0), 0);
      const availableInPayoutKobo = commRows
        .filter((c: any) => c.status === 'available' && Boolean(c.payout_id))
        .reduce((acc: number, c: any) => acc + Number(c.commission_amount_kobo || 0), 0);
      const paidKobo = commRows
        .filter((c: any) => c.status === 'paid')
        .reduce((acc: number, c: any) => acc + Number(c.commission_amount_kobo || 0), 0);
      const reversedKobo = commRows
        .filter((c: any) => c.status === 'reversed')
        .reduce((acc: number, c: any) => acc + Number(c.commission_amount_kobo || 0), 0);

      // Privacy-safe referral list: NEVER expose email or phone numbers
      const safeReferrals = (referrals || []).map((r: any) => {
        const refComms = commRows.filter((c: any) => c.referral_id === r.id);
        return {
          id: r.id,
          display_label: maskFirstNameInitial(r.profiles?.full_name),
          signed_up_at: r.created_at,
          has_paid: Boolean(r.first_paid_at),
          first_paid_at: r.first_paid_at,
          code_used: r.code_used,
          total_commission_kobo: refComms
            .filter((c: any) => c.status !== 'reversed')
            .reduce((acc: number, c: any) => acc + Number(c.commission_amount_kobo || 0), 0),
        };
      });

      const createdAtMs = profile?.created_at ? new Date(profile.created_at).getTime() : Date.now();
      const daysSinceSignup = (Date.now() - createdAtMs) / (1000 * 60 * 60 * 24);
      const canAddLateCode =
        !referredBy &&
        (paidPaymentsCount || 0) === 0 &&
        daysSinceSignup <= settings.late_code_window_days;

      // Determine effective rate for this user (override if approved ambassador)
      const effectiveRateBps =
        ambassador?.status === 'approved' && ambassador.commission_rate_bps_override !== null
          ? Number(ambassador.commission_rate_bps_override)
          : settings.commission_rate_bps;

      return sendJson(res, 200, {
        ok: true,
        config: {
          ...sanitizePublicSettings(settings),
          effective_rate_bps: effectiveRateBps,
        },
        code: codes.activeShareCode,
        standard_code: codes.standardCode,
        vanity_code: codes.vanityCode,
        referred_by: referredBy || null,
        can_add_late_code: canAddLateCode,
        late_code_days_left: Math.max(0, Math.ceil(settings.late_code_window_days - daysSinceSignup)),
        ambassador: ambassador || null,
        stats: {
          total_signups: safeReferrals.length,
          paying_users: safeReferrals.filter((r: any) => r.has_paid).length,
          pending_kobo: pendingKobo,
          available_kobo: availableUnassignedKobo,
          processing_payout_kobo: availableInPayoutKobo,
          paid_kobo: paidKobo,
          reversed_kobo: reversedKobo,
          can_request_payout:
            settings.referrals_enabled &&
            availableUnassignedKobo >= settings.min_payout_kobo &&
            ambassador?.status !== 'suspended',
        },
        referrals: safeReferrals,
        commissions: commRows,
        payouts: payouts || [],
      });
    }

    // 4. POST /api/referrals/attribute
    if (sub === 'attribute' && req.method === 'POST') {
      const user = await requireAuth(req, res);
      if (!user) return;
      if (!sb) return sendJson(res, 503, { error: 'Database unavailable.' });

      const body = (await readJson(req).catch(() => ({}))) as any;
      const code = normalizeReferralCode(body.code);
      const rawSource = String(body.source || 'typed');
      const source = ['link', 'typed', 'google_oauth', 'late_add'].includes(rawSource)
        ? rawSource
        : 'typed';
      const deviceHash = hashPrivacySignal(body.deviceId);
      const ipHash = getClientIpHash(req);

      const profileId = await resolveSupabaseProfileId(user);
      if (!profileId) {
        return sendJson(res, 404, { error: 'Account profile not ready yet. Please try again.' });
      }

      const settings = await getReferralSettingsServer();
      if (!settings.referrals_enabled && !isUserAdmin(user)) {
        await logReferralRejection({ attemptedUserId: profileId, attemptedCode: code, reason: 'feature_disabled', ipHash, deviceHash });
        return sendJson(res, 400, { error: 'The referral program is currently turned off.' });
      }

      if (!code || !isValidReferralCodeFormat(code)) {
        await logReferralRejection({ attemptedUserId: profileId, attemptedCode: code, reason: 'invalid_format', ipHash, deviceHash });
        return sendJson(res, 400, { error: 'Invalid referral code format.' });
      }

      // Check if user already has a locked referral
      const { data: existingRef } = await sb
        .from('referrals')
        .select('id, code_used')
        .eq('referred_user_id', profileId)
        .maybeSingle();

      if (existingRef) {
        await logReferralRejection({ attemptedUserId: profileId, attemptedCode: code, reason: 'already_referred', ipHash, deviceHash });
        return sendJson(res, 409, { error: `Your account is already linked to referral code ${existingRef.code_used}.` });
      }

      // Universal server-side eligibility checks (never let client `source` bypass payment/window rules)
      const [{ count: paidCount }, { data: profile }] = await Promise.all([
        sb.from('payments').select('*', { count: 'exact', head: true }).eq('user_id', profileId).in('status', ['successful', 'overpaid']),
        sb.from('profiles').select('created_at').eq('id', profileId).maybeSingle(),
      ]);

      if ((paidCount || 0) > 0) {
        await logReferralRejection({ attemptedUserId: profileId, attemptedCode: code, reason: 'already_paid', ipHash, deviceHash });
        return sendJson(res, 400, { error: 'Referral codes can only be added before your first Premium payment.' });
      }

      const createdMs = profile?.created_at ? new Date(profile.created_at).getTime() : 0;
      const ageMs = createdMs ? Math.max(0, Date.now() - createdMs) : Number.POSITIVE_INFINITY;
      const IN_FLIGHT_SIGNUP_WINDOW_MS = 15 * 60 * 1000; // 15 minutes for signup/OAuth redirect completion
      const lateWindowMs = Math.max(0, settings.late_code_window_days) * 24 * 60 * 60 * 1000;
      const allowedWindowMs = Math.max(IN_FLIGHT_SIGNUP_WINDOW_MS, lateWindowMs);

      if (ageMs > allowedWindowMs) {
        await logReferralRejection({ attemptedUserId: profileId, attemptedCode: code, reason: 'window_expired', ipHash, deviceHash });
        return sendJson(res, 400, {
          error: `Referral codes can only be added within ${settings.late_code_window_days} days of creating your account.`,
        });
      }

      // Override claimed source if account is past the initial in-flight signup window
      const effectiveSource = ageMs > IN_FLIGHT_SIGNUP_WINDOW_MS ? 'late_add' : source;

      // Resolve code owner
      const { data: codeRow } = await sb
        .from('referral_codes')
        .select('id, user_id, code, is_active')
        .ilike('code', code)
        .maybeSingle();

      if (!codeRow) {
        await logReferralRejection({ attemptedUserId: profileId, attemptedCode: code, reason: 'not_found', ipHash, deviceHash });
        return sendJson(res, 404, { error: 'That referral code does not exist.' });
      }

      if (!codeRow.is_active) {
        await logReferralRejection({ attemptedUserId: profileId, attemptedCode: code, reason: 'inactive_code', ipHash, deviceHash });
        return sendJson(res, 400, { error: 'That referral code is no longer active.' });
      }

      // Block self-referral
      if (codeRow.user_id === profileId) {
        await logReferralRejection({ attemptedUserId: profileId, attemptedCode: code, reason: 'self_referral', ipHash, deviceHash });
        return sendJson(res, 400, { error: 'You cannot refer yourself.' });
      }

      // Block suspended ambassador
      const { data: ambRow } = await sb
        .from('ambassadors')
        .select('status')
        .eq('user_id', codeRow.user_id)
        .maybeSingle();

      if (ambRow?.status === 'suspended') {
        await logReferralRejection({ attemptedUserId: profileId, attemptedCode: code, reason: 'ambassador_suspended', ipHash, deviceHash });
        return sendJson(res, 400, { error: 'That ambassador code is currently suspended.' });
      }

      // Check same-device self-second-account abuse: if the referrer used the exact same device hash
      // on their own previous attribution or signup within 30 days, flag/block conservatively.
      if (deviceHash) {
        const { data: sameDevReferrer } = await sb
          .from('referrals')
          .select('id')
          .eq('referred_user_id', codeRow.user_id)
          .eq('device_fingerprint_hash', deviceHash)
          .maybeSingle();

        if (sameDevReferrer) {
          await logReferralRejection({ attemptedUserId: profileId, attemptedCode: code, reason: 'multi_account_suspected', ipHash, deviceHash });
          return sendJson(res, 400, { error: 'This referral code could not be applied from the same device.' });
        }
      }

      // Insert locked referral row (unique per referred_user_id)
      const { data: inserted, error: insErr } = await sb
        .from('referrals')
        .insert({
          referred_user_id: profileId,
          referrer_user_id: codeRow.user_id,
          referral_code_id: codeRow.id,
          code_used: codeRow.code,
          attribution_source: effectiveSource,
          device_fingerprint_hash: deviceHash,
          ip_hash: ipHash,
        })
        .select('id, code_used, attribution_source, locked_at')
        .single();

      if (insErr) {
        if (insErr.code === '23505') {
          await logReferralRejection({ attemptedUserId: profileId, attemptedCode: code, reason: 'already_referred', ipHash, deviceHash });
          return sendJson(res, 409, { error: 'Your account already has a referral code applied.' });
        }
        throw insErr;
      }

      // Non-blocking burst fraud flags (do NOT block honest campus/mosque signups!)
      if (ipHash) {
        const since24h = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
        const { count } = await sb
          .from('referrals')
          .select('*', { count: 'exact', head: true })
          .eq('ip_hash', ipHash)
          .gte('created_at', since24h);
        if ((count || 0) >= 4) {
          await sb.from('referral_fraud_flags').insert({
            referral_id: inserted.id,
            referrer_user_id: codeRow.user_id,
            referred_user_id: profileId,
            flag_type: 'ip_burst',
            severity: 'medium',
            details: { count_24h: count, note: 'Multiple signups from same IP within 24h' },
          });
        }
      }

      if (deviceHash) {
        const since7d = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();
        const { count } = await sb
          .from('referrals')
          .select('*', { count: 'exact', head: true })
          .eq('device_fingerprint_hash', deviceHash)
          .gte('created_at', since7d);
        if ((count || 0) >= 3) {
          await sb.from('referral_fraud_flags').insert({
            referral_id: inserted.id,
            referrer_user_id: codeRow.user_id,
            referred_user_id: profileId,
            flag_type: 'device_burst',
            severity: 'high',
            details: { count_7d: count, note: 'Multiple signups from same device within 7 days' },
          });
        }
      }

      await writeReferralAuditLog({
        actorUserId: profileId,
        actorRole: 'user',
        action: 'referral_attributed',
        entityType: 'referral',
        entityId: inserted.id,
        newValues: { code_used: inserted.code_used, source },
      });

      return sendJson(res, 200, {
        ok: true,
        referral: inserted,
        reward_days: settings.referred_user_reward_days,
        message:
          settings.referred_user_reward_days > 0
            ? `Referral code ${inserted.code_used} applied! You will receive +${settings.referred_user_reward_days} extra Premium days on your first paid month.`
            : `Referral code ${inserted.code_used} applied!`,
      });
    }

    // 5. POST /api/referrals/apply-ambassador
    if (sub === 'apply-ambassador' && req.method === 'POST') {
      const user = await requireAuth(req, res);
      if (!user) return;
      if (!sb) return sendJson(res, 503, { error: 'Database unavailable.' });

      const body = (await readJson(req).catch(() => ({}))) as any;
      const organizationName = String(body.organization_name || '').trim().slice(0, 120);
      const branchCode = String(body.branch_code || '').trim().toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, 40) || null;
      const termsAccepted = Boolean(body.terms_accepted);
      const termsVersion = String(body.terms_version || '2026-12-draft-v1').slice(0, 40);
      const donationOptIn = Boolean(body.donation_opt_in);
      const donationTarget = String(body.donation_target || '').trim().slice(0, 120) || null;

      if (!termsAccepted) {
        return sendJson(res, 400, { error: 'Please accept the Ambassador Terms to apply.' });
      }

      const profileId = await resolveSupabaseProfileId(user);
      if (!profileId) return sendJson(res, 404, { error: 'Profile not found.' });

      const { data: existing } = await sb
        .from('ambassadors')
        .select('*')
        .eq('user_id', profileId)
        .maybeSingle();

      if (existing) {
        const { data: updated, error } = await sb
          .from('ambassadors')
          .update({
            organization_name: organizationName || existing.organization_name,
            branch_code: branchCode || existing.branch_code,
            donation_opt_in: donationOptIn,
            donation_target: donationTarget,
            terms_version: termsVersion,
            terms_accepted_at: existing.terms_accepted_at || new Date().toISOString(),
          })
          .eq('user_id', profileId)
          .select('*')
          .single();
        if (error) throw error;
        return sendJson(res, 200, { ok: true, ambassador: updated, message: 'Ambassador profile updated.' });
      }

      const { data: created, error } = await sb
        .from('ambassadors')
        .insert({
          user_id: profileId,
          organization_name: organizationName || null,
          branch_code: branchCode,
          status: 'pending',
          donation_opt_in: donationOptIn,
          donation_target: donationTarget,
          terms_version: termsVersion,
          terms_accepted_at: new Date().toISOString(),
        })
        .select('*')
        .single();
      if (error) throw error;

      await writeReferralAuditLog({
        actorUserId: profileId,
        actorRole: 'user',
        action: 'ambassador_applied',
        entityType: 'ambassador',
        entityId: created.id,
        newValues: { organization_name: organizationName, branch_code: branchCode },
      });

      return sendJson(res, 201, {
        ok: true,
        ambassador: created,
        message: 'Application submitted! An admin will review and approve your ambassador status shortly.',
      });
    }

    // 6. POST /api/referrals/update-bank
    if (sub === 'update-bank' && req.method === 'POST') {
      const user = await requireAuth(req, res);
      if (!user) return;
      if (!sb) return sendJson(res, 503, { error: 'Database unavailable.' });

      const body = (await readJson(req).catch(() => ({}))) as any;
      const bankCode = String(body.bank_code || '').trim().slice(0, 20) || null;
      const bankName = String(body.bank_name || '').trim().slice(0, 100);
      const accountNumber = String(body.account_number || '').replace(/\D/g, '').slice(0, 15);
      const accountName = String(body.account_name || '').trim().slice(0, 120);
      const donationOptIn = Boolean(body.donation_opt_in);
      const donationTarget = String(body.donation_target || '').trim().slice(0, 120) || null;

      if (!donationOptIn && (!bankName || accountNumber.length < 10 || !accountName)) {
        return sendJson(res, 400, { error: 'Please provide your bank name, 10-digit account number, and account name.' });
      }

      const profileId = await resolveSupabaseProfileId(user);
      if (!profileId) return sendJson(res, 404, { error: 'Profile not found.' });

      const { data: existing } = await sb.from('ambassadors').select('id').eq('user_id', profileId).maybeSingle();
      const payload = {
        payout_bank_code: bankCode,
        payout_bank_name: bankName || null,
        payout_account_number: accountNumber || null,
        payout_account_name: accountName || null,
        donation_opt_in: donationOptIn,
        donation_target: donationTarget,
      };

      const query = existing
        ? sb.from('ambassadors').update(payload).eq('user_id', profileId).select('*').single()
        : sb.from('ambassadors').insert({ user_id: profileId, status: 'pending', ...payload }).select('*').single();

      const { data, error } = await query;
      if (error) throw error;

      return sendJson(res, 200, { ok: true, ambassador: data, message: 'Payout preferences saved.' });
    }

    // 7. POST /api/referrals/payout-request
    if (sub === 'payout-request' && req.method === 'POST') {
      const user = await requireAuth(req, res);
      if (!user) return;
      if (!sb) return sendJson(res, 503, { error: 'Database unavailable.' });

      const body = (await readJson(req).catch(() => ({}))) as any;
      const profileId = await resolveSupabaseProfileId(user);
      if (!profileId) return sendJson(res, 404, { error: 'Profile not found.' });

      const { data, error } = await sb.rpc('request_ambassador_payout', {
        p_user_id: profileId,
        p_is_donation: Boolean(body.is_donation),
        p_donation_target: body.donation_target ? String(body.donation_target).trim().slice(0, 120) : null,
      });

      if (error) {
        console.error('[referrals/payout-request] RPC error:', error);
        return sendJson(res, 500, { error: error.message || 'Failed to request payout.' });
      }

      if (!data?.ok) {
        return sendJson(res, 400, { error: data?.error || 'Payout request could not be completed.' });
      }

      return sendJson(res, 200, {
        ok: true,
        payout: data,
        message: 'Payout request submitted! It will appear in admin for bank transfer approval.',
      });
    }

    // 8. GET /api/referrals/branches
    if (sub === 'branches' && req.method === 'GET') {
      const user = await requireAuth(req, res);
      if (!user) return;
      if (!sb) return sendJson(res, 503, { error: 'Database unavailable.' });

      const { data, error } = await sb.rpc('get_branch_leaderboard');
      if (error) {
        return sendJson(res, 200, { ok: true, branches: [] });
      }
      return sendJson(res, 200, { ok: true, branches: data || [] });
    }

    return sendJson(res, 404, { error: 'Unknown referral endpoint' });
  } catch (err: any) {
    console.error('[referrals] Error:', err);
    return sendJson(res, 500, { error: err?.message || 'Internal referral server error' });
  }
}
