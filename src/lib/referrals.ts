/**
 * Client-side Referral & Ambassador API Helpers
 *
 * - Captures `?ref=CODE` from URL and persists across navigation and Google OAuth redirects.
 * - Formats integer kobo cleanly as Naira (e.g., 4893 -> "₦48.93").
 * - Never trusts client calculations for money; all authoritative balances come from the server.
 */
import { appApi } from './api';

const PENDING_REF_KEY = 'nooraya_pending_ref_code_v1';
const PENDING_REF_SOURCE_KEY = 'nooraya_pending_ref_source_v1';
const DEVICE_ID_KEY = 'nooraya_device_signal_v1';

export type PendingReferralSource = 'link' | 'typed' | 'google_oauth';

export interface PublicReferralConfig {
  referrals_enabled: boolean;
  commission_rate_bps: number;
  effective_rate_bps?: number;
  commission_base: 'gross' | 'net';
  commission_mode: 'first_payment' | 'months' | 'lifetime';
  commission_months: number;
  hold_days: number;
  min_payout_kobo: number;
  referred_user_reward_days: number;
  late_code_window_days: number;
  payout_fee_payer: 'ambassador' | 'platform';
  rounding_mode: 'half_up' | 'floor';
}

export interface AmbassadorProfile {
  id: string;
  user_id: string;
  organization_name?: string | null;
  branch_code?: string | null;
  status: 'pending' | 'approved' | 'suspended';
  commission_rate_bps_override?: number | null;
  vanity_code?: string | null;
  donation_opt_in: boolean;
  donation_target?: string | null;
  payout_bank_code?: string | null;
  payout_bank_name?: string | null;
  payout_account_number?: string | null;
  payout_account_name?: string | null;
  terms_version?: string | null;
  terms_accepted_at?: string | null;
  suspended_reason?: string | null;
  created_at: string;
}

export interface ReferralSummaryResponse {
  ok: boolean;
  config: PublicReferralConfig;
  code: string | null;
  standard_code: string | null;
  vanity_code: string | null;
  referred_by: {
    code_used: string;
    attribution_source: string;
    created_at: string;
    first_paid_at: string | null;
    reward_days_granted: number;
  } | null;
  can_add_late_code: boolean;
  late_code_days_left: number;
  ambassador: AmbassadorProfile | null;
  stats: {
    total_signups: number;
    paying_users: number;
    pending_kobo: number;
    available_kobo: number;
    processing_payout_kobo: number;
    paid_kobo: number;
    reversed_kobo: number;
    can_request_payout: boolean;
  };
  referrals: Array<{
    id: string;
    display_label: string;
    signed_up_at: string;
    has_paid: boolean;
    first_paid_at: string | null;
    code_used: string;
    total_commission_kobo: number;
  }>;
  commissions: Array<{
    id: string;
    plan_code: string;
    gross_amount_kobo: number;
    processor_fee_kobo: number;
    net_amount_kobo: number;
    base_type: 'gross' | 'net';
    base_amount_kobo: number;
    rate_bps: number;
    commission_amount_kobo: number;
    payment_sequence: number;
    status: 'pending' | 'available' | 'paid' | 'reversed';
    available_at: string;
    paid_at: string | null;
    reversed_at: string | null;
    payout_id: string | null;
    created_at: string;
  }>;
  payouts: Array<{
    id: string;
    amount_kobo: number;
    transfer_fee_kobo: number;
    net_payout_kobo: number;
    status: 'requested' | 'approved' | 'paid' | 'rejected' | 'cancelled';
    is_donation: boolean;
    donation_target?: string | null;
    bank_name?: string | null;
    account_number?: string | null;
    transfer_reference?: string | null;
    requested_at: string;
    paid_at?: string | null;
  }>;
}

export interface BranchLeaderboardRow {
  organization_name: string;
  branch_code: string;
  signup_count: number;
  paying_count: number;
  total_earned_kobo: number;
}

export function formatNairaFromKobo(kobo: number | null | undefined): string {
  const naira = Number(kobo || 0) / 100;
  try {
    return new Intl.NumberFormat('en-NG', {
      style: 'currency',
      currency: 'NGN',
      minimumFractionDigits: Number.isInteger(naira) ? 0 : 2,
      maximumFractionDigits: 2,
    }).format(naira);
  } catch {
    return `₦${naira.toFixed(2)}`;
  }
}

export function formatBpsPercent(bps: number | null | undefined): string {
  const pct = Number(bps || 0) / 100;
  return `${Number.isInteger(pct) ? pct : pct.toFixed(2)}%`;
}

export function describeReferralRulesPlain(config: PublicReferralConfig): string {
  const rate = formatBpsPercent(config.effective_rate_bps ?? config.commission_rate_bps);
  const base = config.commission_base === 'gross' ? 'gross plan price' : 'net received after Flutterwave fees';
  const duration =
    config.commission_mode === 'first_payment'
      ? 'their first verified payment only'
      : config.commission_mode === 'lifetime'
      ? 'every verified payment they make'
      : `every verified payment for their first ${config.commission_months} month(s)`;
  const minPayout = formatNairaFromKobo(config.min_payout_kobo);
  const feeText =
    config.payout_fee_payer === 'platform'
      ? 'Nooraya absorbs bank transfer fees.'
      : 'Standard Nigerian bank transfer fees (₦10–₦50) are deducted on payout.';
  const reward =
    config.referred_user_reward_days > 0
      ? ` New friends also get +${config.referred_user_reward_days} extra Premium day(s) on their first paid month.`
      : '';
  return `Earn ${rate} of the ${base} on ${duration}. Commissions stay pending for ${config.hold_days} days to cover refunds, then become available to request payout once you reach ${minPayout}. ${feeText}${reward}`;
}

