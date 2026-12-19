-- ==============================================================================
-- NOORAYA PHASE 1: REFERRAL & AMBASSADOR PROGRAM SCHEMA (SAFE TO RE-RUN)
-- ==============================================================================
-- Purpose:
--   Creates the complete data layer for the referral & ambassador program
--   behind the default-OFF feature flag `referrals_enabled = false`.
--   Zero breaking changes to existing auth, plans, payments, or webhook flows.
--
-- Notes:
--   - All money columns are stored strictly as INTEGER KOBO (BIGINT).
--     (₦500.00 = 50000 kobo; ₦1,000.00 = 100000 kobo). Zero floating-point math.
--   - All commission rates are stored in INTEGER BASIS POINTS (INT).
--     (10% = 1000 bps; 1.4% = 140 bps; 2.0% = 200 bps; 7.5% = 750 bps).
--   - Plan prices are never hardcoded here; always read from `public.plans` /
--     verified `public.payments`.
--   - Admin RLS uses `public.is_referral_admin()`, which intentionally excludes
--     user-editable `user_metadata`.
--
-- Quick Rollback (soft kill-switch):
--   UPDATE public.referral_settings SET referrals_enabled = false WHERE id = 1;
-- ==============================================================================

-- ------------------------------------------------------------------------------
-- 1. STRICT ADMIN HELPER (DOES NOT TRUST user_metadata)
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.is_referral_admin()
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth, pg_temp
AS $$
BEGIN
  IF auth.role() = 'service_role' THEN
    RETURN true;
  END IF;

  IF (auth.jwt() -> 'app_metadata' ->> 'role') = 'admin' THEN
    RETURN true;
  END IF;

  IF auth.uid() IS NOT NULL THEN
    RETURN EXISTS (
      SELECT 1 FROM public.profiles
      WHERE id = auth.uid() AND role = 'admin'
    );
  END IF;

  RETURN false;
END;
$$;

-- ------------------------------------------------------------------------------
-- 2. NON-BREAKING EXTENSIONS TO public.payments
-- Adds fee/settlement tracking (integer kobo) & refund/chargeback statuses.
-- ------------------------------------------------------------------------------
ALTER TABLE public.payments
  ADD COLUMN IF NOT EXISTS app_fee_kobo BIGINT,
  ADD COLUMN IF NOT EXISTS amount_settled_kobo BIGINT,
  ADD COLUMN IF NOT EXISTS net_amount_kobo BIGINT,
  ADD COLUMN IF NOT EXISTS flw_payment_type TEXT,
  ADD COLUMN IF NOT EXISTS payment_fingerprint_hash TEXT,
  ADD COLUMN IF NOT EXISTS refunded_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS refund_reason TEXT;

-- Safely widen status check constraint to allow 'refunded' and 'chargeback'
DO $$
DECLARE
  con_name TEXT;
BEGIN
  SELECT c.conname
  INTO con_name
  FROM pg_constraint c
  JOIN pg_class t ON c.conrelid = t.oid
  JOIN pg_namespace n ON t.relnamespace = n.oid
  WHERE n.nspname = 'public'
    AND t.relname = 'payments'
    AND c.contype = 'c'
    AND pg_get_constraintdef(c.oid) ILIKE '%status%'
    AND pg_get_constraintdef(c.oid) ILIKE '%pending%'
  LIMIT 1;

  IF con_name IS NOT NULL THEN
    EXECUTE format('ALTER TABLE public.payments DROP CONSTRAINT %I', con_name);
  END IF;

  ALTER TABLE public.payments
    ADD CONSTRAINT payments_status_check
    CHECK (status IN (
      'pending',
      'successful',
      'failed',
      'expired',
      'underpaid',
      'overpaid',
      'refunded',
      'chargeback'
    ));
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

CREATE INDEX IF NOT EXISTS idx_payments_fingerprint_hash
  ON public.payments (payment_fingerprint_hash)
  WHERE payment_fingerprint_hash IS NOT NULL;

