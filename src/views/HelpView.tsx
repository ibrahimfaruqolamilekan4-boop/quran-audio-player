import React from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import { HelpCircle, Info, Shield, FileText, ExternalLink } from 'lucide-react';
import { APP_BUILD_VERSION } from '../lib/featureFlags';

type HelpTab = 'faq' | 'about' | 'privacy' | 'terms';

const HELP_TABS: Array<{ id: HelpTab; label: string; icon: React.ComponentType<{ size?: number; className?: string }> }> = [
  { id: 'faq', label: 'FAQ', icon: HelpCircle },
  { id: 'about', label: 'About', icon: Info },
  { id: 'privacy', label: 'Privacy', icon: Shield },
  { id: 'terms', label: 'Terms', icon: FileText },
];

export function HelpView() {
  const [searchParams, setSearchParams] = useSearchParams();
  const rawTab = searchParams.get('tab');
  const activeTab: HelpTab =
    rawTab === 'about' || rawTab === 'privacy' || rawTab === 'terms' ? rawTab : 'faq';

  return (
    <div className="max-w-3xl mx-auto space-y-6 pb-20">
      <header className="space-y-3">
        <h2 className="text-2xl sm:text-3xl font-serif font-semibold text-[var(--text-primary)] tracking-tight">
          Help &amp; About
        </h2>
        <div className="flex flex-wrap gap-1.5 p-1 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-color)] w-fit">
          {HELP_TABS.map(({ id, label, icon: Icon }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setSearchParams({ tab: id }, { replace: true })}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                  active
                    ? 'bg-[var(--bg-surface-raised)] text-[var(--primary-emerald)] font-semibold'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                }`}
              >
                <Icon size={14} />
                <span>{label}</span>
              </button>
            );
          })}
        </div>
      </header>

      <div className="bg-[var(--bg-surface)] border border-[var(--border-color)] rounded-2xl p-5 sm:p-6 space-y-4 text-sm text-[var(--text-secondary)] leading-relaxed">
        {activeTab === 'faq' && (
          <div className="space-y-4">
            <h3 className="text-base font-semibold text-[var(--text-primary)]">Frequently Asked Questions</h3>
            <div className="space-y-3">
              <div>
                <p className="font-semibold text-[var(--text-primary)]">Does audio keep playing when I switch tabs or open the menu?</p>
                <p className="text-[var(--text-muted)] mt-0.5">Yes. Playback uses a persistent singleton audio engine, so opening the drawer or navigating across tabs never interrupts recitation.</p>
              </div>
              <div>
                <p className="font-semibold text-[var(--text-primary)]">How do offline downloads work?</p>
                <p className="text-[var(--text-muted)] mt-0.5">Premium members can download individual Surahs from any reciter and manage storage in Library → Downloads.</p>
              </div>
              <div>
                <p className="font-semibold text-[var(--text-primary)]">Why didn&apos;t Adhan play while my phone was locked?</p>
                <p className="text-[var(--text-muted)] mt-0.5">Open Prayer Times to verify notification permissions and your chosen Muezzin voice. For diagnostics, visit the tool below.</p>
              </div>
            </div>
            <div className="pt-3 border-t border-[var(--border-color)] flex flex-wrap gap-3">
              <Link to="/referrals/faq" className="text-xs font-semibold text-[var(--primary-emerald)] inline-flex items-center gap-1 hover:underline">
                <span>Referral FAQ</span>
                <ExternalLink size={12} />
              </Link>
              <Link to="/diag" className="text-xs font-semibold text-[var(--text-muted)] inline-flex items-center gap-1 hover:text-[var(--text-primary)] hover:underline">
                <span>Diagnostics &amp; Flags</span>
                <ExternalLink size={12} />
              </Link>
            </div>
          </div>
        )}

        {activeTab === 'about' && (
          <div className="space-y-3">
            <h3 className="text-base font-semibold text-[var(--text-primary)]">About Nooraya</h3>
            <p className="text-[var(--text-muted)]">
              Nooraya is a Quran audio sanctuary pairing classical and modern reciters with peaceful ambient soundscapes, offline prayer times, Qibla direction, and daily Adhkar.
            </p>
            <p className="text-xs text-[var(--text-muted)] tabular-nums pt-2 border-t border-[var(--border-color)]">
              Build version: {APP_BUILD_VERSION}
            </p>
          </div>
        )}

        {activeTab === 'privacy' && (
          <div className="space-y-3">
            <h3 className="text-base font-semibold text-[var(--text-primary)]">Privacy Policy</h3>
            <p className="text-[var(--text-muted)]">
              Your listening history, saved preferences, and offline Surah downloads stay on your device unless you sign in to sync across devices. Navigation usage events record only screen identifiers without personal data.
            </p>
            <Link to="/referrals/privacy" className="text-xs font-semibold text-[var(--primary-emerald)] inline-flex items-center gap-1 hover:underline">
              <span>Referral Privacy Notice</span>
              <ExternalLink size={12} />
            </Link>
          </div>
        )}

        {activeTab === 'terms' && (
          <div className="space-y-3">
            <h3 className="text-base font-semibold text-[var(--text-primary)]">Terms of Use</h3>
            <p className="text-[var(--text-muted)]">
              Nooraya provides Quran recitation streaming, ambient audio, and prayer reminders for personal spiritual benefit. Premium subscriptions renew or extend per the active plan shown on the Premium page.
            </p>
            <Link to="/referrals/terms" className="text-xs font-semibold text-[var(--primary-emerald)] inline-flex items-center gap-1 hover:underline">
              <span>Ambassador Program Terms</span>
              <ExternalLink size={12} />
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}
