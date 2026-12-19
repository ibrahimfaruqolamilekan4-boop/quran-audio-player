import { describe, it, expect } from 'vitest';
import {
  calculateCommissionKobo,
  calculateNigeriaTransferFeeKobo,
  estimateFlutterwaveLocalFeeKobo,
  extractFlutterwaveFeeAndSettlement,
  escapeCsvCell,
  generateSafeReferralCode,
  hashPrivacySignal,
  isUnverifiedTestModeAllowed,
  isValidFlutterwaveKey,
  isValidReferralCodeFormat,
  nairaToKobo,
  normalizeReferralCode,
  REFERRAL_ALPHABET,
} from '../../../backend/lib/referrals-server';
import {
  describeReferralRulesPlain,
  formatBpsPercent,
  formatNairaFromKobo,
  isTerminalReferralAttributionError,
} from '../referrals';

describe('Referral integer-kobo commission engine', () => {
  it('converts Naira amounts to exact integer kobo', () => {
    expect(nairaToKobo(500)).toBe(50000);
    expect(nairaToKobo('489.25')).toBe(48925);
    expect(nairaToKobo(10.75)).toBe(1075);
    expect(nairaToKobo(-5)).toBe(0);
    expect(nairaToKobo('invalid')).toBe(0);
  });

  it('estimates Flutterwave Nigeria local fee on ₦500 (2% + 7.5% VAT = ₦10.75)', () => {
    expect(estimateFlutterwaveLocalFeeKobo(50000, 200, 750)).toBe(1075);
  });

  it('calculates 10% commission on ₦500 gross vs net (half_up vs floor)', () => {
    const grossKobo = 50000;
    const feeKobo = estimateFlutterwaveLocalFeeKobo(grossKobo);
    const netKobo = grossKobo - feeKobo; // 48925 (₦489.25)

    expect(netKobo).toBe(48925);
    // Gross 10% = ₦50.00
    expect(calculateCommissionKobo(grossKobo, 1000, 'half_up')).toBe(5000);
    expect(calculateCommissionKobo(grossKobo, 1000, 'floor')).toBe(5000);
    // Net 10% of 48925 = 4892.5 -> half_up 4893 (₦48.93), floor 4892 (₦48.92)
    expect(calculateCommissionKobo(netKobo, 1000, 'half_up')).toBe(4893);
    expect(calculateCommissionKobo(netKobo, 1000, 'floor')).toBe(4892);
  });

  it('handles zero, negative, and exact half-up boundary rounding safely', () => {
    expect(calculateCommissionKobo(0, 1000)).toBe(0);
    expect(calculateCommissionKobo(-1000, 1000)).toBe(0);
    expect(calculateCommissionKobo(50000, 0)).toBe(0);
    // 50 * 1000 / 10000 = 5 exactly
    expect(calculateCommissionKobo(50, 1000, 'half_up')).toBe(5);
    // 5 * 1000 / 10000 = 0.5 -> 1 (half_up) vs 0 (floor)
    expect(calculateCommissionKobo(5, 1000, 'half_up')).toBe(1);
    expect(calculateCommissionKobo(5, 1000, 'floor')).toBe(0);
    // 3 months total on net half_up
    expect(calculateCommissionKobo(48925, 1000, 'half_up') * 3).toBe(14679);
  });

  it('extracts real Flutterwave app_fee and amount_settled when present, falls back cleanly when omitted', () => {
    const withReal = extractFlutterwaveFeeAndSettlement(
      {
        app_fee: 10.75,
        amount_settled: 489.25,
        payment_type: 'card',
        card: { first_6digits: '539983', last_4digits: '1234', issuer: 'GTBank' },
      },
      50000
    );
    expect(withReal.appFeeKobo).toBe(1075);
    expect(withReal.amountSettledKobo).toBe(48925);
    expect(withReal.netKobo).toBe(48925);
    expect(withReal.paymentType).toBe('card');
    expect(withReal.paymentFingerprintHash).toMatch(/^[a-f0-9]{64}$/);
    expect(withReal.paymentFingerprintHash).not.toContain('539983');

    const withMissing = extractFlutterwaveFeeAndSettlement({ payment_type: 'bank_transfer' }, 50000);
    expect(withMissing.appFeeKobo).toBe(1075);
    expect(withMissing.amountSettledKobo).toBeNull();
    expect(withMissing.netKobo).toBe(48925);
    expect(withMissing.paymentFingerprintHash).toBeNull();

    // Rejects anomalous processor response where amount_settled > gross so net never exceeds gross
    const withInflatedSettlement = extractFlutterwaveFeeAndSettlement(
      { app_fee: 10.75, amount_settled: 99999, payment_type: 'card' },
      50000
    );
    expect(withInflatedSettlement.appFeeKobo).toBe(1075);
    expect(withInflatedSettlement.amountSettledKobo).toBeNull();
    expect(withInflatedSettlement.netKobo).toBe(48925);

    const withExcessiveFee = extractFlutterwaveFeeAndSettlement(
      { app_fee: 900, amount_settled: 99999, payment_type: 'card' },
      50000
    );
    expect(withExcessiveFee.appFeeKobo).toBe(50000);
    expect(withExcessiveFee.amountSettledKobo).toBeNull();
    expect(withExcessiveFee.netKobo).toBe(0);
  });

  it('applies Flutterwave Nigeria transfer fee tiers accurately', () => {
    expect(calculateNigeriaTransferFeeKobo(0)).toBe(0);
    expect(calculateNigeriaTransferFeeKobo(100000)).toBe(1000); // ₦1,000 -> ₦10
    expect(calculateNigeriaTransferFeeKobo(500000)).toBe(1000); // ₦5,000 -> ₦10
    expect(calculateNigeriaTransferFeeKobo(500100)).toBe(2500); // ₦5,001 -> ₦25
    expect(calculateNigeriaTransferFeeKobo(5000000)).toBe(2500); // ₦50,000 -> ₦25
    expect(calculateNigeriaTransferFeeKobo(5000100)).toBe(5000); // ₦50,001 -> ₦50
  });
});

