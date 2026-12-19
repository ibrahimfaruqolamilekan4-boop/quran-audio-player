import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, FileText, HelpCircle, ShieldCheck, AlertTriangle } from 'lucide-react';

interface ReferralInfoViewProps {
  tab: 'terms' | 'faq' | 'privacy';
}

export function ReferralInfoView({ tab }: ReferralInfoViewProps) {
  return (
    <div className="max-w-4xl mx-auto px-4 py-10 space-y-6 text-slate-200">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          to="/dashboard/referrals"
          className="inline-flex items-center gap-2 text-xs font-semibold text-teal-400 hover:text-teal-300"
        >
          <ArrowLeft size={14} />
          Back to Referral Hub
        </Link>

        <div className="flex items-center gap-1.5 bg-[#0B0F17]/90 border border-slate-800 p-1 rounded-xl text-xs">
          <Link
            to="/referrals/terms"
            className={`px-3 py-1.5 rounded-lg font-semibold ${tab === 'terms' ? 'bg-teal-500 text-slate-950' : 'text-slate-400 hover:text-white'}`}
          >
            Terms
          </Link>
          <Link
            to="/referrals/faq"
            className={`px-3 py-1.5 rounded-lg font-semibold ${tab === 'faq' ? 'bg-teal-500 text-slate-950' : 'text-slate-400 hover:text-white'}`}
          >
            FAQ
          </Link>
          <Link
            to="/referrals/privacy"
            className={`px-3 py-1.5 rounded-lg font-semibold ${tab === 'privacy' ? 'bg-teal-500 text-slate-950' : 'text-slate-400 hover:text-white'}`}
          >
            Privacy
          </Link>
        </div>
      </div>

      <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-amber-200 text-xs flex items-start gap-2.5">
        <AlertTriangle size={16} className="shrink-0 mt-0.5" />
        <p>
          <strong>Draft for Legal Review:</strong> These terms, FAQs, and privacy notices are working drafts prepared for review and approval by your lawyer before enabling the referral program for the public.
        </p>
      </div>

      {tab === 'terms' && (
        <article className="bg-[#0B0F17]/90 border border-slate-800 rounded-3xl p-6 sm:p-8 space-y-5">
          <div className="flex items-center gap-3">
            <FileText size={22} className="text-teal-400" />
            <div>
              <h1 className="text-xl font-bold text-white">Nooraya Ambassador &amp; Referral Terms</h1>
              <p className="text-xs text-slate-400">Draft version: 2026-12-draft-v1</p>
            </div>
          </div>

          <section className="space-y-2 text-xs sm:text-sm text-slate-300 leading-relaxed">
            <h2 className="font-bold text-white text-sm">1. Eligibility &amp; Enrollment</h2>
            <p>
              Any registered Nooraya account holder receives a personal referral code automatically when the program is active. Organization or campus ambassadors (such as MSSN branches, mosques, or study circles) may apply for approved status, vanity codes, and branch leaderboards. Nooraya may approve, decline, or suspend any ambassador application at its reasonable discretion.
            </p>
          </section>

          <section className="space-y-2 text-xs sm:text-sm text-slate-300 leading-relaxed">
            <h2 className="font-bold text-white text-sm">2. Commission &amp; Payment Rules</h2>
            <p>
              Commissions are calculated server-side only after a payment is independently verified by our payment processor. Unverified, failed, refunded, or charged-back payments do not earn commissions. Exact rates, calculation base (net after processor fees or gross), eligible duration, minimum payout threshold, and bonus days are governed by the live program settings shown in the dashboard. Changes to rules apply only to new payments made after the change.
            </p>
          </section>

          <section className="space-y-2 text-xs sm:text-sm text-slate-300 leading-relaxed">
            <h2 className="font-bold text-white text-sm">3. Hold Period &amp; Reversals</h2>
            <p>
              Each commission remains in a pending hold state (default: 14 days) to account for payment disputes, refunds, and chargebacks. If a referred payment is refunded or reversed, the linked commission is automatically cancelled before payout.
            </p>
          </section>

          <section className="space-y-2 text-xs sm:text-sm text-slate-300 leading-relaxed">
            <h2 className="font-bold text-white text-sm">4. Who Gets Paid &amp; Payout Method</h2>
            <p>
              Payouts are issued to the verified bank account listed on the ambassador&apos;s profile once the available balance meets or exceeds the minimum payout threshold (default: ₦1,000), or recorded as an internal donation if the ambassador opts to donate earnings to their branch or a charity. Standard Nigerian bank transfer fees apply according to the active payout fee policy.
            </p>
          </section>

          <section className="space-y-2 text-xs sm:text-sm text-slate-300 leading-relaxed">
            <h2 className="font-bold text-white text-sm">5. Anti-Fraud &amp; Conduct Policy</h2>
            <p>
              Self-referrals, creating secondary accounts to claim your own referral code, spam, misleading claims about Nooraya, or using paid search ads targeting Nooraya&apos;s brand name are strictly prohibited. Nooraya may flag suspicious patterns for manual review without automatically blocking honest community signups. Confirmed fraud results in forfeited commissions and account suspension from the program.
            </p>
          </section>

          <section className="space-y-2 text-xs sm:text-sm text-slate-300 leading-relaxed">
            <h2 className="font-bold text-white text-sm">6. Taxes</h2>
            <p>
              Ambassadors are independent participants, not employees or agents of Nooraya. Reporting and paying any applicable income tax, withholding tax, or other government levies on commissions received is strictly the ambassador&apos;s own responsibility.
            </p>
          </section>

          <section className="space-y-2 text-xs sm:text-sm text-slate-300 leading-relaxed">
            <h2 className="font-bold text-white text-sm">7. Program Changes &amp; Termination</h2>
            <p>
              Nooraya may modify commission rules, pause, or discontinue the referral program with reasonable advance notice (for example via in-app notice or email). Existing verified commissions already earned under prior rules remain valid unless reversed due to refund, chargeback, or fraud.
            </p>
          </section>
        </article>
      )}

      {tab === 'faq' && (
        <article className="bg-[#0B0F17]/90 border border-slate-800 rounded-3xl p-6 sm:p-8 space-y-5">
          <div className="flex items-center gap-3">
            <HelpCircle size={22} className="text-teal-400" />
            <h1 className="text-xl font-bold text-white">Referral &amp; Ambassador FAQ</h1>
          </div>

          {[
            ['How does my friend use my code?', 'Share your personal link (https://your-domain/?ref=CODE), your QR code, or send it directly on WhatsApp. When your friend signs up with email or Google, the code is saved automatically and locked to their account.'],
            ['What if my friend forgot to enter my code at sign-up?', 'They can add a code later inside Settings → Referral Program, as long as they have not made their first Premium payment yet and are still within the allowed window (default: 7 days after signup).'],
            ['When do I earn a commission?', 'Only after your friend completes a verified Nooraya Premium payment. Under the default rule, you earn 10% of the net amount received (after Flutterwave fees) on every verified payment for their first 3 months.'],
            ['Why is my commission "Pending"?', 'Pending commissions wait out the hold period (default: 14 days) to protect against refunds and chargebacks. Once the hold expires, they move to "Available" automatically.'],
            ['Can I refer myself using a second email?', 'No. Self-referrals and secondary-account referrals from the same device are blocked, and rejected attempts are logged.'],
            ['How do I get paid?', 'Once your available balance reaches the minimum payout (default: ₦1,000), add your bank details in the Ambassador Hub and tap "Request Bank Payout." Admin reviews, exports approved payouts for bank transfer, and records your transfer reference.'],
            ['Can our MSSN branch donate earnings instead?', 'Yes. Toggle "Donate my commission" in Payout Preferences and enter your branch or charity name.'],
          ].map(([q, a]) => (
            <div key={q} className="p-4 rounded-2xl bg-[#050811]/70 border border-slate-800 space-y-1">
              <h2 className="text-sm font-bold text-teal-300">{q}</h2>
              <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">{a}</p>
            </div>
          ))}
        </article>
      )}

      {tab === 'privacy' && (
        <article className="bg-[#0B0F17]/90 border border-slate-800 rounded-3xl p-6 sm:p-8 space-y-5">
          <div className="flex items-center gap-3">
            <ShieldCheck size={22} className="text-teal-400" />
            <h1 className="text-xl font-bold text-white">Referral Program Privacy Notice</h1>
          </div>

          <section className="space-y-2 text-xs sm:text-sm text-slate-300 leading-relaxed">
            <h2 className="font-bold text-white text-sm">What Referrers &amp; Ambassadors Can See</h2>
            <p>
              To protect every user&apos;s privacy, referrers and ambassadors <strong>never</strong> receive your email address, phone number, bank details, or payment method information. They only see total signup/paying counts, commission amounts, and a masked label such as your first name and last initial (for example, <em>Amina B.</em>).
            </p>
          </section>

          <section className="space-y-2 text-xs sm:text-sm text-slate-300 leading-relaxed">
            <h2 className="font-bold text-white text-sm">Anti-Fraud Signals We Process</h2>
            <p>
              To prevent abuse while minimizing stored personal data, we store <strong>one-way cryptographic hashes</strong> (HMAC-SHA256) of IP addresses, browser/device identifiers, and payment fingerprints — never raw IP addresses or full card numbers. These hashes are used strictly to detect self-referrals, duplicate accounts, and unusual signup bursts.
            </p>
          </section>

          <section className="space-y-2 text-xs sm:text-sm text-slate-300 leading-relaxed">
            <h2 className="font-bold text-white text-sm">Payout Data &amp; Retention</h2>
            <p>
              If you request bank payouts as an ambassador, your bank name, account number, account name, and transfer references are stored strictly for executing payouts, bookkeeping, and audit compliance. Only authorized administrators can view payout bank details.
            </p>
          </section>
        </article>
      )}
    </div>
  );
}
