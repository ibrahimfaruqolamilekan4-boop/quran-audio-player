import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import QRCode from 'qrcode';
import {
  Copy,
  Check,
  Gift,
  Share2,
  QrCode,
  ArrowRight,
  AlertCircle,
  CheckCircle2,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { isFeatureEnabled } from '../lib/featureFlags';
import {
  fetchMyReferralSummary,
  buildReferralLink,
  buildWhatsAppShareUrl,
  formatNairaFromKobo,
  attributeReferralCode,
  validateReferralCode,
  type ReferralSummaryResponse,
} from '../lib/referrals';

export function ReferralCard() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [data, setData] = useState<ReferralSummaryResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState<'code' | 'link' | null>(null);
  const [showQr, setShowQr] = useState(false);
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [lateCode, setLateCode] = useState('');
  const [lateStatus, setLateStatus] = useState<{ type: 'ok' | 'err'; msg: string } | null>(null);
  const [submittingLate, setSubmittingLate] = useState(false);
  const mountedRef = useRef(true);

  const localFlag = isFeatureEnabled('referralsEnabled', user?.email);

  const load = async () => {
    if (!user) {
      setLoading(false);
      return;
    }
    try {
      const res = await fetchMyReferralSummary();
      if (mountedRef.current && res?.ok) setData(res);
    } catch {
      // Quietly hide card if referral tables haven't been migrated yet
    } finally {
      if (mountedRef.current) setLoading(false);
    }
  };

  useEffect(() => {
    mountedRef.current = true;
    void load();
    return () => {
      mountedRef.current = false;
    };
  }, [user]);

  const activeCode = data?.code || '';
  const shareUrl = activeCode ? buildReferralLink(activeCode) : '';

  useEffect(() => {
    if (!showQr || !shareUrl) return;
    QRCode.toDataURL(shareUrl, {
      width: 240,
      margin: 2,
      color: { dark: '#06150F', light: '#FFFFFF' },
    })
      .then(setQrDataUrl)
      .catch(() => setQrDataUrl(''));
  }, [showQr, shareUrl]);

  if (!user || loading) return null;
  if (!data?.config?.referrals_enabled && !localFlag) return null;

  const handleCopy = (val: string, field: 'code' | 'link') => {
    void navigator.clipboard.writeText(val);
    setCopied(field);
    setTimeout(() => setCopied(null), 1800);
  };

  const handleApplyLateCode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!lateCode.trim()) return;
    setSubmittingLate(true);
    setLateStatus(null);
    try {
      const check = await validateReferralCode(lateCode);
      if (!check.valid) {
        setLateStatus({ type: 'err', msg: check.message });
        return;
      }
      const res = await attributeReferralCode(lateCode, 'late_add');
      setLateStatus({ type: 'ok', msg: res.message });
      setLateCode('');
      await load();
    } catch (err: any) {
      setLateStatus({ type: 'err', msg: err?.message || 'Could not apply code.' });
    } finally {
      setSubmittingLate(false);
    }
  };

  return (
    <section className="bg-[#0B0F17]/90 border border-emerald-500/25 rounded-3xl p-6 sm:p-8 shadow-xl space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400 shrink-0">
            <Gift size={20} />
          </div>
          <div>
            <h3 className="text-base font-bold text-white flex items-center gap-2">
              <span>Invite & Earn Rewards</span>
              {!data?.config?.referrals_enabled && (
                <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-500/30">
                  Admin Preview (OFF)
                </span>
              )}
            </h3>
            <p className="text-xs text-slate-400">
              Share Nooraya with friends, family, or your MSSN branch and earn when they upgrade.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => navigate('/dashboard/referrals')}
          className="px-4 py-2 rounded-xl bg-emerald-600/20 hover:bg-emerald-600/35 border border-emerald-500/40 text-emerald-200 text-xs font-semibold flex items-center gap-1.5 self-start sm:self-auto cursor-pointer transition-colors"
        >
          <span>Ambassador Dashboard</span>
          <ArrowRight size={13} />
        </button>
      </div>

      {activeCode && (
        <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
          <div className="md:col-span-7 p-4 rounded-2xl bg-[#050811]/80 border border-slate-800 space-y-3">
            <div className="flex items-center justify-between gap-3">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                  {data?.vanity_code ? 'Your Ambassador Vanity Code' : 'Your Referral Code'}
                </span>
                <span className="text-xl font-mono font-bold text-emerald-300 tracking-widest">
                  {activeCode}
                </span>
              </div>
              <button
                type="button"
                onClick={() => handleCopy(activeCode, 'code')}
                className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
              >
                {copied === 'code' ? <Check size={13} className="text-emerald-400" /> : <Copy size={13} />}
                <span>{copied === 'code' ? 'Copied' : 'Copy'}</span>
              </button>
            </div>

            <div className="flex items-center gap-2 bg-[#02050B] border border-slate-800/80 rounded-xl px-3 py-2 text-xs">
              <span className="font-mono text-slate-300 truncate flex-1">{shareUrl}</span>
              <button
                type="button"
                onClick={() => handleCopy(shareUrl, 'link')}
                className="text-emerald-400 hover:text-emerald-300 font-semibold shrink-0 cursor-pointer"
              >
                {copied === 'link' ? 'Copied!' : 'Copy Link'}
              </button>
            </div>

            <div className="flex flex-wrap gap-2 pt-1">
              <a
                href={buildWhatsAppShareUrl(activeCode, data?.config?.referred_user_reward_days)}
                target="_blank"
                rel="noopener noreferrer"
                className="px-4 py-2 rounded-xl bg-[#1F8E53] hover:bg-[#239F5D] text-white text-xs font-bold flex items-center gap-1.5 transition-colors"
              >
                <Share2 size={13} />
                <span>Share on WhatsApp</span>
              </a>
              <button
                type="button"
                onClick={() => setShowQr((prev) => !prev)}
                className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
              >
                <QrCode size={13} />
                <span>{showQr ? 'Hide QR' : 'Show QR Code'}</span>
              </button>
            </div>
          </div>

          <div className="md:col-span-5 grid grid-cols-3 gap-2">
            <div className="p-3 rounded-2xl bg-[#050811]/80 border border-slate-800 text-center flex flex-col justify-center">
              <span className="text-[10px] text-slate-400 uppercase tracking-wider">Signups</span>
              <span className="text-lg font-bold text-white mt-0.5">{data?.stats.total_signups ?? 0}</span>
            </div>
            <div className="p-3 rounded-2xl bg-[#050811]/80 border border-slate-800 text-center flex flex-col justify-center">
              <span className="text-[10px] text-slate-400 uppercase tracking-wider">Pending</span>
              <span className="text-sm font-mono font-bold text-amber-300 mt-1">
                {formatNairaFromKobo(data?.stats.pending_kobo)}
              </span>
            </div>
            <div className="p-3 rounded-2xl bg-[#050811]/80 border border-slate-800 text-center flex flex-col justify-center">
              <span className="text-[10px] text-slate-400 uppercase tracking-wider">Available</span>
              <span className="text-sm font-mono font-bold text-emerald-300 mt-1">
                {formatNairaFromKobo(data?.stats.available_kobo)}
              </span>
            </div>
          </div>
        </div>
      )}

      {showQr && (
        <div className="p-5 rounded-2xl bg-[#050811] border border-emerald-500/30 flex flex-col items-center gap-3 relative">
          <button
            type="button"
            onClick={() => setShowQr(false)}
            className="absolute top-3 right-3 text-slate-400 hover:text-white cursor-pointer"
          >
            <X size={16} />
          </button>
          {qrDataUrl ? (
            <img src={qrDataUrl} alt={`QR code for ${activeCode}`} className="w-44 h-44 rounded-xl bg-white p-1" />
          ) : (
            <div className="w-44 h-44 rounded-xl bg-slate-900 flex items-center justify-center text-xs text-slate-500">
              Generating QR...
            </div>
          )}
          <p className="text-xs text-slate-400 text-center">
            Scan to open Nooraya with referral code <strong className="text-emerald-300 font-mono">{activeCode}</strong>
          </p>
        </div>
      )}

      {/* Optional late referral code entry (only before first payment & within configured window) */}
      {data?.can_add_late_code && (
        <form onSubmit={handleApplyLateCode} className="pt-4 border-t border-slate-800/80 space-y-2">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
            <label className="text-xs font-semibold text-slate-200">
              Forgot to enter a friend’s referral code at signup?
            </label>
            <span className="text-[11px] text-slate-400">
              {data.late_code_days_left} day(s) left before window closes
            </span>
          </div>
          <div className="flex gap-2">
            <input
              type="text"
              value={lateCode}
              onChange={(e) => setLateCode(e.target.value.toUpperCase())}
              placeholder="e.g. MSSN-LOKOJA"
              className="flex-1 bg-[#050811] border border-slate-700 rounded-xl px-3 py-2 text-xs text-white font-mono uppercase placeholder-slate-500 focus:outline-none focus:border-emerald-400"
            />
            <button
              type="submit"
              disabled={submittingLate || !lateCode.trim()}
              className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-bold cursor-pointer"
            >
              {submittingLate ? 'Applying...' : 'Apply'}
            </button>
          </div>
          {lateStatus && (
            <p className={`text-xs flex items-center gap-1.5 ${lateStatus.type === 'ok' ? 'text-emerald-300' : 'text-rose-300'}`}>
              {lateStatus.type === 'ok' ? <CheckCircle2 size={13} /> : <AlertCircle size={13} />}
              <span>{lateStatus.msg}</span>
            </p>
          )}
        </form>
      )}
    </section>
  );
}