-- ------------------------------------------------------------------------------
-- 3. IMMUTABLE AUDIT LOG TABLE
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.referral_audit_log (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_user_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  actor_role TEXT NOT NULL DEFAULT 'system',
  action TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id TEXT,
  old_values JSONB,
  new_values JSONB,
  reason TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_referral_audit_log_created
  ON public.referral_audit_log (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_referral_audit_log_entity
  ON public.referral_audit_log (entity_type, entity_id);

-- ------------------------------------------------------------------------------
-- 4. REFERRAL SETTINGS (SINGLETON ADMIN CONFIG — DEFAULT OFF)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.referral_settings (
  id INT PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  referrals_enabled BOOLEAN NOT NULL DEFAULT false,
  commission_rate_bps INT NOT NULL DEFAULT 1000
    CHECK (commission_rate_bps >= 0 AND commission_rate_bps <= 5000),
  commission_base TEXT NOT NULL DEFAULT 'net'
    CHECK (commission_base IN ('gross', 'net')),
  commission_mode TEXT NOT NULL DEFAULT 'months'
    CHECK (commission_mode IN ('first_payment', 'months', 'lifetime')),
  commission_months INT NOT NULL DEFAULT 3
    CHECK (commission_months >= 1 AND commission_months <= 120),
  hold_days INT NOT NULL DEFAULT 14
    CHECK (hold_days >= 0 AND hold_days <= 180),
  min_payout_kobo BIGINT NOT NULL DEFAULT 100000
    CHECK (min_payout_kobo >= 0),
  referred_user_reward_days INT NOT NULL DEFAULT 3
    CHECK (referred_user_reward_days >= 0 AND referred_user_reward_days <= 90),
  late_code_window_days INT NOT NULL DEFAULT 7
    CHECK (late_code_window_days >= 0 AND late_code_window_days <= 90),
  payout_fee_payer TEXT NOT NULL DEFAULT 'ambassador'
    CHECK (payout_fee_payer IN ('ambassador', 'platform')),
  rounding_mode TEXT NOT NULL DEFAULT 'half_up'
    CHECK (rounding_mode IN ('half_up', 'floor')),
  default_flw_fee_bps INT NOT NULL DEFAULT 200
    CHECK (default_flw_fee_bps >= 0 AND default_flw_fee_bps <= 2000),
  default_vat_bps INT NOT NULL DEFAULT 750
    CHECK (default_vat_bps >= 0 AND default_vat_bps <= 2500),
  updated_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Seed default settings ONCE without overwriting admin changes on re-run
INSERT INTO public.referral_settings (id)
VALUES (1)
ON CONFLICT (id) DO NOTHING;

-- Audit every change to referral_settings
CREATE OR REPLACE FUNCTION public.log_referral_settings_change()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth, pg_temp
AS $$
BEGIN
  NEW.updated_at := now();
  INSERT INTO public.referral_audit_log (
    actor_user_id, actor_role, action, entity_type, entity_id, old_values, new_values
  ) VALUES (
    auth.uid(),
    COALESCE(auth.role(), 'system'),
    'settings_updated',
    'referral_settings',
    NEW.id::text,
    to_jsonb(OLD),
    to_jsonb(NEW)
  );
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_log_referral_settings_change ON public.referral_settings;
CREATE TRIGGER trg_log_referral_settings_change
  BEFORE UPDATE ON public.referral_settings
  FOR EACH ROW EXECUTE FUNCTION public.log_referral_settings_change();

-- ------------------------------------------------------------------------------
-- 5. REFERRAL CODES (STANDARD AUTO-GENERATED + ADMIN VANITY CODES)
-- Excludes confusing characters: 0, O, 1, I
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.referral_codes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  code TEXT NOT NULL UNIQUE,
  is_vanity BOOLEAN NOT NULL DEFAULT false,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT referral_codes_format_check
    CHECK (code ~ '^[A-Z2-9][A-Z0-9-]{2,30}[A-Z0-9]$' AND code = UPPER(code))
);

-- Each user has at most one standard (non-vanity) code
CREATE UNIQUE INDEX IF NOT EXISTS uq_referral_codes_one_standard_per_user
  ON public.referral_codes (user_id)
  WHERE is_vanity = false;

CREATE INDEX IF NOT EXISTS idx_referral_codes_user
  ON public.referral_codes (user_id);

CREATE INDEX IF NOT EXISTS idx_referral_codes_lookup
  ON public.referral_codes (UPPER(code))
  WHERE is_active = true;

-- Safe random code generator (excludes 0, O, 1, I)
CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE OR REPLACE FUNCTION public.generate_unique_referral_code(p_length INT DEFAULT 8)
RETURNS TEXT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions, pg_temp
AS $$
DECLARE
  alphabet CONSTANT TEXT := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; -- 32 unambiguous chars
  alphabet_len CONSTANT INT := 32;
  candidate TEXT;
  attempts INT := 0;
  bytes BYTEA;
  i INT;
BEGIN
  LOOP
    attempts := attempts + 1;
    IF attempts > 25 THEN
      RAISE EXCEPTION 'Could not generate a unique referral code after 25 attempts';
    END IF;

    bytes := gen_random_bytes(p_length);
    candidate := '';
    FOR i IN 0..(p_length - 1) LOOP
      candidate := candidate || substr(alphabet, (get_byte(bytes, i) % alphabet_len) + 1, 1);
    END LOOP;

    IF NOT EXISTS (SELECT 1 FROM public.referral_codes WHERE UPPER(code) = candidate) THEN
      RETURN candidate;
    END IF;
  END LOOP;
END;
$$;

-- Automatically assign a standard referral code on every new profile (email, Google, or migrated)
CREATE OR REPLACE FUNCTION public.handle_new_profile_referral_code()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  INSERT INTO public.referral_codes (user_id, code, is_vanity, is_active)
  VALUES (NEW.id, public.generate_unique_referral_code(8), false, true)
  ON CONFLICT DO NOTHING;
  RETURN NEW;
EXCEPTION
  WHEN OTHERS THEN
    -- Never block account creation if code generation encounters an unexpected error
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_create_referral_code_on_profile ON public.profiles;
CREATE TRIGGER trg_create_referral_code_on_profile
  AFTER INSERT ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_profile_referral_code();

-- Safe idempotent backfill for all existing users
DO $$
DECLARE
  rec RECORD;
BEGIN
  FOR rec IN
    SELECT p.id
    FROM public.profiles p
    LEFT JOIN public.referral_codes rc
      ON rc.user_id = p.id AND rc.is_vanity = false
    WHERE rc.id IS NULL
  LOOP
    INSERT INTO public.referral_codes (user_id, code, is_vanity, is_active)
    VALUES (rec.id, public.generate_unique_referral_code(8), false, true)
    ON CONFLICT DO NOTHING;
  END LOOP;
END $$;

-- ------------------------------------------------------------------------------
-- 6. AMBASSADORS (APPLICATIONS, ORGANIZATIONS, STATUS, RATE OVERRIDES, VANITY)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.ambassadors (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL UNIQUE REFERENCES public.profiles(id) ON DELETE CASCADE,
  organization_name TEXT,
  branch_code TEXT,
  status TEXT NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'approved', 'suspended')),
  commission_rate_bps_override INT
    CHECK (commission_rate_bps_override IS NULL OR (commission_rate_bps_override >= 0 AND commission_rate_bps_override <= 5000)),
  vanity_code TEXT UNIQUE,
  donation_opt_in BOOLEAN NOT NULL DEFAULT false,
  donation_target TEXT,
  payout_bank_code TEXT,
  payout_bank_name TEXT,
  payout_account_number TEXT,
  payout_account_name TEXT,
  terms_version TEXT,
  terms_accepted_at TIMESTAMPTZ,
  approved_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  approved_at TIMESTAMPTZ,
  suspended_reason TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT ambassadors_vanity_code_format
    CHECK (vanity_code IS NULL OR (vanity_code ~ '^[A-Z2-9][A-Z0-9-]{2,30}[A-Z0-9]$' AND vanity_code = UPPER(vanity_code)))
);

