/**
 * Shared Server-Side Referral & Commission Engine Helpers
 *
 * Security & Integrity Rules:
 * - All money math uses INTEGER KOBO (no floating-point currency calculations).
 * - Rates use INTEGER BASIS POINTS (1000 bps = 10.00%).
 * - IP addresses, device IDs, and card/payment details are SHA-256 hashed with a
 *   server-side salt before storage (never stored raw).
 * - Never prints or commits secrets.
 */
import crypto from 'node:crypto';
import type { IncomingMessage } from 'node:http';
import { getSupabaseAdmin } from './supabase-server';

export const REFERRAL_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export interface ReferralSettings {
  referrals_enabled: boolean;
  commission_rate_bps: number;
  commission_base: 'gross' | 'net';
  commission_mode: 'first_payment' | 'months' | 'lifetime';
  commission_months: number;
  hold_days: number;
  min_payout_kobo: number;
  referred_user_reward_days: number;
  late_code_window_days: number;
  payout_fee_payer: 'ambassador' | 'platform';
  rounding_mode: 'half_up' | 'floor';
  default_flw_fee_bps: number;
  default_vat_bps: number;
  updated_at?: string;
}

export const DEFAULT_REFERRAL_SETTINGS: ReferralSettings = {
  referrals_enabled: false,
  commission_rate_bps: 1000, // 10%
  commission_base: 'net',
  commission_mode: 'months',
  commission_months: 3,
  hold_days: 14,
  min_payout_kobo: 100000, // ₦1,000.00
  referred_user_reward_days: 3,
  late_code_window_days: 7,
  payout_fee_payer: 'ambassador',
  rounding_mode: 'half_up',
  default_flw_fee_bps: 200, // 2.00%
  default_vat_bps: 750, // 7.50%
};

export function normalizeReferralCode(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  return raw.trim().toUpperCase().replace(/\s+/g, '');
}

export function isValidReferralCodeFormat(code: string): boolean {
  return /^[A-Z2-9][A-Z0-9-]{2,30}[A-Z0-9]$/.test(code);
}

export function generateSafeReferralCode(length = 8): string {
  const bytes = crypto.randomBytes(length);
  let out = '';
  for (let i = 0; i < length; i++) {
    out += REFERRAL_ALPHABET[bytes[i] % REFERRAL_ALPHABET.length];
  }
  return out;
}

let warnedMissingHashSalt = false;
function getHashSalt(): string {
  const configured = process.env.REFERRAL_HASH_SALT || process.env.AUTH_SECRET;
  if (configured && configured.trim()) return configured.trim();

  const isDeployed = Boolean(process.env.VERCEL || process.env.NODE_ENV === 'production');
  const serviceKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();

  if (isDeployed) {
    if (serviceKey) {
      if (!warnedMissingHashSalt) {
        warnedMissingHashSalt = true;
        console.error(
          '[referrals] SECURITY WARNING: REFERRAL_HASH_SALT (or AUTH_SECRET) is not set. Set REFERRAL_HASH_SALT in environment variables; using deterministic domain-separated service salt until configured.'
        );
      }
      return crypto
        .createHmac('sha256', serviceKey)
        .update('nooraya:referral-privacy-salt:v1')
        .digest('hex');
    }
    throw new Error('REFERRAL_HASH_SALT (or AUTH_SECRET) must be configured in production.');
  }

  if (!warnedMissingHashSalt && process.env.NODE_ENV !== 'test') {
    warnedMissingHashSalt = true;
    console.warn('[referrals] Using deterministic local-dev privacy hash salt because REFERRAL_HASH_SALT is unset.');
  }
  return 'nooraya-local-dev-hash-salt-v1';
}

export function isProductionRuntime(): boolean {
  return Boolean(process.env.VERCEL || process.env.NODE_ENV === 'production');
}

