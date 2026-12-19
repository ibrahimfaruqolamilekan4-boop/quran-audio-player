import React, { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import QRCode from 'qrcode';
import {
  Gift,
  Copy,
  Check,
  Share2,
  QrCode,
  Users,
  Wallet,
  Clock,
  CheckCircle2,
  AlertCircle,
  Building2,
  Trophy,
  HeartHandshake,
  FileText,
  ArrowLeft,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';
import { appApi } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import {
  fetchMyReferralSummary,
  fetchBranchLeaderboard,
  buildReferralLink,
  buildWhatsAppShareUrl,
  formatNairaFromKobo,
  formatBpsPercent,
  describeReferralRulesPlain,
  type ReferralSummaryResponse,
  type BranchLeaderboardRow,
} from '../lib/referrals';

type DashTab = 'overview' | 'referrals' | 'earnings' | 'payouts' | 'branches' | 'ambassador';

export function AmbassadorView() {
  const { user, role } = useAuth();
  const [data, setData] = useState<ReferralSummaryResponse | null>(null);
  const [branches, setBranches] = useState<BranchLeaderboardRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState<{ type: 'ok' | 'err'; msg: string } | null>(null);
  const [activeTab, setActiveTab] = useState<DashTab>('overview');

  const [copied, setCopied] = useState<'code' | 'link' | null>(null);
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [showQr, setShowQr] = useState(false);

  // Ambassador application form
  const [orgName, setOrgName] = useState('');
  const [branchCode, setBranchCode] = useState('');
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [donationOptIn, setDonationOptIn] = useState(false);
  const [donationTarget, setDonationTarget] = useState('');
  const [savingApply, setSavingApply] = useState(false);

  // Bank payout details
  const [bankName, setBankName] = useState('');
  const [bankCode, setBankCode] = useState('');
  const [accountNumber, setAccountNumber] = useState('');
  const [accountName, setAccountName] = useState('');
  const [savingBank, setSavingBank] = useState(false);
  const [requestingPayout, setRequestingPayout] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [summaryRes, branchRes] = await Promise.all([
        fetchMyReferralSummary(),
        fetchBranchLeaderboard().catch(() => ({ ok: true, branches: [] })),
      ]);
      setData(summaryRes);
      setBranches(branchRes.branches || []);
      if (summaryRes.ambassador) {
        setOrgName(summaryRes.ambassador.organization_name || '');
        setBranchCode(summaryRes.ambassador.branch_code || '');
        setDonationOptIn(Boolean(summaryRes.ambassador.donation_opt_in));
        setDonationTarget(summaryRes.ambassador.donation_target || '');
        setBankName(summaryRes.ambassador.payout_bank_name || '');
        setBankCode(summaryRes.ambassador.payout_bank_code || '');
        setAccountNumber(summaryRes.ambassador.payout_account_number || '');
        setAccountName(summaryRes.ambassador.payout_account_name || '');
        setTermsAccepted(Boolean(summaryRes.ambassador.terms_accepted_at));
      }
    } catch (err: any) {
      setError(err?.message || 'Unable to load referral dashboard.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const shareCode = data?.code || '';
  const shareLink = shareCode ? buildReferralLink(shareCode) : '';

  useEffect(() => {
    if (!showQr || !shareLink) return;
    let active = true;
    QRCode.toDataURL(shareLink, { width: 240, margin: 2, color: { dark: '#064e3b', light: '#ffffff' } })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [showQr, shareLink]);

  const handleCopy = async (text: string, type: 'code' | 'link') => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(type);
      setTimeout(() => setCopied(null), 1800);
    } catch {
      setNotice({ type: 'err', msg: 'Copy failed. Please select and copy manually.' });
    }
  };

  const handleApplyAmbassador = async (e: React.FormEvent) => {
    e.preventDefault();
    setNotice(null);
    if (!termsAccepted) {
      setNotice({ type: 'err', msg: 'Please accept the Ambassador Terms before submitting.' });
      return;
    }
    setSavingApply(true);
    try {
      const res = await appApi<{ ok: boolean; message: string }>('/referrals/apply-ambassador', {
        method: 'POST',
        body: {
          organization_name: orgName.trim(),
          branch_code: branchCode.trim(),
          terms_accepted: termsAccepted,
          terms_version: '2026-12-draft-v1',
          donation_opt_in: donationOptIn,
          donation_target: donationTarget.trim(),
        },
      });
      setNotice({ type: 'ok', msg: res.message || 'Ambassador profile saved.' });
      await loadData();
    } catch (err: any) {
      setNotice({ type: 'err', msg: err?.message || 'Failed to save application.' });
    } finally {
      setSavingApply(false);
    }
  };

  const handleSaveBank = async (e: React.FormEvent) => {
    e.preventDefault();
    setNotice(null);
    setSavingBank(true);
    try {
      const res = await appApi<{ ok: boolean; message: string }>('/referrals/update-bank', {
        method: 'POST',
        body: {
          bank_name: bankName.trim(),
          bank_code: bankCode.trim(),
          account_number: accountNumber.trim(),
          account_name: accountName.trim(),
          donation_opt_in: donationOptIn,
          donation_target: donationTarget.trim(),
        },
      });
      setNotice({ type: 'ok', msg: res.message || 'Payout preferences saved.' });
      await loadData();
    } catch (err: any) {
      setNotice({ type: 'err', msg: err?.message || 'Could not save payout details.' });
    } finally {
      setSavingBank(false);
    }
  };

  const handleRequestPayout = async () => {
    setNotice(null);
    setRequestingPayout(true);
    try {
      const res = await appApi<{ ok: boolean; message: string }>('/referrals/payout-request', {
        method: 'POST',
        body: {
          is_donation: donationOptIn,
          donation_target: donationOptIn ? donationTarget.trim() || orgName.trim() || 'Branch / Charity' : null,
        },
      });
      setNotice({ type: 'ok', msg: res.message || 'Payout request submitted.' });
      await loadData();
    } catch (err: any) {
      setNotice({ type: 'err', msg: err?.message || 'Unable to request payout right now.' });
    } finally {
      setRequestingPayout(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-24 text-teal-400 gap-3">
        <RefreshCw className="animate-spin" size={20} />
        <span className="text-sm">Loading referral dashboard...</span>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="max-w-xl mx-auto py-16 text-center space-y-4">
        <div className="w-14 h-14 mx-auto rounded-2xl bg-red-500/10 border border-red-500/20 text-red-400 flex items-center justify-center">
          <AlertCircle size={26} />
        </div>
        <h2 className="text-lg font-bold text-white">Referral Dashboard Unavailable</h2>
        <p className="text-xs text-slate-400">{error || 'Please try again in a moment.'}</p>
        <button
          onClick={loadData}
          className="px-4 py-2 rounded-xl bg-teal-500 text-slate-950 text-xs font-bold cursor-pointer"
        >
          Retry
        </button>
      </div>
    );
  }

  const programOff = !data.config.referrals_enabled && role !== 'admin';
  const effectiveRate = data.config.effective_rate_bps ?? data.config.commission_rate_bps;

  return (
    <div className="max-w-5xl mx-auto space-y-6 pb-16">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-[#0B0F17]/90 border border-slate-800/80 rounded-3xl p-6 shadow-xl">
        <div className="flex items-start gap-4">
          <div className="w-12 h-12 rounded-2xl bg-teal-500/15 border border-teal-500/30 flex items-center justify-center text-teal-400 shrink-0">
            <Gift size={24} />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl sm:text-2xl font-bold text-white">Referral & Ambassador Hub</h1>
              {data.ambassador?.status === 'approved' && (
                <span className="text-[10px] font-bold uppercase tracking-wider text-amber-300 bg-amber-500/15 border border-amber-500/30 px-2.5 py-0.5 rounded-lg">
                  Approved Ambassador
                </span>
              )}
              {data.ambassador?.status === 'pending' && (
                <span className="text-[10px] font-bold uppercase tracking-wider text-sky-300 bg-sky-500/15 border border-sky-500/30 px-2.5 py-0.5 rounded-lg">
                  Pending Review
                </span>
              )}
              {data.ambassador?.status === 'suspended' && (
                <span className="text-[10px] font-bold uppercase tracking-wider text-red-300 bg-red-500/15 border border-red-500/30 px-2.5 py-0.5 rounded-lg">
                  Suspended
                </span>
              )}
              {!data.config.referrals_enabled && role === 'admin' && (
                <span className="text-[10px] font-bold uppercase tracking-wider text-amber-300 bg-amber-500/10 border border-amber-500/30 px-2.5 py-0.5 rounded-lg">
                  Admin Preview (Flag Off)
                </span>
              )}
            </div>
            <p className="text-xs text-slate-400 mt-1">
              Share Nooraya with your circle, campus branch, or mosque community. Current rate: <span className="text-teal-300 font-semibold">{formatBpsPercent(effectiveRate)}</span>.
            </p>
          </div>
        </div>

        <Link
          to="/dashboard/settings"
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-slate-800/80 hover:bg-slate-700 text-slate-200 text-xs font-semibold shrink-0 self-start"
        >
          <ArrowLeft size={14} />
          Back to Settings
        </Link>
      </div>

      {programOff && (
        <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-amber-200 text-xs flex items-start gap-3">
          <Clock size={16} className="shrink-0 mt-0.5" />
          <div>
            <p className="font-semibold">Program Launching Soon</p>
            <p className="text-amber-200/80 mt-0.5">
              The referral and ambassador program is currently disabled while testing completes. You can review the rules and apply to become an ambassador below.
            </p>
          </div>
        </div>
      )}

      {notice && (
        <div
          className={`p-4 rounded-2xl border text-xs flex items-center gap-2.5 ${
            notice.type === 'ok'
              ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
              : 'bg-red-500/10 border-red-500/30 text-red-300'
          }`}
        >
          {notice.type === 'ok' ? <CheckCircle2 size={16} /> : <AlertCircle size={16} />}
          <span>{notice.msg}</span>
        </div>
      )}

      {/* Share Code & Quick Actions */}
      {shareCode && (
        <div className="bg-[#0B0F17]/90 border border-slate-800/80 rounded-3xl p-6 space-y-4">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="space-y-1 min-w-0">
              <p className="text-[11px] uppercase tracking-wider font-semibold text-slate-400">Your Active Share Code</p>
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="font-mono text-2xl font-bold tracking-wider text-teal-300">{shareCode}</span>
                {data.vanity_code && (
                  <span className="text-[10px] font-semibold text-amber-300 bg-amber-500/10 border border-amber-500/20 px-2 py-0.5 rounded-md">
                    Vanity
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-500 truncate">{shareLink}</p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => handleCopy(shareCode, 'code')}
                className="px-3.5 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-100 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
              >
                {copied === 'code' ? <Check size={14} className="text-emerald-400" /> : <Copy size={14} />}
                {copied === 'code' ? 'Copied Code' : 'Copy Code'}
              </button>
              <button
                type="button"
                onClick={() => handleCopy(shareLink, 'link')}
                className="px-3.5 py-2.5 rounded-xl bg-teal-500/20 hover:bg-teal-500/30 border border-teal-500/30 text-teal-200 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
              >
                {copied === 'link' ? <Check size={14} className="text-emerald-400" /> : <Copy size={14} />}
                {copied === 'link' ? 'Copied Link' : 'Copy Link'}
              </button>
              <a
                href={buildWhatsAppShareUrl(shareCode, data.config.referred_user_reward_days)}
                target="_blank"
                rel="noopener noreferrer"
                className="px-3.5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold flex items-center gap-1.5"
              >
                <Share2 size={14} />
                WhatsApp
              </a>
              <button
                type="button"
                onClick={() => setShowQr((s) => !s)}
                className="px-3.5 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-100 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
              >
                <QrCode size={14} />
                {showQr ? 'Hide QR' : 'QR Code'}
              </button>
            </div>
          </div>

          {showQr && qrDataUrl && (
            <div className="pt-4 border-t border-slate-800 flex flex-col sm:flex-row items-center gap-4">
              <img src={qrDataUrl} alt={`QR code for ${shareCode}`} className="w-36 h-36 rounded-2xl bg-white p-2 shadow-lg" />
              <div className="text-xs text-slate-400 space-y-1.5">
                <p className="font-semibold text-white">Scan to join with code {shareCode}</p>
                <p>Save or display this QR code on posters, WhatsApp groups, or campus MSSN gatherings.</p>
                <a
                  href={qrDataUrl}
                  download={`nooraya-ref-${shareCode}.png`}
                  className="inline-block text-teal-400 hover:underline font-semibold"
                >
                  Download QR Image (PNG)
                </a>
              </div>
            </div>
          )}
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
        {[
          { label: 'Signups', value: String(data.stats.total_signups), icon: Users, color: 'text-sky-300' },
          { label: 'Paying Users', value: String(data.stats.paying_users), icon: CheckCircle2, color: 'text-emerald-300' },
          { label: 'Pending (Hold)', value: formatNairaFromKobo(data.stats.pending_kobo), icon: Clock, color: 'text-amber-300' },
          { label: 'Available', value: formatNairaFromKobo(data.stats.available_kobo), icon: Wallet, color: 'text-teal-300' },
          { label: 'Total Paid', value: formatNairaFromKobo(data.stats.paid_kobo), icon: ShieldCheck, color: 'text-emerald-400' },
        ].map((item) => (
          <div key={item.label} className="bg-[#0B0F17]/90 border border-slate-800/80 rounded-2xl p-4 space-y-1.5">
            <div className="flex items-center justify-between text-slate-400">
              <span className="text-[11px] font-medium">{item.label}</span>
              <item.icon size={14} className={item.color} />
            </div>
            <p className={`text-lg font-bold tabular-nums ${item.color}`}>{item.value}</p>
          </div>
        ))}
      </div>

      {/* Tab Bar */}
      <div className="flex flex-wrap gap-1.5 bg-[#0B0F17]/90 border border-slate-800/80 p-1.5 rounded-2xl">
        {([
          ['overview', 'Rules & Overview', FileText],
          ['referrals', `Referrals (${data.referrals.length})`, Users],
          ['earnings', `Commissions (${data.commissions.length})`, Wallet],
          ['payouts', `Payouts (${data.payouts.length})`, HeartHandshake],
          ['branches', 'Branch Leaderboard', Trophy],
          ['ambassador', 'Ambassador Setup', Building2],
        ] as Array<[DashTab, string, any]>).map(([id, label, Icon]) => (
          <button
            key={id}
            type="button"
            onClick={() => setActiveTab(id)}
            className={`px-3.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer ${
              activeTab === id ? 'bg-teal-500 text-slate-950 shadow' : 'text-slate-400 hover:text-white'
            }`}
          >
            <Icon size={13} />
            {label}
          </button>
        ))}
      </div>

      {/* OVERVIEW */}
      {activeTab === 'overview' && (
        <div className="bg-[#0B0F17]/90 border border-slate-800/80 rounded-3xl p-6 space-y-5">
          <div className="space-y-2">
            <h2 className="text-base font-bold text-white">How Earnings Work (Plain Language)</h2>
            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
              {describeReferralRulesPlain(data.config)}
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
            <div className="p-4 rounded-2xl bg-[#050811]/70 border border-slate-800">
              <p className="font-semibold text-teal-300 mb-1">Hold Period & Refunds</p>
              <p className="text-slate-400">
                Every verified payment waits {data.config.hold_days} days in Pending status. If a payment is refunded or charged back, its commission reverses automatically.
              </p>
            </div>
            <div className="p-4 rounded-2xl bg-[#050811]/70 border border-slate-800">
              <p className="font-semibold text-teal-300 mb-1">Member Privacy</p>
              <p className="text-slate-400">
                To protect community privacy, ambassadors only see counts and masked names (e.g., <span className="text-slate-200 font-medium">Amina B.</span>), never emails or phone numbers.
              </p>
            </div>
            <div className="p-4 rounded-2xl bg-[#050811]/70 border border-slate-800">
              <p className="font-semibold text-teal-300 mb-1">Rule Changes</p>
              <p className="text-slate-400">
                If commission settings are updated later, the change applies only to new verified payments — past commissions keep their original snapshot.
              </p>
            </div>
          </div>

          {user && (
            <div className="pt-3 border-t border-slate-800 flex flex-wrap gap-4 text-xs">
              <Link to="/referrals/terms" className="text-teal-400 hover:underline font-medium">Ambassador Terms (Draft)</Link>
              <Link to="/referrals/faq" className="text-teal-400 hover:underline font-medium">Referral FAQ</Link>
              <Link to="/referrals/privacy" className="text-teal-400 hover:underline font-medium">Referral Privacy Notice</Link>
            </div>
          )}
        </div>
      )}

      {/* REFERRALS */}
      {activeTab === 'referrals' && (
        <div className="bg-[#0B0F17]/90 border border-slate-800/80 rounded-3xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-white">Your Referred Signups</h2>
            <span className="text-[11px] text-slate-400">Privacy-masked (first name + initial only)</span>
          </div>
          {data.referrals.length === 0 ? (
            <p className="text-xs text-slate-400 py-8 text-center">No signups recorded with your code yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-800 text-slate-400">
                    <th className="py-2.5 pr-4 font-semibold">Member</th>
                    <th className="py-2.5 pr-4 font-semibold">Code</th>
                    <th className="py-2.5 pr-4 font-semibold">Joined</th>
                    <th className="py-2.5 pr-4 font-semibold">Status</th>
                    <th className="py-2.5 font-semibold text-right">Commission</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60">
                  {data.referrals.map((r) => (
                    <tr key={r.id} className="text-slate-200">
                      <td className="py-3 pr-4 font-medium">{r.display_label}</td>
                      <td className="py-3 pr-4 font-mono text-teal-300">{r.code_used}</td>
                      <td className="py-3 pr-4 text-slate-400">{new Date(r.signed_up_at).toLocaleDateString()}</td>
                      <td className="py-3 pr-4">
                        {r.has_paid ? (
                          <span className="text-emerald-300 font-semibold">Paying</span>
                        ) : (
                          <span className="text-slate-400">Free</span>
                        )}
                      </td>
                      <td className="py-3 text-right font-semibold tabular-nums">{formatNairaFromKobo(r.total_commission_kobo)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* EARNINGS / COMMISSIONS */}
      {activeTab === 'earnings' && (
        <div className="bg-[#0B0F17]/90 border border-slate-800/80 rounded-3xl p-6 space-y-4">
          <h2 className="text-base font-bold text-white">Commission Ledger</h2>
          {data.commissions.length === 0 ? (
            <p className="text-xs text-slate-400 py-8 text-center">No commissions earned yet. Earnings appear automatically after a referred user&apos;s verified Premium payment.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-800 text-slate-400">
                    <th className="py-2.5 pr-3 font-semibold">Date</th>
                    <th className="py-2.5 pr-3 font-semibold">Plan</th>
                    <th className="py-2.5 pr-3 font-semibold">Base</th>
                    <th className="py-2.5 pr-3 font-semibold">Rate</th>
                    <th className="py-2.5 pr-3 font-semibold">Earned</th>
                    <th className="py-2.5 pr-3 font-semibold">Status</th>
                    <th className="py-2.5 font-semibold">Available</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60">
                  {data.commissions.map((c) => (
                    <tr key={c.id} className="text-slate-200">
                      <td className="py-3 pr-3 text-slate-400">{new Date(c.created_at).toLocaleDateString()}</td>
                      <td className="py-3 pr-3 uppercase text-[11px]">{c.plan_code} (#{c.payment_sequence})</td>
                      <td className="py-3 pr-3 tabular-nums">
                        {formatNairaFromKobo(c.base_amount_kobo)} <span className="text-slate-500">({c.base_type})</span>
                      </td>
                      <td className="py-3 pr-3 tabular-nums">{formatBpsPercent(c.rate_bps)}</td>
                      <td className="py-3 pr-3 font-bold text-teal-300 tabular-nums">{formatNairaFromKobo(c.commission_amount_kobo)}</td>
                      <td className="py-3 pr-3 capitalize">
                        <span
                          className={
                            c.status === 'paid'
                              ? 'text-emerald-300 font-semibold'
                              : c.status === 'available'
                              ? 'text-teal-300 font-semibold'
                              : c.status === 'reversed'
                              ? 'text-red-400 font-semibold'
                              : 'text-amber-300 font-semibold'
                          }
                        >
                          {c.status}
                        </span>
                      </td>
                      <td className="py-3 text-slate-400">{new Date(c.available_at).toLocaleDateString()}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* PAYOUTS */}
      {activeTab === 'payouts' && (
        <div className="space-y-5">
          <div className="bg-[#0B0F17]/90 border border-slate-800/80 rounded-3xl p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h2 className="text-base font-bold text-white">Request Payout</h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  Available: <span className="text-teal-300 font-semibold">{formatNairaFromKobo(data.stats.available_kobo)}</span> • Minimum: {formatNairaFromKobo(data.config.min_payout_kobo)}
                </p>
              </div>
              <button
                type="button"
                disabled={!data.stats.can_request_payout || requestingPayout}
                onClick={handleRequestPayout}
                className="px-5 py-2.5 rounded-xl bg-teal-500 hover:bg-teal-400 disabled:opacity-40 disabled:cursor-not-allowed text-slate-950 text-xs font-bold cursor-pointer"
              >
                {requestingPayout
                  ? 'Submitting...'
                  : donationOptIn
                  ? 'Donate Available Balance'
                  : 'Request Bank Payout'}
              </button>
            </div>
            {data.stats.processing_payout_kobo > 0 && (
              <p className="text-xs text-amber-300">
                {formatNairaFromKobo(data.stats.processing_payout_kobo)} is currently reserved in a pending payout request.
              </p>
            )}
          </div>

          <form onSubmit={handleSaveBank} className="bg-[#0B0F17]/90 border border-slate-800/80 rounded-3xl p-6 space-y-4">
            <h3 className="text-sm font-bold text-white">Payout Method</h3>
            <label className="flex items-center gap-2.5 text-xs text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={donationOptIn}
                onChange={(e) => setDonationOptIn(e.target.checked)}
                className="rounded border-slate-600 bg-slate-900 text-teal-500"
              />
              Donate my commission to my organization/branch or a charity instead of bank payout
            </label>

            {donationOptIn ? (
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Donation Target (branch or charity name)</label>
                <input
                  value={donationTarget}
                  onChange={(e) => setDonationTarget(e.target.value)}
                  placeholder="e.g., MSSN Lokoja Branch"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#050811] border border-slate-700 text-xs text-white"
                />
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">Bank Name</label>
                  <input
                    value={bankName}
                    onChange={(e) => setBankName(e.target.value)}
                    placeholder="e.g., GTBank, Kuda, Access Bank"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#050811] border border-slate-700 text-xs text-white"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">Bank Code (optional)</label>
                  <input
                    value={bankCode}
                    onChange={(e) => setBankCode(e.target.value)}
                    placeholder="e.g., 058"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#050811] border border-slate-700 text-xs text-white"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">10-Digit Account Number</label>
                  <input
                    value={accountNumber}
                    onChange={(e) => setAccountNumber(e.target.value.replace(/\D/g, '').slice(0, 15))}
                    placeholder="0123456789"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#050811] border border-slate-700 text-xs text-white font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">Account Name</label>
                  <input
                    value={accountName}
                    onChange={(e) => setAccountName(e.target.value)}
                    placeholder="Full name on account"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#050811] border border-slate-700 text-xs text-white"
                  />
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={savingBank}
              className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-xs font-semibold cursor-pointer"
            >
              {savingBank ? 'Saving...' : 'Save Payout Preferences'}
            </button>
          </form>

          <div className="bg-[#0B0F17]/90 border border-slate-800/80 rounded-3xl p-6 space-y-3">
            <h3 className="text-sm font-bold text-white">Payout History</h3>
            {data.payouts.length === 0 ? (
              <p className="text-xs text-slate-400 py-4 text-center">No payout requests yet.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-800 text-slate-400">
                      <th className="py-2 pr-3 font-semibold">Date</th>
                      <th className="py-2 pr-3 font-semibold">Gross</th>
                      <th className="py-2 pr-3 font-semibold">Fee</th>
                      <th className="py-2 pr-3 font-semibold">Net</th>
                      <th className="py-2 pr-3 font-semibold">Status</th>
                      <th className="py-2 font-semibold">Reference</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/60">
                    {data.payouts.map((p) => (
                      <tr key={p.id} className="text-slate-200">
                        <td className="py-2.5 pr-3 text-slate-400">{new Date(p.requested_at).toLocaleDateString()}</td>
                        <td className="py-2.5 pr-3 tabular-nums">{formatNairaFromKobo(p.amount_kobo)}</td>
                        <td className="py-2.5 pr-3 tabular-nums text-slate-400">{formatNairaFromKobo(p.transfer_fee_kobo)}</td>
                        <td className="py-2.5 pr-3 tabular-nums font-bold text-teal-300">{formatNairaFromKobo(p.net_payout_kobo)}</td>
                        <td className="py-2.5 pr-3 capitalize">{p.status}</td>
                        <td className="py-2.5 font-mono text-slate-400">{p.transfer_reference || '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* BRANCH LEADERBOARD */}
      {activeTab === 'branches' && (
        <div className="bg-[#0B0F17]/90 border border-slate-800/80 rounded-3xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-white flex items-center gap-2">
              <Trophy size={18} className="text-amber-400" />
              Organization &amp; Branch Leaderboard
            </h2>
            <span className="text-[11px] text-slate-400">Aggregated counts only</span>
          </div>
          {branches.length === 0 ? (
            <p className="text-xs text-slate-400 py-8 text-center">No approved branch totals recorded yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-800 text-slate-400">
                    <th className="py-2.5 pr-4 font-semibold">#</th>
                    <th className="py-2.5 pr-4 font-semibold">Organization / Branch</th>
                    <th className="py-2.5 pr-4 font-semibold text-right">Signups</th>
                    <th className="py-2.5 pr-4 font-semibold text-right">Paying</th>
                    <th className="py-2.5 font-semibold text-right">Total Earned</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60">
                  {branches.map((b, i) => (
                    <tr key={`${b.branch_code}-${i}`} className="text-slate-200">
                      <td className="py-3 pr-4 font-bold text-amber-300">{i + 1}</td>
                      <td className="py-3 pr-4">
                        <p className="font-semibold text-white">{b.organization_name || b.branch_code}</p>
                        {b.branch_code && <p className="text-[10px] text-slate-500 font-mono">{b.branch_code}</p>}
                      </td>
                      <td className="py-3 pr-4 text-right tabular-nums">{b.signup_count}</td>
                      <td className="py-3 pr-4 text-right tabular-nums text-emerald-300 font-semibold">{b.paying_count}</td>
                      <td className="py-3 text-right tabular-nums font-bold text-teal-300">{formatNairaFromKobo(b.total_earned_kobo)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* AMBASSADOR APPLICATION */}
      {activeTab === 'ambassador' && (
        <form onSubmit={handleApplyAmbassador} className="bg-[#0B0F17]/90 border border-slate-800/80 rounded-3xl p-6 space-y-4">
          <div>
            <h2 className="text-base font-bold text-white">Ambassador Profile &amp; Application</h2>
            <p className="text-xs text-slate-400 mt-1">
              Approved ambassadors can receive a custom vanity code (e.g. <span className="font-mono text-teal-300">MSSN-LOKOJA</span>) and optional custom commission rates set by admin.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Organization / School / Mosque (optional)</label>
              <input
                value={orgName}
                onChange={(e) => setOrgName(e.target.value)}
                placeholder="e.g., MSSN Federal University Lokoja"
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#050811] border border-slate-700 text-xs text-white"
              />
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Branch Code (optional)</label>
              <input
                value={branchCode}
                onChange={(e) => setBranchCode(e.target.value.toUpperCase().replace(/[^A-Z0-9-]/g, ''))}
                placeholder="e.g., MSSN-LOKOJA"
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#050811] border border-slate-700 text-xs text-white font-mono"
              />
            </div>
          </div>

          <label className="flex items-start gap-2.5 text-xs text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={termsAccepted}
              onChange={(e) => setTermsAccepted(e.target.checked)}
              className="mt-0.5 rounded border-slate-600 bg-slate-900 text-teal-500"
            />
            <span>
              I have read and accept the{' '}
              <Link to="/referrals/terms" className="text-teal-400 underline">
                Ambassador Terms (Draft)
              </Link>
              , including the hold period, anti-fraud policy, and personal tax responsibility.
            </span>
          </label>

          <button
            type="submit"
            disabled={savingApply}
            className="px-5 py-2.5 rounded-xl bg-teal-500 hover:bg-teal-400 disabled:opacity-50 text-slate-950 text-xs font-bold cursor-pointer"
          >
            {savingApply
              ? 'Saving...'
              : data.ambassador
              ? 'Update Ambassador Profile'
              : 'Submit Ambassador Application'}
          </button>
        </form>
      )}
    </div>
  );
}
