import React, { useState, useEffect, useCallback } from 'react';
import {
  Gift,
  RefreshCw,
  Search,
  Download,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  ShieldAlert,
  Users,
  Wallet,
  Settings2,
  FileText,
  Bell,
} from 'lucide-react';
import { appApi } from '../../lib/api';
import { formatNairaFromKobo, formatBpsPercent } from '../../lib/referrals';

interface ReferralsAdminProps {
  showToast: (message: string, type?: 'success' | 'error') => void;
  askConfirm: (title: string, message: string, onConfirm: () => Promise<void> | void) => void;
}

type AdminSubTab = 'settings' | 'ambassadors' | 'commissions' | 'payouts' | 'fraud' | 'audit';

export function ReferralsAdmin({ showToast, askConfirm }: ReferralsAdminProps) {
  const [subTab, setSubTab] = useState<AdminSubTab>('settings');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  const [settings, setSettings] = useState<any>(null);
  const [summary, setSummary] = useState<any>({});
  const [ambassadors, setAmbassadors] = useState<any[]>([]);
  const [referrals, setReferrals] = useState<any[]>([]);
  const [commissions, setCommissions] = useState<any[]>([]);
  const [payouts, setPayouts] = useState<any[]>([]);
  const [fraudFlags, setFraudFlags] = useState<any[]>([]);
  const [rejections, setRejections] = useState<any[]>([]);
  const [auditLogs, setAuditLogs] = useState<any[]>([]);

  // Inline editors
  const [vanityDrafts, setVanityDrafts] = useState<Record<string, string>>({});
  const [rateDrafts, setRateDrafts] = useState<Record<string, string>>({});
  const [transferRefs, setTransferRefs] = useState<Record<string, string>>({});

  // Settings draft state
  const [draftEnabled, setDraftEnabled] = useState(false);
  const [draftRatePct, setDraftRatePct] = useState('10');
  const [draftBase, setDraftBase] = useState<'gross' | 'net'>('net');
  const [draftMode, setDraftMode] = useState<'first_payment' | 'months' | 'lifetime'>('months');
  const [draftMonths, setDraftMonths] = useState('3');
  const [draftHoldDays, setDraftHoldDays] = useState('14');
  const [draftMinPayoutNgn, setDraftMinPayoutNgn] = useState('1000');
  const [draftRewardDays, setDraftRewardDays] = useState('3');
  const [draftLateDays, setDraftLateDays] = useState('7');
  const [draftFeePayer, setDraftFeePayer] = useState<'ambassador' | 'platform'>('ambassador');
  const [draftRounding, setDraftRounding] = useState<'half_up' | 'floor'>('half_up');

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (search.trim()) params.set('search', search.trim());
      if (statusFilter !== 'all') params.set('status', statusFilter);
      const res = await appApi<any>(`/admin/referrals?${params.toString()}`);
      setSettings(res.settings);
      setSummary(res.summary || {});
      setAmbassadors(res.ambassadors || []);
      setReferrals(res.referrals || []);
      setCommissions(res.commissions || []);
      setPayouts(res.payouts || []);
      setFraudFlags(res.fraud_flags || []);
      setRejections(res.rejections || []);
      setAuditLogs(res.audit_logs || []);

      if (res.settings) {
        setDraftEnabled(Boolean(res.settings.referrals_enabled));
        setDraftRatePct(String(Number(res.settings.commission_rate_bps || 0) / 100));
        setDraftBase(res.settings.commission_base || 'net');
        setDraftMode(res.settings.commission_mode || 'months');
        setDraftMonths(String(res.settings.commission_months ?? 3));
        setDraftHoldDays(String(res.settings.hold_days ?? 14));
        setDraftMinPayoutNgn(String(Number(res.settings.min_payout_kobo || 0) / 100));
        setDraftRewardDays(String(res.settings.referred_user_reward_days ?? 3));
        setDraftLateDays(String(res.settings.late_code_window_days ?? 7));
        setDraftFeePayer(res.settings.payout_fee_payer || 'ambassador');
        setDraftRounding(res.settings.rounding_mode || 'half_up');
      }
    } catch (err: any) {
      showToast(err?.message || 'Failed to load referral admin data.', 'error');
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter, showToast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const rateBps = Math.round(Number(draftRatePct) * 100);
      const minKobo = Math.round(Number(draftMinPayoutNgn) * 100);
      const res = await appApi<any>('/admin/referrals', {
        method: 'POST',
        body: {
          action: 'update_settings',
          referrals_enabled: draftEnabled,
          commission_rate_bps: rateBps,
          commission_base: draftBase,
          commission_mode: draftMode,
          commission_months: Number(draftMonths),
          hold_days: Number(draftHoldDays),
          min_payout_kobo: minKobo,
          referred_user_reward_days: Number(draftRewardDays),
          late_code_window_days: Number(draftLateDays),
          payout_fee_payer: draftFeePayer,
          rounding_mode: draftRounding,
        },
      });
      showToast(res.message || 'Settings saved!', 'success');
      await loadData();
    } catch (err: any) {
      showToast(err?.message || 'Failed to save settings.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleAmbassadorUpdate = async (ambId: string, body: Record<string, any>) => {
    try {
      const res = await appApi<any>('/admin/referrals', {
        method: 'POST',
        body: { action: 'update_ambassador', ambassador_id: ambId, ...body },
      });
      showToast(res.message || 'Ambassador updated.', 'success');
      await loadData();
    } catch (err: any) {
      showToast(err?.message || 'Failed to update ambassador.', 'error');
    }
  };

  const handleReleaseMatured = async () => {
    try {
      const res = await appApi<any>('/admin/referrals', {
        method: 'POST',
        body: { action: 'release_matured' },
      });
      showToast(res.message || 'Matured commissions released.', 'success');
      await loadData();
    } catch (err: any) {
      showToast(err?.message || 'Failed to release matured commissions.', 'error');
    }
  };

  const handleReverseCommission = (paymentId: string) => {
    askConfirm(
      'Reverse Commission',
      'Are you sure you want to reverse the commission linked to this payment?',
      async () => {
        try {
          const res = await appApi<any>('/admin/referrals', {
            method: 'POST',
            body: { action: 'reverse_commission', payment_id: paymentId, reason: 'manual_admin_reversal' },
          });
          showToast(res.message || 'Commission reversed.', 'success');
          await loadData();
        } catch (err: any) {
          showToast(err?.message || 'Failed to reverse commission.', 'error');
        }
      }
    );
  };

  const handlePayoutAction = async (payoutId: string, payoutAction: 'approve' | 'mark_paid' | 'reject', isDonation?: boolean) => {
    const transferRef = (transferRefs[payoutId] || '').trim();
    if (payoutAction === 'mark_paid' && !isDonation && !transferRef) {
      showToast('Enter the bank transfer reference before marking paid.', 'error');
      return;
    }
    try {
      const res = await appApi<any>('/admin/referrals', {
        method: 'POST',
        body: { action: 'payout_action', payout_id: payoutId, payout_action: payoutAction, transfer_reference: transferRef },
      });
      showToast(res.message || 'Payout updated.', 'success');
      await loadData();
    } catch (err: any) {
      showToast(err?.message || 'Failed to update payout.', 'error');
    }
  };

  const handleResolveFlag = async (flagId: string, status: 'reviewed' | 'dismissed' | 'confirmed') => {
    try {
      await appApi<any>('/admin/referrals', {
        method: 'POST',
        body: { action: 'resolve_fraud_flag', flag_id: flagId, status },
      });
      showToast(`Fraud flag marked ${status}.`, 'success');
      await loadData();
    } catch (err: any) {
      showToast(err?.message || 'Failed to resolve fraud flag.', 'error');
    }
  };

  const pendingAlerts =
    Number(summary.pending_payouts || 0) +
    Number(summary.pending_ambassadors || 0) +
    Number(summary.open_fraud_flags || 0);

  return (
    <section className="space-y-6 animate-in fade-in duration-200">
      {/* Summary & Notifications */}
      <div className="bg-[#0A0F1C]/80 border border-slate-800 rounded-3xl p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-bold text-white flex items-center gap-2">
              <Gift className="text-teal-400" size={20} />
              Referral &amp; Ambassador Program
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Master flag is currently{' '}
              <span className={settings?.referrals_enabled ? 'text-emerald-400 font-bold' : 'text-amber-300 font-bold'}>
                {settings?.referrals_enabled ? 'ON (Live)' : 'OFF (Admin Preview Only)'}
              </span>
            </p>
          </div>

          <button
            type="button"
            onClick={loadData}
            className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-200 flex items-center gap-1.5 self-start cursor-pointer"
          >
            <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
            Refresh
          </button>
        </div>

        {(pendingAlerts > 0 || Number(summary.recent_paid_referrals_7d || 0) > 0) && (
          <div className="p-3.5 rounded-2xl bg-amber-500/10 border border-amber-500/30 flex flex-wrap items-center gap-3 text-xs text-amber-200">
            <Bell size={15} className="text-amber-400 shrink-0" />
            {Number(summary.pending_payouts || 0) > 0 && <span>{summary.pending_payouts} payout request(s) awaiting approval</span>}
            {Number(summary.pending_ambassadors || 0) > 0 && <span>• {summary.pending_ambassadors} ambassador application(s)</span>}
            {Number(summary.open_fraud_flags || 0) > 0 && <span>• {summary.open_fraud_flags} open fraud flag(s)</span>}
            {Number(summary.recent_paid_referrals_7d || 0) > 0 && <span>• {summary.recent_paid_referrals_7d} new paying referral(s) in last 7 days</span>}
          </div>
        )}

        <div className="grid grid-cols-2 md:grid-cols-5 gap-3 text-xs">
          <div className="p-3.5 rounded-2xl bg-[#131722] border border-slate-800">
            <p className="text-slate-400">Referrals / Paying</p>
            <p className="text-base font-bold text-white mt-1 tabular-nums">
              {summary.total_referrals || 0} / <span className="text-emerald-300">{summary.paying_referrals || 0}</span>
            </p>
          </div>
          <div className="p-3.5 rounded-2xl bg-[#131722] border border-slate-800">
            <p className="text-slate-400">Pending Hold</p>
            <p className="text-base font-bold text-amber-300 mt-1 tabular-nums">{formatNairaFromKobo(summary.commissions_pending_kobo)}</p>
          </div>
          <div className="p-3.5 rounded-2xl bg-[#131722] border border-slate-800">
            <p className="text-slate-400">Available</p>
            <p className="text-base font-bold text-teal-300 mt-1 tabular-nums">{formatNairaFromKobo(summary.commissions_available_kobo)}</p>
          </div>
          <div className="p-3.5 rounded-2xl bg-[#131722] border border-slate-800">
            <p className="text-slate-400">Paid Out</p>
            <p className="text-base font-bold text-emerald-400 mt-1 tabular-nums">{formatNairaFromKobo(summary.commissions_paid_kobo)}</p>
          </div>
          <div className="p-3.5 rounded-2xl bg-[#131722] border border-slate-800">
            <p className="text-slate-400">Reversed</p>
            <p className="text-base font-bold text-red-400 mt-1 tabular-nums">{formatNairaFromKobo(summary.commissions_reversed_kobo)}</p>
          </div>
        </div>
      </div>

      {/* Sub-tabs */}
      <div className="flex flex-wrap gap-1.5 bg-[#131722] p-1.5 rounded-2xl border border-slate-800">
        {([
          ['settings', 'Rules & Flag', Settings2],
          ['ambassadors', `Ambassadors (${ambassadors.length})`, Users],
          ['commissions', `Commissions (${commissions.length})`, Wallet],
          ['payouts', `Payouts (${payouts.length})`, Download],
          ['fraud', `Fraud & Rejects (${fraudFlags.length})`, ShieldAlert],
          ['audit', `Audit Log (${auditLogs.length})`, FileText],
        ] as Array<[AdminSubTab, string, any]>).map(([id, label, Icon]) => (
          <button
            key={id}
            type="button"
            onClick={() => setSubTab(id)}
            className={`px-3.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 cursor-pointer ${
              subTab === id ? 'bg-teal-500 text-slate-950' : 'text-slate-400 hover:text-white'
            }`}
          >
            <Icon size={13} />
            {label}
          </button>
        ))}
      </div>

      {/* Search / Filter bar for list tabs */}
      {subTab !== 'settings' && subTab !== 'audit' && (
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search email, code, org, or reference..."
              className="w-full pl-9 pr-3.5 py-2 rounded-xl bg-[#0A0F1C] border border-slate-800 text-xs text-white"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3.5 py-2 rounded-xl bg-[#0A0F1C] border border-slate-800 text-xs text-white"
          >
            <option value="all">All Statuses</option>
            <option value="pending">Pending</option>
            <option value="approved">Approved</option>
            <option value="requested">Requested</option>
            <option value="available">Available</option>
            <option value="paid">Paid</option>
            <option value="reversed">Reversed</option>
            <option value="suspended">Suspended</option>
            <option value="rejected">Rejected</option>
          </select>
        </div>
      )}

      {/* SETTINGS */}
      {subTab === 'settings' && (
        <form onSubmit={handleSaveSettings} className="bg-[#0A0F1C]/80 border border-slate-800 rounded-3xl p-6 space-y-5">
          <div className="flex items-center justify-between p-4 rounded-2xl bg-[#131722] border border-slate-800">
            <div>
              <p className="text-sm font-bold text-white">Enable Referral Program (`referrals_enabled`)</p>
              <p className="text-xs text-slate-400">Keep OFF while testing in Flutterwave test mode. Rule changes apply only to new payments.</p>
            </div>
            <label className="relative inline-flex items-center cursor-pointer">
              <input
                type="checkbox"
                checked={draftEnabled}
                onChange={(e) => setDraftEnabled(e.target.checked)}
                className="sr-only peer"
              />
              <div className="w-11 h-6 bg-slate-700 peer-focus:outline-none rounded-full peer peer-checked:bg-teal-500 after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:after:translate-x-full" />
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
            <div>
              <label className="block text-slate-400 mb-1">Commission Rate (%)</label>
              <input type="number" step="0.01" min="0" max="50" value={draftRatePct} onChange={(e) => setDraftRatePct(e.target.value)} className="w-full px-3 py-2 rounded-xl bg-[#050811] border border-slate-700 text-white" />
            </div>
            <div>
              <label className="block text-slate-400 mb-1">Commission Base</label>
              <select value={draftBase} onChange={(e) => setDraftBase(e.target.value as 'gross' | 'net')} className="w-full px-3 py-2 rounded-xl bg-[#050811] border border-slate-700 text-white">
                <option value="net">Net after Flutterwave fees</option>
                <option value="gross">Gross plan price</option>
              </select>
            </div>
            <div>
              <label className="block text-slate-400 mb-1">Commission Mode</label>
              <select value={draftMode} onChange={(e) => setDraftMode(e.target.value as any)} className="w-full px-3 py-2 rounded-xl bg-[#050811] border border-slate-700 text-white">
                <option value="first_payment">First payment only</option>
                <option value="months">Every payment for N months</option>
                <option value="lifetime">Lifetime</option>
              </select>
            </div>
            <div>
              <label className="block text-slate-400 mb-1">Months (if mode = months)</label>
              <input type="number" min="1" max="120" value={draftMonths} onChange={(e) => setDraftMonths(e.target.value)} className="w-full px-3 py-2 rounded-xl bg-[#050811] border border-slate-700 text-white" />
            </div>
            <div>
              <label className="block text-slate-400 mb-1">Hold Period (days)</label>
              <input type="number" min="0" max="180" value={draftHoldDays} onChange={(e) => setDraftHoldDays(e.target.value)} className="w-full px-3 py-2 rounded-xl bg-[#050811] border border-slate-700 text-white" />
            </div>
            <div>
              <label className="block text-slate-400 mb-1">Minimum Payout (₦)</label>
              <input type="number" min="0" step="50" value={draftMinPayoutNgn} onChange={(e) => setDraftMinPayoutNgn(e.target.value)} className="w-full px-3 py-2 rounded-xl bg-[#050811] border border-slate-700 text-white" />
            </div>
            <div>
              <label className="block text-slate-400 mb-1">Referred User Bonus Days</label>
              <input type="number" min="0" max="90" value={draftRewardDays} onChange={(e) => setDraftRewardDays(e.target.value)} className="w-full px-3 py-2 rounded-xl bg-[#050811] border border-slate-700 text-white" />
            </div>
            <div>
              <label className="block text-slate-400 mb-1">Late Code Window (days)</label>
              <input type="number" min="0" max="90" value={draftLateDays} onChange={(e) => setDraftLateDays(e.target.value)} className="w-full px-3 py-2 rounded-xl bg-[#050811] border border-slate-700 text-white" />
            </div>
            <div>
              <label className="block text-slate-400 mb-1">Payout Fee Payer</label>
              <select value={draftFeePayer} onChange={(e) => setDraftFeePayer(e.target.value as any)} className="w-full px-3 py-2 rounded-xl bg-[#050811] border border-slate-700 text-white">
                <option value="ambassador">Ambassador (deducted)</option>
                <option value="platform">Platform absorbs</option>
              </select>
            </div>
            <div>
              <label className="block text-slate-400 mb-1">Rounding Mode</label>
              <select value={draftRounding} onChange={(e) => setDraftRounding(e.target.value as any)} className="w-full px-3 py-2 rounded-xl bg-[#050811] border border-slate-700 text-white">
                <option value="half_up">Half Up (₦48.93 on ₦500 net)</option>
                <option value="floor">Floor (₦48.92 on ₦500 net)</option>
              </select>
            </div>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="px-5 py-2.5 rounded-xl bg-teal-500 hover:bg-teal-400 disabled:opacity-50 text-slate-950 text-xs font-bold cursor-pointer"
          >
            {saving ? 'Saving...' : 'Save Commission Rules'}
          </button>
        </form>
      )}

      {/* AMBASSADORS */}
      {subTab === 'ambassadors' && (
        <div className="bg-[#0A0F1C]/80 border border-slate-800 rounded-3xl p-6 space-y-4">
          {ambassadors.length === 0 ? (
            <p className="text-xs text-slate-400 text-center py-8">No ambassador profiles yet.</p>
          ) : (
            <div className="space-y-3">
              {ambassadors.map((a) => (
                <div key={a.id} className="p-4 rounded-2xl bg-[#131722] border border-slate-800 flex flex-col lg:flex-row lg:items-center justify-between gap-4 text-xs">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-bold text-white">{a.profiles?.full_name || 'Member'}</span>
                      <span className="text-slate-400">{a.profiles?.email}</span>
                      <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold uppercase ${a.status === 'approved' ? 'bg-emerald-500/15 text-emerald-300' : a.status === 'suspended' ? 'bg-red-500/15 text-red-300' : 'bg-amber-500/15 text-amber-300'}`}>
                        {a.status}
                      </span>
                    </div>
                    <p className="text-slate-400">
                      Org: <span className="text-slate-200">{a.organization_name || '—'}</span> • Branch: <span className="font-mono text-teal-300">{a.branch_code || '—'}</span> • Donation: {a.donation_opt_in ? a.donation_target || 'Yes' : 'No'}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      placeholder="Vanity (MSSN-LOKOJA)"
                      value={vanityDrafts[a.id] ?? a.vanity_code ?? ''}
                      onChange={(e) => setVanityDrafts((p) => ({ ...p, [a.id]: e.target.value.toUpperCase() }))}
                      className="w-36 px-2.5 py-1.5 rounded-lg bg-[#050811] border border-slate-700 text-white font-mono text-[11px]"
                    />
                    <input
                      placeholder="Rate % override"
                      type="number"
                      step="0.5"
                      value={rateDrafts[a.id] ?? (a.commission_rate_bps_override != null ? String(a.commission_rate_bps_override / 100) : '')}
                      onChange={(e) => setRateDrafts((p) => ({ ...p, [a.id]: e.target.value }))}
                      className="w-28 px-2.5 py-1.5 rounded-lg bg-[#050811] border border-slate-700 text-white text-[11px]"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        const rawRate = rateDrafts[a.id];
                        handleAmbassadorUpdate(a.id, {
                          vanity_code: vanityDrafts[a.id] ?? a.vanity_code ?? '',
                          commission_rate_bps_override: rawRate === undefined ? a.commission_rate_bps_override : rawRate === '' ? null : Math.round(Number(rawRate) * 100),
                        });
                      }}
                      className="px-2.5 py-1.5 rounded-lg bg-slate-700 hover:bg-slate-600 text-white font-semibold cursor-pointer"
                    >
                      Save
                    </button>
                    {a.status !== 'approved' && (
                      <button
                        type="button"
                        onClick={() => handleAmbassadorUpdate(a.id, { status: 'approved' })}
                        className="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-semibold cursor-pointer"
                      >
                        Approve
                      </button>
                    )}
                    {a.status !== 'suspended' && (
                      <button
                        type="button"
                        onClick={() => handleAmbassadorUpdate(a.id, { status: 'suspended', reason: 'Suspended via admin' })}
                        className="px-2.5 py-1.5 rounded-lg bg-red-600/80 hover:bg-red-500 text-white font-semibold cursor-pointer"
                      >
                        Suspend
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* COMMISSIONS & REFERRALS */}
      {subTab === 'commissions' && (
        <div className="bg-[#0A0F1C]/80 border border-slate-800 rounded-3xl p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="text-sm font-bold text-white">Commissions ({commissions.length})</h3>
            <button
              type="button"
              onClick={handleReleaseMatured}
              className="px-3.5 py-2 rounded-xl bg-teal-500/20 border border-teal-500/40 text-teal-200 text-xs font-semibold hover:bg-teal-500/30 cursor-pointer"
            >
              Release Matured Hold → Available
            </button>
          </div>
          {commissions.length === 0 ? (
            <p className="text-xs text-slate-400 text-center py-6">No commissions match this filter.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-800 text-slate-400">
                    <th className="py-2 pr-3">Referrer</th>
                    <th className="py-2 pr-3">Referred</th>
                    <th className="py-2 pr-3">Base</th>
                    <th className="py-2 pr-3">Rate</th>
                    <th className="py-2 pr-3">Earned</th>
                    <th className="py-2 pr-3">Status</th>
                    <th className="py-2 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60">
                  {commissions.map((c) => (
                    <tr key={c.id} className="text-slate-200">
                      <td className="py-2.5 pr-3">{c.referrer?.email || c.referrer_user_id}</td>
                      <td className="py-2.5 pr-3 text-slate-400">{c.referred?.email || c.referred_user_id}</td>
                      <td className="py-2.5 pr-3 tabular-nums">{formatNairaFromKobo(c.base_amount_kobo)} ({c.base_type})</td>
                      <td className="py-2.5 pr-3 tabular-nums">{formatBpsPercent(c.rate_bps)}</td>
                      <td className="py-2.5 pr-3 tabular-nums font-bold text-teal-300">{formatNairaFromKobo(c.commission_amount_kobo)}</td>
                      <td className="py-2.5 pr-3 capitalize">{c.status}</td>
                      <td className="py-2.5 text-right">
                        {c.status !== 'reversed' && c.payment_id && (
                          <button
                            type="button"
                            onClick={() => handleReverseCommission(c.payment_id)}
                            className="text-red-400 hover:underline font-semibold cursor-pointer"
                          >
                            Reverse
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <div className="pt-4 border-t border-slate-800">
            <h3 className="text-sm font-bold text-white mb-3">All Attributed Referrals ({referrals.length})</h3>
            {referrals.length === 0 ? (
              <p className="text-xs text-slate-400">No referrals recorded yet.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-800 text-slate-400">
                      <th className="py-2 pr-3">Code</th>
                      <th className="py-2 pr-3">Referrer</th>
                      <th className="py-2 pr-3">Referred</th>
                      <th className="py-2 pr-3">Source</th>
                      <th className="py-2">First Paid</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/60">
                    {referrals.map((r) => (
                      <tr key={r.id} className="text-slate-200">
                        <td className="py-2 pr-3 font-mono text-teal-300">{r.code_used}</td>
                        <td className="py-2 pr-3">{r.referrer?.email || '—'}</td>
                        <td className="py-2 pr-3 text-slate-400">{r.referred?.email || '—'}</td>
                        <td className="py-2 pr-3">{r.attribution_source}</td>
                        <td className="py-2">{r.first_paid_at ? new Date(r.first_paid_at).toLocaleDateString() : 'Free'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* PAYOUTS */}
      {subTab === 'payouts' && (
        <div className="bg-[#0A0F1C]/80 border border-slate-800 rounded-3xl p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="text-sm font-bold text-white">Payout Queue</h3>
            <div className="flex gap-2">
              <a
                href="/api/admin/referrals/export-payouts-csv?status=approved"
                className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold flex items-center gap-1.5"
              >
                <Download size={13} />
                Export Approved CSV
              </a>
              <a
                href="/api/admin/referrals/export-payouts-csv?status=all"
                className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold flex items-center gap-1.5"
              >
                <Download size={13} />
                All CSV
              </a>
            </div>
          </div>

          {payouts.length === 0 ? (
            <p className="text-xs text-slate-400 text-center py-8">No payout requests yet.</p>
          ) : (
            <div className="space-y-3">
              {payouts.map((p) => (
                <div key={p.id} className="p-4 rounded-2xl bg-[#131722] border border-slate-800 flex flex-col lg:flex-row lg:items-center justify-between gap-4 text-xs">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-bold text-white">{p.profiles?.full_name || 'Ambassador'}</span>
                      <span className="text-slate-400">{p.profiles?.email}</span>
                      <span className="uppercase text-[10px] font-bold px-2 py-0.5 rounded bg-slate-800 text-teal-300">{p.status}</span>
                    </div>
                    <p className="text-slate-300 tabular-nums">
                      Gross {formatNairaFromKobo(p.amount_kobo)} − Fee {formatNairaFromKobo(p.transfer_fee_kobo)} = <strong className="text-emerald-300">Net {formatNairaFromKobo(p.net_payout_kobo)}</strong>
                    </p>
                    <p className="text-slate-400">
                      {p.is_donation ? `Donation → ${p.donation_target || 'Branch/Charity'}` : `${p.bank_name || ''} • ${p.account_number || ''} • ${p.account_name || ''}`}
                      {p.transfer_reference ? ` • Ref: ${p.transfer_reference}` : ''}
                    </p>
                  </div>

                  {['requested', 'approved'].includes(p.status) && (
                    <div className="flex flex-wrap items-center gap-2">
                      {!p.is_donation && (
                        <input
                          placeholder="Transfer ref"
                          value={transferRefs[p.id] || ''}
                          onChange={(e) => setTransferRefs((prev) => ({ ...prev, [p.id]: e.target.value }))}
                          className="w-36 px-2.5 py-1.5 rounded-lg bg-[#050811] border border-slate-700 text-white text-[11px]"
                        />
                      )}
                      {p.status === 'requested' && (
                        <button type="button" onClick={() => handlePayoutAction(p.id, 'approve', p.is_donation)} className="px-2.5 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-white font-semibold cursor-pointer">
                          Approve
                        </button>
                      )}
                      <button type="button" onClick={() => handlePayoutAction(p.id, 'mark_paid', p.is_donation)} className="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-semibold cursor-pointer">
                        Mark Paid
                      </button>
                      <button type="button" onClick={() => handlePayoutAction(p.id, 'reject', p.is_donation)} className="px-2.5 py-1.5 rounded-lg bg-red-600/80 hover:bg-red-500 text-white font-semibold cursor-pointer">
                        Reject
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* FRAUD & REJECTIONS */}
      {subTab === 'fraud' && (
        <div className="space-y-5">
          <div className="bg-[#0A0F1C]/80 border border-slate-800 rounded-3xl p-6 space-y-3">
            <h3 className="text-sm font-bold text-white">Non-Blocking Fraud Flags ({fraudFlags.length})</h3>
            {fraudFlags.length === 0 ? (
              <p className="text-xs text-slate-400">No fraud flags recorded.</p>
            ) : (
              <div className="space-y-2">
                {fraudFlags.map((f) => (
                  <div key={f.id} className="p-3.5 rounded-2xl bg-[#131722] border border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                    <div>
                      <p className="font-bold text-amber-300 flex items-center gap-1.5">
                        <AlertTriangle size={13} />
                        {f.flag_type} ({f.severity}) — <span className="uppercase text-slate-300">{f.status}</span>
                      </p>
                      <p className="text-slate-400 mt-0.5">
                        Referrer: {f.referrer?.email || '—'} • Referred: {f.referred?.email || '—'}
                      </p>
                    </div>
                    {f.status === 'open' && (
                      <div className="flex gap-2">
                        <button type="button" onClick={() => handleResolveFlag(f.id, 'dismissed')} className="px-2.5 py-1 rounded-lg bg-slate-700 text-slate-200 font-semibold cursor-pointer">
                          Dismiss
                        </button>
                        <button type="button" onClick={() => handleResolveFlag(f.id, 'confirmed')} className="px-2.5 py-1 rounded-lg bg-red-600/80 text-white font-semibold cursor-pointer">
                          Confirm Fraud
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="bg-[#0A0F1C]/80 border border-slate-800 rounded-3xl p-6 space-y-3">
            <h3 className="text-sm font-bold text-white">Rejected Code Attempts ({rejections.length})</h3>
            {rejections.length === 0 ? (
              <p className="text-xs text-slate-400">No rejected attempts logged yet.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-800 text-slate-400">
                      <th className="py-2 pr-3">Time</th>
                      <th className="py-2 pr-3">Code</th>
                      <th className="py-2">Reason</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/60">
                    {rejections.slice(0, 50).map((rej) => (
                      <tr key={rej.id} className="text-slate-300">
                        <td className="py-2 pr-3 text-slate-400">{new Date(rej.created_at).toLocaleString()}</td>
                        <td className="py-2 pr-3 font-mono">{rej.attempted_code || '—'}</td>
                        <td className="py-2 text-red-300">{rej.reason}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* AUDIT LOG */}
      {subTab === 'audit' && (
        <div className="bg-[#0A0F1C]/80 border border-slate-800 rounded-3xl p-6 space-y-3">
          <h3 className="text-sm font-bold text-white">Referral Audit Log ({auditLogs.length})</h3>
          {auditLogs.length === 0 ? (
            <p className="text-xs text-slate-400">No audit entries yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-800 text-slate-400">
                    <th className="py-2 pr-3">Time</th>
                    <th className="py-2 pr-3">Action</th>
                    <th className="py-2 pr-3">Actor Role</th>
                    <th className="py-2">Entity</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60">
                  {auditLogs.map((log) => (
                    <tr key={log.id} className="text-slate-300">
                      <td className="py-2 pr-3 text-slate-400">{new Date(log.created_at).toLocaleString()}</td>
                      <td className="py-2 pr-3 font-semibold text-teal-300">{log.action}</td>
                      <td className="py-2 pr-3">{log.actor_role}</td>
                      <td className="py-2 font-mono text-slate-400">{log.entity_type} {log.entity_id ? `(${String(log.entity_id).slice(0, 8)})` : ''}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