export function isValidFlutterwaveKey(key: string | null | undefined): key is string {
  if (typeof key !== 'string') return false;
  const trimmed = key.trim().replace(/^['"]|['"]$/g, '');
  if (!trimmed) return false;
  return !trimmed.toLowerCase().includes('placeholder');
}

/**
 * Unverified/simulated payments are strictly disallowed in production and require
 * an explicit opt-in flag (`ALLOW_UNVERIFIED_TEST_PAYMENTS=true`) locally.
 */
export function isUnverifiedTestModeAllowed(): boolean {
  if (isProductionRuntime()) return false;
  return process.env.ALLOW_UNVERIFIED_TEST_PAYMENTS === 'true';
}

export function hashPrivacySignal(value: string | null | undefined): string | null {
  const clean = typeof value === 'string' ? value.trim().toLowerCase() : '';
  if (!clean) return null;
  return crypto
    .createHmac('sha256', getHashSalt())
    .update(clean)
    .digest('hex');
}

export function getClientIpHash(req: IncomingMessage): string | null {
  const fwd = req.headers['x-forwarded-for'];
  const rawIp =
    (typeof fwd === 'string' ? fwd.split(',')[0] : '') ||
    (typeof req.headers['x-real-ip'] === 'string' ? req.headers['x-real-ip'] : '') ||
    req.socket?.remoteAddress ||
    '';
  return hashPrivacySignal(rawIp);
}

/**
 * Converts Naira (number or string) to exact integer kobo without float drift.
 */
export function nairaToKobo(amount: number | string | null | undefined): number {
  const n = Number(amount);
  if (!Number.isFinite(n) || n < 0) return 0;
  return Math.round(n * 100);
}

/**
 * Exact integer kobo commission calculation using BigInt division (no floating-point errors).
 */
export function calculateCommissionKobo(
  baseKobo: number,
  rateBps: number,
  roundingMode: 'half_up' | 'floor' = 'half_up'
): number {
  if (!Number.isFinite(baseKobo) || !Number.isFinite(rateBps)) return 0;
  if (baseKobo <= 0 || rateBps <= 0) return 0;
  const base = BigInt(Math.trunc(baseKobo));
  const rate = BigInt(Math.trunc(rateBps));
  const numerator = base * rate;
  if (roundingMode === 'floor') {
    return Number(numerator / 10000n);
  }
  return Number((numerator + 5000n) / 10000n);
}

/**
 * Flutterwave Nigeria transfer payout fee tiers (in kobo):
 * - <= ₦5,000   -> ₦10 (1,000 kobo)
 * - <= ₦50,000  -> ₦25 (2,500 kobo)
 * - >  ₦50,000  -> ₦50 (5,000 kobo)
 */
export function calculateNigeriaTransferFeeKobo(amountKobo: number): number {
  if (amountKobo <= 0) return 0;
  if (amountKobo <= 500000) return 1000;
  if (amountKobo <= 5000000) return 2500;
  return 5000;
}

/**
 * Computes fallback local Nigeria Flutterwave fee + 7.5% VAT on fee (in kobo)
 * when a verify response omits explicit `app_fee` / `amount_settled`.
 */
export function estimateFlutterwaveLocalFeeKobo(
  grossKobo: number,
  feeBps = 200,
  vatBps = 750
): number {
  if (grossKobo <= 0) return 0;
  const baseFee = calculateCommissionKobo(grossKobo, feeBps, 'half_up');
  const vat = calculateCommissionKobo(baseFee, vatBps, 'half_up');
  return baseFee + vat;
}

/**
 * Extracts verified processor fee and net settled amount (integer kobo)
 * from a Flutterwave v3 `/verify` transaction `data` object.
 */
export function extractFlutterwaveFeeAndSettlement(
  flwData: any,
  grossKobo: number,
  settings: Pick<ReferralSettings, 'default_flw_fee_bps' | 'default_vat_bps'> = DEFAULT_REFERRAL_SETTINGS
): {
  appFeeKobo: number;
  amountSettledKobo: number | null;
  netKobo: number;
  paymentType: string | null;
  paymentFingerprintHash: string | null;
} {
  const rawAppFee = flwData?.app_fee;
  const rawSettled = flwData?.amount_settled;

  const hasAppFee = rawAppFee !== undefined && rawAppFee !== null && Number.isFinite(Number(rawAppFee)) && Number(rawAppFee) >= 0;
  const hasSettled = rawSettled !== undefined && rawSettled !== null && Number.isFinite(Number(rawSettled)) && Number(rawSettled) >= 0;

  const rawSettledKobo = hasSettled ? nairaToKobo(rawSettled) : null;
  // Bound settled amount to [0, grossKobo] so currency/rounding anomalies never inflate net above gross
  const amountSettledKobo =
    rawSettledKobo !== null && rawSettledKobo >= 0 && rawSettledKobo <= grossKobo
      ? rawSettledKobo
      : null;
  let appFeeKobo: number;

  if (hasAppFee && Number(rawAppFee) > 0) {
    appFeeKobo = Math.min(grossKobo, nairaToKobo(rawAppFee));
  } else if (amountSettledKobo !== null) {
    appFeeKobo = Math.max(0, grossKobo - amountSettledKobo);
  } else {
    appFeeKobo = Math.min(
      grossKobo,
      estimateFlutterwaveLocalFeeKobo(
        grossKobo,
        settings.default_flw_fee_bps,
        settings.default_vat_bps
      )
    );
  }

  const netKobo =
    amountSettledKobo !== null
      ? amountSettledKobo
      : Math.max(0, grossKobo - appFeeKobo);

  // Hash non-sensitive payment instrument descriptor (e.g. card first6+last4+type or bank sender acct)
  const card = flwData?.card;
  const meta = flwData?.meta || {};
  const fpSource = card?.first_6digits && card?.last_4digits
    ? `card:${card.first_6digits}:${card.last_4digits}:${card.issuer || ''}`
    : meta?.originatoraccountnumber
    ? `bank:${meta.originatoraccountnumber}:${meta.bankname || ''}`
    : null;

  return {
    appFeeKobo,
    amountSettledKobo,
    netKobo,
    paymentType: typeof flwData?.payment_type === 'string' ? flwData.payment_type : null,
    paymentFingerprintHash: hashPrivacySignal(fpSource),
  };
}

/**
 * Escapes CSV cells and neutralizes spreadsheet formula injection (=, +, -, @, tab, CR).
 */
export function escapeCsvCell(value: unknown): string {
  const str = String(value ?? '');
  const safe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  if (/[",\n\r]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

/**
 * Reads singleton referral settings from Supabase (defaults safely to OFF).
 */
export async function getReferralSettingsServer(): Promise<ReferralSettings> {
  const sb = getSupabaseAdmin();
  if (!sb) return { ...DEFAULT_REFERRAL_SETTINGS };

  try {
    const { data, error } = await sb
      .from('referral_settings')
      .select('*')
      .eq('id', 1)
      .maybeSingle();

    if (!error && data) {
      return {
        referrals_enabled: Boolean(data.referrals_enabled),
        commission_rate_bps: Number(data.commission_rate_bps ?? DEFAULT_REFERRAL_SETTINGS.commission_rate_bps),
        commission_base: data.commission_base === 'gross' ? 'gross' : 'net',
        commission_mode:
          data.commission_mode === 'first_payment' || data.commission_mode === 'lifetime'
            ? data.commission_mode
            : 'months',
        commission_months: Number(data.commission_months ?? 3),
        hold_days: Number(data.hold_days ?? 14),
        min_payout_kobo: Number(data.min_payout_kobo ?? 100000),
        referred_user_reward_days: Number(data.referred_user_reward_days ?? 3),
        late_code_window_days: Number(data.late_code_window_days ?? 7),
        payout_fee_payer: data.payout_fee_payer === 'platform' ? 'platform' : 'ambassador',
        rounding_mode: data.rounding_mode === 'floor' ? 'floor' : 'half_up',
        default_flw_fee_bps: Number(data.default_flw_fee_bps ?? 200),
        default_vat_bps: Number(data.default_vat_bps ?? 750),
        updated_at: data.updated_at,
      };
    }
  } catch (err) {
    console.warn('[referrals] Failed to read referral_settings:', err);
  }

  return { ...DEFAULT_REFERRAL_SETTINGS };
}

/**
 * Ensures a profile has a unique standard referral code (idempotent fallback if SQL trigger missed it).
 */
export async function ensureUserReferralCode(userId: string): Promise<{
  standardCode: string | null;
  vanityCode: string | null;
  activeShareCode: string | null;
}> {
  const sb = getSupabaseAdmin();
  if (!sb || !userId) {
    return { standardCode: null, vanityCode: null, activeShareCode: null };
  }

  const { data: codes } = await sb
    .from('referral_codes')
    .select('id, code, is_vanity, is_active')
    .eq('user_id', userId)
    .order('is_vanity', { ascending: false });

  let standard = (codes || []).find((c: any) => !c.is_vanity && c.is_active)?.code || null;
  const vanity = (codes || []).find((c: any) => c.is_vanity && c.is_active)?.code || null;

  if (!standard) {
    for (let attempt = 0; attempt < 5; attempt++) {
      const candidate = generateSafeReferralCode(8);
      const { data: inserted, error } = await sb
        .from('referral_codes')
        .insert({
          user_id: userId,
          code: candidate,
          is_vanity: false,
          is_active: true,
        })
        .select('code')
        .maybeSingle();

      if (!error && inserted?.code) {
        standard = inserted.code;
        break;
      }
      // If unique violation on one_standard_per_user, refetch
      if (error?.code === '23505') {
        const { data: retry } = await sb
          .from('referral_codes')
          .select('code')
          .eq('user_id', userId)
          .eq('is_vanity', false)
          .maybeSingle();
        if (retry?.code) {
          standard = retry.code;
          break;
        }
      }
    }
  }

  return {
    standardCode: standard,
    vanityCode: vanity,
    activeShareCode: vanity || standard,
  };
}

/**
 * Resolves the authenticated user ID matching `public.profiles.id` (UUID).
 */
export async function resolveSupabaseProfileId(user: {
  uid?: string;
  email?: string | null;
}): Promise<string | null> {
  const sb = getSupabaseAdmin();
  if (!sb) return null;

  if (user.uid && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(user.uid)) {
    const { data } = await sb.from('profiles').select('id').eq('id', user.uid).maybeSingle();
    if (data?.id) return data.id;
  }

  if (user.email) {
    const { data } = await sb
      .from('profiles')
      .select('id')
      .ilike('email', user.email.trim())
      .maybeSingle();
    if (data?.id) return data.id;
  }

  return null;
}

/**
 * Writes an entry into `referral_audit_log` (best-effort, non-throwing).
 */
export async function writeReferralAuditLog(entry: {
  actorUserId?: string | null;
  actorRole?: string;
  action: string;
  entityType: string;
  entityId?: string | null;
  oldValues?: Record<string, any> | null;
  newValues?: Record<string, any> | null;
  reason?: string | null;
}): Promise<void> {
  const sb = getSupabaseAdmin();
  if (!sb) return;
  try {
    await sb.from('referral_audit_log').insert({
      actor_user_id: entry.actorUserId || null,
      actor_role: entry.actorRole || 'system',
      action: entry.action,
      entity_type: entry.entityType,
      entity_id: entry.entityId || null,
      old_values: entry.oldValues || null,
      new_values: entry.newValues || null,
      reason: entry.reason || null,
    });
  } catch (err) {
    console.warn('[referrals] audit log write skipped:', err);
  }
}

/**
 * Logs a rejected referral attribution attempt.
 */
export async function logReferralRejection(entry: {
  attemptedUserId?: string | null;
  attemptedCode: string;
  reason: string;
  ipHash?: string | null;
  deviceHash?: string | null;
  metadata?: Record<string, any>;
}): Promise<void> {
  const sb = getSupabaseAdmin();
  if (!sb) return;
  try {
    await sb.from('referral_rejections').insert({
      attempted_user_id: entry.attemptedUserId || null,
      attempted_code: entry.attemptedCode.slice(0, 64),
      reason: entry.reason,
      ip_hash: entry.ipHash || null,
      device_fingerprint_hash: entry.deviceHash || null,
      metadata: entry.metadata || {},
    });
  } catch (err) {
    console.warn('[referrals] rejection log skipped:', err);
  }
}

/**
 * Checks whether a user is an admin (checks role or env ADMIN_EMAIL).
 */
export function isUserAdmin(user: { role?: string; email?: string | null } | null): boolean {
  if (!user) return false;
  const adminEmail = (process.env.ADMIN_EMAIL || 'ibrahimfaruqolamilekan4@gmail.com').toLowerCase();
  return user.role === 'admin' || (Boolean(user.email) && String(user.email).toLowerCase() === adminEmail);
}