describe('Referral codes, privacy hashing, and CSV escaping', () => {
  it('generates short codes without ambiguous characters 0, O, 1, or I', () => {
    expect(REFERRAL_ALPHABET).not.toMatch(/[0O1I]/);
    for (let i = 0; i < 40; i++) {
      const code = generateSafeReferralCode(8);
      expect(code).toHaveLength(8);
      expect(code).not.toMatch(/[0O1I]/);
      expect(isValidReferralCodeFormat(code)).toBe(true);
    }
  });

  it('normalizes and validates vanity codes including MSSN-LOKOJA', () => {
    expect(normalizeReferralCode('  mssn-lokoja ')).toBe('MSSN-LOKOJA');
    expect(isValidReferralCodeFormat('MSSN-LOKOJA')).toBe(true);
    expect(isValidReferralCodeFormat('AB')).toBe(false);
    expect(isValidReferralCodeFormat('BAD CODE!')).toBe(false);
    expect(isValidReferralCodeFormat('-LEADING')).toBe(false);
  });

  it('hashes privacy signals deterministically without exposing raw values', () => {
    const h1 = hashPrivacySignal('user-device-abc');
    const h2 = hashPrivacySignal(' USER-DEVICE-ABC ');
    expect(h1).toBe(h2);
    expect(h1).toMatch(/^[a-f0-9]{64}$/);
    expect(h1).not.toContain('device');
    expect(hashPrivacySignal('')).toBeNull();
  });

  it('neutralizes CSV spreadsheet formula injection', () => {
    expect(escapeCsvCell('=CMD|calc')).toBe("'=CMD|calc");
    expect(escapeCsvCell('+2348000000')).toBe("'+2348000000");
    expect(escapeCsvCell('-100')).toBe("'-100");
    expect(escapeCsvCell('@SUM(A1)')).toBe("'@SUM(A1)");
    expect(escapeCsvCell('Lokoja, Branch "A"')).toBe('"Lokoja, Branch ""A"""');
  });
});

describe('Referral UI formatting helpers', () => {
  it('formats basis points and Naira from integer kobo', () => {
    expect(formatBpsPercent(1000)).toBe('10%');
    expect(formatBpsPercent(1250)).toBe('12.50%');
    expect(formatNairaFromKobo(4893)).toContain('48.93');
    expect(formatNairaFromKobo(100000)).toContain('1,000');
  });

  it('describes live referral rules in plain language', () => {
    const text = describeReferralRulesPlain({
      referrals_enabled: true,
      commission_rate_bps: 1000,
      commission_base: 'net',
      commission_mode: 'months',
      commission_months: 3,
      hold_days: 14,
      min_payout_kobo: 100000,
      referred_user_reward_days: 3,
      late_code_window_days: 7,
      payout_fee_payer: 'ambassador',
      rounding_mode: 'half_up',
    });
    expect(text).toContain('10%');
    expect(text).toContain('net received after Flutterwave fees');
    expect(text).toContain('first 3 month(s)');
    expect(text).toContain('14 days');
    expect(text).toContain('+3 extra Premium day(s)');
  });

  it('rejects placeholder Flutterwave keys and gates unverified test mode safely', () => {
    expect(isValidFlutterwaveKey('')).toBe(false);
    expect(isValidFlutterwaveKey(undefined)).toBe(false);
    expect(isValidFlutterwaveKey('FLWSECK_TEST-placeholder-key')).toBe(false);
    expect(isValidFlutterwaveKey('FLWSECK_TEST-real123456')).toBe(true);
    expect(isUnverifiedTestModeAllowed()).toBe(false);
  });

  it('distinguishes transient profile errors from terminal attribution rejections', () => {
    expect(isTerminalReferralAttributionError('Account profile not ready yet. Please try again.')).toBe(false);
    expect(isTerminalReferralAttributionError('The referral program is currently turned off.')).toBe(false);
    expect(isTerminalReferralAttributionError('That referral code does not exist.')).toBe(true);
    expect(isTerminalReferralAttributionError('You cannot refer yourself.')).toBe(true);
    expect(isTerminalReferralAttributionError('Referral codes can only be added before your first Premium payment.')).toBe(true);
  });
});