CREATE INDEX IF NOT EXISTS idx_ambassadors_status
  ON public.ambassadors (status);
CREATE INDEX IF NOT EXISTS idx_ambassadors_branch
  ON public.ambassadors (branch_code)
  WHERE branch_code IS NOT NULL;

-- Prevent non-admins from self-approving, setting vanity codes, or overriding rates
CREATE OR REPLACE FUNCTION public.protect_ambassador_admin_fields()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth, pg_temp
AS $$
BEGIN
  IF NOT public.is_referral_admin() THEN
    IF TG_OP = 'INSERT' THEN
      NEW.status := 'pending';
      NEW.commission_rate_bps_override := NULL;
      NEW.vanity_code := NULL;
      NEW.approved_by := NULL;
      NEW.approved_at := NULL;
      NEW.suspended_reason := NULL;
    ELSIF TG_OP = 'UPDATE' THEN
      NEW.status := OLD.status;
      NEW.commission_rate_bps_override := OLD.commission_rate_bps_override;
      NEW.vanity_code := OLD.vanity_code;
      NEW.approved_by := OLD.approved_by;
      NEW.approved_at := OLD.approved_at;
      NEW.suspended_reason := OLD.suspended_reason;
    END IF;
  END IF;
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_protect_ambassador_admin_fields ON public.ambassadors;
CREATE TRIGGER trg_protect_ambassador_admin_fields
  BEFORE INSERT OR UPDATE ON public.ambassadors
  FOR EACH ROW EXECUTE FUNCTION public.protect_ambassador_admin_fields();