export function buildReferralLink(code: string): string {
  const origin =
    typeof window !== 'undefined' && window.location?.origin
      ? window.location.origin
      : 'https://nooraya.app';
  return `${origin}/?ref=${encodeURIComponent(code)}`;
}

export function buildWhatsAppShareUrl(code: string, rewardDays = 3): string {
  const link = buildReferralLink(code);
  const bonus = rewardDays > 0 ? ` and get +${rewardDays} extra Premium days on your first month` : '';
  const text = `Listen to the Holy Quran peacefully with ambient soundscapes, offline prayer times, and Qibla compass on Nooraya! Join with my link${bonus}: ${link}`;
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}

export function getOrCreateDeviceSignal(): string {
  if (typeof window === 'undefined') return '';
  try {
    let existing = localStorage.getItem(DEVICE_ID_KEY);
    if (!existing) {
      existing = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
      localStorage.setItem(DEVICE_ID_KEY, existing);
    }
    return existing;
  } catch {
    return '';
  }
}

export function savePendingReferralCode(
  code: string,
  source: PendingReferralSource = 'typed'
): string | null {
  if (typeof window === 'undefined') return null;
  const normalized = String(code || '').trim().toUpperCase().replace(/\s+/g, '');
  if (!normalized) {
    clearPendingReferralCode();
    return null;
  }
  try {
    localStorage.setItem(PENDING_REF_KEY, normalized);
    sessionStorage.setItem(PENDING_REF_KEY, normalized);
    localStorage.setItem(PENDING_REF_SOURCE_KEY, source);
    sessionStorage.setItem(PENDING_REF_SOURCE_KEY, source);
  } catch {}
  return normalized;
}

/**
 * Captures `?ref=CODE` from the URL and stores it so it survives page navigation
 * and Google OAuth redirects.
 */
export function captureReferralCodeFromUrl(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    const params = new URLSearchParams(window.location.search);
    const raw = params.get('ref');
    if (raw && raw.trim()) {
      return savePendingReferralCode(raw, 'link');
    }
  } catch {}
  return getPendingReferralCode();
}

export function getPendingReferralCode(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    return sessionStorage.getItem(PENDING_REF_KEY) || localStorage.getItem(PENDING_REF_KEY) || null;
  } catch {
    return null;
  }
}

export function getPendingReferralSource(): PendingReferralSource {
  if (typeof window === 'undefined') return 'google_oauth';
  try {
    const val = sessionStorage.getItem(PENDING_REF_SOURCE_KEY) || localStorage.getItem(PENDING_REF_SOURCE_KEY);
    if (val === 'link' || val === 'typed' || val === 'google_oauth') return val;
  } catch {}
  return 'google_oauth';
}

export function clearPendingReferralCode(): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.removeItem(PENDING_REF_KEY);
    sessionStorage.removeItem(PENDING_REF_KEY);
    localStorage.removeItem(PENDING_REF_SOURCE_KEY);
    sessionStorage.removeItem(PENDING_REF_SOURCE_KEY);
  } catch {}
}

export function isTerminalReferralAttributionError(message: string | undefined | null): boolean {
  const msg = String(message || '').toLowerCase();
  if (!msg || msg.includes('not ready') || msg.includes('try again')) return false;
  return (
    msg.includes('already') ||
    msg.includes('yourself') ||
    msg.includes('does not exist') ||
    msg.includes('no longer active') ||
    msg.includes('suspended') ||
    msg.includes('same device') ||
    msg.includes('invalid') ||
    msg.includes('within ') ||
    msg.includes('before your first')
  );
}

export async function fetchPublicReferralConfig(): Promise<{
  config: PublicReferralConfig;
  is_admin_preview: boolean;
} | null> {
  try {
    const res = await appApi<{ ok: boolean; config: PublicReferralConfig; is_admin_preview: boolean }>(
      '/referrals/config'
    );
    if (res?.ok && res.config) return res;
  } catch {}
  return null;
}

export async function validateReferralCode(code: string) {
  return appApi<{
    ok: boolean;
    valid: boolean;
    code?: string;
    reason?: string;
    referrer_label?: string;
    reward_days?: number;
    message: string;
  }>('/referrals/validate', {
    method: 'POST',
    body: { code, deviceId: getOrCreateDeviceSignal() },
  });
}

export async function attributeReferralCode(
  code: string,
  source: 'link' | 'typed' | 'google_oauth' | 'late_add'
) {
  return appApi<{ ok: boolean; message: string; reward_days?: number }>('/referrals/attribute', {
    method: 'POST',
    body: { code, source, deviceId: getOrCreateDeviceSignal() },
  });
}

export async function fetchMyReferralSummary() {
  return appApi<ReferralSummaryResponse>('/referrals/me');
}

export async function fetchBranchLeaderboard() {
  return appApi<{ ok: boolean; branches: BranchLeaderboardRow[] }>('/referrals/branches');
}