-- ------------------------------------------------------------------------------
-- 7. REFERRALS (UNIQUE PER REFERRED USER — NO DOUBLE ATTRIBUTION, NO SELF-REF)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.referrals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  referred_user_id UUID NOT NULL UNIQUE REFERENCES public.profiles(id) ON DELETE CASCADE,
  referrer_user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  referral_code_id UUID REFERENCES public.referral_codes(id) ON DELETE SET NULL,
  code_used TEXT NOT NULL,
  attribution_source TEXT NOT NULL
    CHECK (attribution_source IN ('link', 'typed', 'google_oauth', 'late_add')),
  device_fingerprint_hash TEXT,
  ip_hash TEXT,
  first_paid_at TIMESTAMPTZ,
  first_payment_id UUID REFERENCES public.payments(id) ON DELETE SET NULL,
  reward_days_granted INT NOT NULL DEFAULT 0 CHECK (reward_days_granted >= 0),
  commission_window_ends_at TIMESTAMPTZ,
  locked_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT referrals_no_self_referral CHECK (referred_user_id <> referrer_user_id)
);

CREATE INDEX IF NOT EXISTS idx_referrals_referrer
  ON public.referrals (referrer_user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_referrals_ip_hash
  ON public.referrals (ip_hash, created_at DESC)
  WHERE ip_hash IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_referrals_device_hash
  ON public.referrals (device_fingerprint_hash, created_at DESC)
  WHERE device_fingerprint_hash IS NOT NULL;

-- ------------------------------------------------------------------------------
-- 8. REFERRAL REJECTIONS (AUDIT WHY A CODE WAS REJECTED)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.referral_rejections (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  attempted_user_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  attempted_code TEXT NOT NULL,
  reason TEXT NOT NULL CHECK (reason IN (
    'feature_disabled',
    'not_found',
    'inactive_code',
    'self_referral',
    'already_referred',
    'already_paid',
    'window_expired',
    'ambassador_suspended',
    'multi_account_suspected',
    'invalid_format'
  )),
  ip_hash TEXT,
  device_fingerprint_hash TEXT,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_referral_rejections_created
  ON public.referral_rejections (created_at DESC);

-- ------------------------------------------------------------------------------
-- 9. PAYOUTS
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.payouts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  ambassador_user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  amount_kobo BIGINT NOT NULL CHECK (amount_kobo > 0),
  transfer_fee_kobo BIGINT NOT NULL DEFAULT 0 CHECK (transfer_fee_kobo >= 0),
  net_payout_kobo BIGINT NOT NULL CHECK (net_payout_kobo >= 0),
  currency VARCHAR(3) NOT NULL DEFAULT 'NGN',
  status TEXT NOT NULL DEFAULT 'requested'
    CHECK (status IN ('requested', 'approved', 'paid', 'rejected', 'cancelled')),
  is_donation BOOLEAN NOT NULL DEFAULT false,
  donation_target TEXT,
  bank_code TEXT,
  bank_name TEXT,
  account_number TEXT,
  account_name TEXT,
  transfer_reference TEXT,
  admin_notes TEXT,
  requested_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  approved_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  approved_at TIMESTAMPTZ,
  paid_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  paid_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_payouts_ambassador
  ON public.payouts (ambassador_user_id, requested_at DESC);
CREATE INDEX IF NOT EXISTS idx_payouts_status
  ON public.payouts (status, requested_at DESC);

-- ------------------------------------------------------------------------------
-- 10. COMMISSIONS (UNIQUE PER PAYMENT ID — SERVER-SIDE WRITES ONLY)
-- Stores immutable snapshot of base, rate, rounding, and integer kobo amounts
-- so future rule changes apply strictly to new payments.
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.commissions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  payment_id UUID NOT NULL UNIQUE REFERENCES public.payments(id) ON DELETE RESTRICT,
  referral_id UUID NOT NULL REFERENCES public.referrals(id) ON DELETE RESTRICT,
  referrer_user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  referred_user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  plan_code TEXT NOT NULL,
  currency VARCHAR(3) NOT NULL DEFAULT 'NGN',
  gross_amount_kobo BIGINT NOT NULL CHECK (gross_amount_kobo >= 0),
  processor_fee_kobo BIGINT NOT NULL DEFAULT 0 CHECK (processor_fee_kobo >= 0),
  net_amount_kobo BIGINT NOT NULL CHECK (net_amount_kobo >= 0),
  base_type TEXT NOT NULL CHECK (base_type IN ('gross', 'net')),
  base_amount_kobo BIGINT NOT NULL CHECK (base_amount_kobo >= 0),
  rate_bps INT NOT NULL CHECK (rate_bps >= 0 AND rate_bps <= 5000),
  commission_amount_kobo BIGINT NOT NULL CHECK (commission_amount_kobo >= 0),
  rounding_mode TEXT NOT NULL DEFAULT 'half_up'
    CHECK (rounding_mode IN ('half_up', 'floor')),
  payment_sequence INT NOT NULL DEFAULT 1 CHECK (payment_sequence >= 1),
  status TEXT NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'available', 'paid', 'reversed')),
  available_at TIMESTAMPTZ NOT NULL,
  payout_id UUID REFERENCES public.payouts(id) ON DELETE SET NULL,
  paid_at TIMESTAMPTZ,
  reversed_at TIMESTAMPTZ,
  reversal_reason TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_commissions_referrer_status
  ON public.commissions (referrer_user_id, status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_commissions_pending_available
  ON public.commissions (status, available_at)
  WHERE status = 'pending';
CREATE INDEX IF NOT EXISTS idx_commissions_payout
  ON public.commissions (payout_id)
  WHERE payout_id IS NOT NULL;

-- ------------------------------------------------------------------------------
-- 11. FRAUD FLAGS (NON-BLOCKING REVIEW SIGNALS FOR ADMIN)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.referral_fraud_flags (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  referral_id UUID REFERENCES public.referrals(id) ON DELETE CASCADE,
  referrer_user_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  referred_user_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  payment_id UUID REFERENCES public.payments(id) ON DELETE SET NULL,
  flag_type TEXT NOT NULL CHECK (flag_type IN (
    'ip_burst',
    'device_burst',
    'inactive_referred',
    'shared_payment_details',
    'payment_refunded',
    'manual_review'
  )),
  severity TEXT NOT NULL DEFAULT 'medium'
    CHECK (severity IN ('low', 'medium', 'high')),
  details JSONB NOT NULL DEFAULT '{}'::jsonb,
  status TEXT NOT NULL DEFAULT 'open'
    CHECK (status IN ('open', 'reviewed', 'dismissed', 'confirmed')),
  reviewed_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  reviewed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_referral_fraud_flags_status
  ON public.referral_fraud_flags (status, severity, created_at DESC);

-- ------------------------------------------------------------------------------
-- 12. ROW LEVEL SECURITY (RLS) POLICIES
-- ------------------------------------------------------------------------------
ALTER TABLE public.referral_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.referral_codes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ambassadors ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.referrals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.referral_rejections ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.commissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payouts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.referral_fraud_flags ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.referral_audit_log ENABLE ROW LEVEL SECURITY;

-- referral_settings: authenticated reads public rules; ONLY admin/service_role updates
DROP POLICY IF EXISTS "Read referral settings" ON public.referral_settings;
CREATE POLICY "Read referral settings"
  ON public.referral_settings FOR SELECT
  TO authenticated, service_role
  USING (true);

DROP POLICY IF EXISTS "Admin manages referral settings" ON public.referral_settings;
CREATE POLICY "Admin manages referral settings"
  ON public.referral_settings FOR ALL
  TO authenticated, service_role
  USING (public.is_referral_admin())
  WITH CHECK (public.is_referral_admin());

-- referral_codes: users view ONLY their own; admin/service_role manages all
DROP POLICY IF EXISTS "Users read own referral codes" ON public.referral_codes;
CREATE POLICY "Users read own referral codes"
  ON public.referral_codes FOR SELECT
  TO authenticated, service_role
  USING (auth.uid() = user_id OR public.is_referral_admin());

DROP POLICY IF EXISTS "Admin or server writes referral codes" ON public.referral_codes;
CREATE POLICY "Admin or server writes referral codes"
  ON public.referral_codes FOR ALL
  TO authenticated, service_role
  USING (public.is_referral_admin())
  WITH CHECK (public.is_referral_admin());

-- ambassadors: users read/apply/update own bank+donation fields; admin controls status/rate/vanity
DROP POLICY IF EXISTS "Users read own ambassador record" ON public.ambassadors;
CREATE POLICY "Users read own ambassador record"
  ON public.ambassadors FOR SELECT
  TO authenticated, service_role
  USING (auth.uid() = user_id OR public.is_referral_admin());

DROP POLICY IF EXISTS "Users apply as ambassador" ON public.ambassadors;
CREATE POLICY "Users apply as ambassador"
  ON public.ambassadors FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id AND status = 'pending');

DROP POLICY IF EXISTS "Users update own ambassador profile" ON public.ambassadors;
CREATE POLICY "Users update own ambassador profile"
  ON public.ambassadors FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Admin manages ambassadors" ON public.ambassadors;
CREATE POLICY "Admin manages ambassadors"
  ON public.ambassadors FOR ALL
  TO authenticated, service_role
  USING (public.is_referral_admin())
  WITH CHECK (public.is_referral_admin());

-- referrals: users see own attribution records (no PII stored); writes ONLY server/admin
DROP POLICY IF EXISTS "Users view own referrals" ON public.referrals;
CREATE POLICY "Users view own referrals"
  ON public.referrals FOR SELECT
  TO authenticated, service_role
  USING (
    auth.uid() = referrer_user_id
    OR auth.uid() = referred_user_id
    OR public.is_referral_admin()
  );

DROP POLICY IF EXISTS "Only server or admin writes referrals" ON public.referrals;
CREATE POLICY "Only server or admin writes referrals"
  ON public.referrals FOR ALL
  TO authenticated, service_role
  USING (auth.role() = 'service_role' OR public.is_referral_admin())
  WITH CHECK (auth.role() = 'service_role' OR public.is_referral_admin());

-- commissions: referrers read ONLY their own; writes STRICTLY service_role (server-only)
DROP POLICY IF EXISTS "Users read own commissions" ON public.commissions;
CREATE POLICY "Users read own commissions"
  ON public.commissions FOR SELECT
  TO authenticated, service_role
  USING (auth.uid() = referrer_user_id OR public.is_referral_admin());

DROP POLICY IF EXISTS "Only service_role writes commissions" ON public.commissions;
CREATE POLICY "Only service_role writes commissions"
  ON public.commissions FOR INSERT
  TO service_role
  WITH CHECK (true);

DROP POLICY IF EXISTS "Only service_role updates commissions" ON public.commissions;
CREATE POLICY "Only service_role updates commissions"
  ON public.commissions FOR UPDATE
  TO service_role
  USING (true)
  WITH CHECK (true);

-- payouts: ambassadors read ONLY their own; admin/service_role writes & marks paid
DROP POLICY IF EXISTS "Ambassadors read own payouts" ON public.payouts;
CREATE POLICY "Ambassadors read own payouts"
  ON public.payouts FOR SELECT
  TO authenticated, service_role
  USING (auth.uid() = ambassador_user_id OR public.is_referral_admin());

DROP POLICY IF EXISTS "Admin or service_role manages payouts" ON public.payouts;
CREATE POLICY "Admin or service_role manages payouts"
  ON public.payouts FOR ALL
  TO authenticated, service_role
  USING (auth.role() = 'service_role' OR public.is_referral_admin())
  WITH CHECK (auth.role() = 'service_role' OR public.is_referral_admin());

-- referral_rejections: admin/service_role only
DROP POLICY IF EXISTS "Admin only referral_rejections" ON public.referral_rejections;
CREATE POLICY "Admin only referral_rejections"
  ON public.referral_rejections FOR ALL
  TO authenticated, service_role
  USING (auth.role() = 'service_role' OR public.is_referral_admin())
  WITH CHECK (auth.role() = 'service_role' OR public.is_referral_admin());

-- referral_fraud_flags: admin/service_role only
DROP POLICY IF EXISTS "Admin only referral_fraud_flags" ON public.referral_fraud_flags;
CREATE POLICY "Admin only referral_fraud_flags"
  ON public.referral_fraud_flags FOR ALL
  TO authenticated, service_role
  USING (auth.role() = 'service_role' OR public.is_referral_admin())
  WITH CHECK (auth.role() = 'service_role' OR public.is_referral_admin());

-- referral_audit_log: admin/service_role read; append-only by service_role/admin
DROP POLICY IF EXISTS "Admin reads referral_audit_log" ON public.referral_audit_log;
CREATE POLICY "Admin reads referral_audit_log"
  ON public.referral_audit_log FOR SELECT
  TO authenticated, service_role
  USING (auth.role() = 'service_role' OR public.is_referral_admin());

DROP POLICY IF EXISTS "Server or admin appends referral_audit_log" ON public.referral_audit_log;
CREATE POLICY "Server or admin appends referral_audit_log"
  ON public.referral_audit_log FOR INSERT
  TO authenticated, service_role
  WITH CHECK (auth.role() = 'service_role' OR public.is_referral_admin());

-- ------------------------------------------------------------------------------
-- 13. PRIVACY-SAFE AMBASSADOR RPCs (NO EMAILS, NO PHONE NUMBERS, NO FULL NAMES)
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.mask_display_name(p_full_name TEXT)
RETURNS TEXT
LANGUAGE plpgsql
IMMUTABLE
AS $$
DECLARE
  cleaned TEXT;
  parts TEXT[];
  first_name TEXT;
  last_initial TEXT;
BEGIN
  cleaned := trim(COALESCE(p_full_name, ''));
  IF cleaned = '' THEN
    RETURN 'Member';
  END IF;
  parts := regexp_split_to_array(cleaned, '\s+');
  first_name := parts[1];
  IF array_length(parts, 1) >= 2 AND length(parts[2]) > 0 THEN
    last_initial := upper(substr(parts[2], 1, 1)) || '.';
    RETURN first_name || ' ' || last_initial;
  END IF;
  RETURN first_name;
END;
$$;

CREATE OR REPLACE FUNCTION public.get_my_referral_list(p_limit INT DEFAULT 50, p_offset INT DEFAULT 0)
RETURNS TABLE (
  referral_id UUID,
  display_label TEXT,
  signed_up_at TIMESTAMPTZ,
  has_paid BOOLEAN,
  first_paid_at TIMESTAMPTZ,
  commission_pending_kobo BIGINT,
  commission_available_kobo BIGINT,
  commission_paid_kobo BIGINT
)
LANGUAGE sql
SECURITY DEFINER
SET search_path = public, auth, pg_temp
AS $$
  SELECT
    r.id AS referral_id,
    public.mask_display_name(p.full_name) AS display_label,
    r.created_at AS signed_up_at,
    (r.first_paid_at IS NOT NULL) AS has_paid,
    r.first_paid_at,
    COALESCE(SUM(c.commission_amount_kobo) FILTER (WHERE c.status = 'pending'), 0)::BIGINT AS commission_pending_kobo,
    COALESCE(SUM(c.commission_amount_kobo) FILTER (WHERE c.status = 'available'), 0)::BIGINT AS commission_available_kobo,
    COALESCE(SUM(c.commission_amount_kobo) FILTER (WHERE c.status = 'paid'), 0)::BIGINT AS commission_paid_kobo
  FROM public.referrals r
  JOIN public.profiles p ON p.id = r.referred_user_id
  LEFT JOIN public.commissions c ON c.referral_id = r.id
  WHERE r.referrer_user_id = auth.uid()
  GROUP BY r.id, p.full_name, r.created_at, r.first_paid_at
  ORDER BY r.created_at DESC
  LIMIT LEAST(GREATEST(p_limit, 1), 100)
  OFFSET GREATEST(p_offset, 0);
$$;

REVOKE ALL ON FUNCTION public.get_my_referral_list(INT, INT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_my_referral_list(INT, INT) TO authenticated;

CREATE OR REPLACE FUNCTION public.get_branch_leaderboard()
RETURNS TABLE (
  organization_name TEXT,
  branch_code TEXT,
  signup_count BIGINT,
  paying_count BIGINT,
  total_earned_kobo BIGINT
)
LANGUAGE sql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT
    COALESCE(a.organization_name, 'General') AS organization_name,
    COALESCE(a.branch_code, 'GENERAL') AS branch_code,
    COUNT(DISTINCT r.id)::BIGINT AS signup_count,
    COUNT(DISTINCT r.id) FILTER (WHERE r.first_paid_at IS NOT NULL)::BIGINT AS paying_count,
    COALESCE(SUM(c.commission_amount_kobo) FILTER (WHERE c.status IN ('pending', 'available', 'paid')), 0)::BIGINT AS total_earned_kobo
  FROM public.ambassadors a
  LEFT JOIN public.referrals r ON r.referrer_user_id = a.user_id
  LEFT JOIN public.commissions c ON c.referral_id = r.id
  WHERE a.status = 'approved'
    AND a.branch_code IS NOT NULL
    AND EXISTS (SELECT 1 FROM public.referral_settings WHERE id = 1 AND referrals_enabled = true)
  GROUP BY COALESCE(a.organization_name, 'General'), COALESCE(a.branch_code, 'GENERAL')
  ORDER BY paying_count DESC, signup_count DESC
  LIMIT 50;
$$;

REVOKE ALL ON FUNCTION public.get_branch_leaderboard() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_branch_leaderboard() TO authenticated;

-- Helper: returns public-facing referral feature flag + non-sensitive rule summary
CREATE OR REPLACE FUNCTION public.get_public_referral_config()
RETURNS JSONB
LANGUAGE sql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT jsonb_build_object(
    'referrals_enabled', s.referrals_enabled,
    'commission_rate_bps', s.commission_rate_bps,
    'commission_base', s.commission_base,
    'commission_mode', s.commission_mode,
    'commission_months', s.commission_months,
    'hold_days', s.hold_days,
    'min_payout_kobo', s.min_payout_kobo,
    'referred_user_reward_days', s.referred_user_reward_days,
    'late_code_window_days', s.late_code_window_days,
    'payout_fee_payer', s.payout_fee_payer
  )
  FROM public.referral_settings s
  WHERE s.id = 1;
$$;

GRANT EXECUTE ON FUNCTION public.get_public_referral_config() TO anon, authenticated, service_role;

-- ------------------------------------------------------------------------------
-- PHASE 1 DONE. Phase 3 atomic commission RPC will be added in a separate
-- migration once commission rules are confirmed by the owner.
-- ------------------------------------------------------------------------------
