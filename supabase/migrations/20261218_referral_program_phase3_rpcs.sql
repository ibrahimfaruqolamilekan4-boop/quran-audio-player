-- ==============================================================================
-- NOORAYA PHASE 3: ATOMIC COMMISSION, REVERSAL, HOLD RELEASE & PAYOUT RPCs
-- Safe to run repeatedly (idempotent). Run AFTER Phase 1 migration.
-- ==============================================================================
-- Guarantees:
--   1. Payment success + Premium stacking + first-payment bonus days +
--      idempotent commission creation all execute inside ONE atomic transaction
--      protected by SELECT ... FOR UPDATE on public.payments.
--   2. Duplicate webhooks or racing verify/poll requests NEVER double-grant
--      Premium days or create two commissions for the same payment.
--   3. Exact INTEGER KOBO math (BIGINT) & integer basis points (INT). Zero float.
--   4. Commission snapshots rate/base/rounding at payment time so future rule
--      changes affect ONLY new payments.
--   5. Refunds/chargebacks automatically reverse pending/available commissions
--      and flag paid commissions for manual review.
-- ==============================================================================

-- ------------------------------------------------------------------------------
-- 1. EXACT INTEGER KOBO COMMISSION CALCULATOR
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.calculate_commission_kobo(
  p_base_kobo BIGINT,
  p_rate_bps INT,
  p_rounding_mode TEXT DEFAULT 'half_up'
)
RETURNS BIGINT
LANGUAGE plpgsql
IMMUTABLE
AS $$
DECLARE
  numerator NUMERIC;
BEGIN
  IF p_base_kobo <= 0 OR p_rate_bps <= 0 THEN
    RETURN 0;
  END IF;

  -- Perform exact arithmetic via integer division without floating-point error
  numerator := p_base_kobo::NUMERIC * p_rate_bps::NUMERIC;
  IF p_rounding_mode = 'floor' THEN
    RETURN floor(numerator / 10000)::BIGINT;
  ELSE
    -- half_up rounding to nearest kobo
    RETURN floor((numerator + 5000) / 10000)::BIGINT;
  END IF;
END;
$$;

-- ------------------------------------------------------------------------------
-- 2. NIGERIAN BANK TRANSFER PAYOUT FEE (FLUTTERWAVE TIERS, IN KOBO)
--   <= ₦5,000  -> ₦10 (1000 kobo)
--   <= ₦50,000 -> ₦25 (2500 kobo)
--   >  ₦50,000 -> ₦50 (5000 kobo)
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.calculate_ng_transfer_fee_kobo(p_amount_kobo BIGINT)
RETURNS BIGINT
LANGUAGE plpgsql
IMMUTABLE
AS $$
BEGIN
  IF p_amount_kobo <= 0 THEN
    RETURN 0;
  ELSIF p_amount_kobo <= 500000 THEN
    RETURN 1000;
  ELSIF p_amount_kobo <= 5000000 THEN
    RETURN 2500;
  ELSE
    RETURN 5000;
  END IF;
END;
$$;

-- ------------------------------------------------------------------------------
-- 3. ATOMIC VERIFIED PAYMENT + PREMIUM STACKING + COMMISSION CREATION
-- Callable ONLY by service_role (backend server after Flutterwave verification).
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.process_verified_payment_and_commission(
  p_tx_ref TEXT,
  p_final_status TEXT,
  p_flw_id TEXT,
  p_flw_ref TEXT,
  p_amount_paid_kobo BIGINT,
  p_app_fee_kobo BIGINT DEFAULT NULL,
  p_amount_settled_kobo BIGINT DEFAULT NULL,
  p_flw_payment_type TEXT DEFAULT NULL,
  p_payment_fingerprint_hash TEXT DEFAULT NULL,
  p_duration_days INT DEFAULT 30,
  p_verified_by_flw_api BOOLEAN DEFAULT false,
  p_metadata JSONB DEFAULT '{}'::jsonb
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_payment public.payments%ROWTYPE;
  v_settings public.referral_settings%ROWTYPE;
  v_referral public.referrals%ROWTYPE;
  v_ambassador public.ambassadors%ROWTYPE;
  v_profile public.profiles%ROWTYPE;
  v_base_expiry TIMESTAMPTZ;
  v_new_expiry TIMESTAMPTZ;
  v_bonus_days INT := 0;
  v_total_days INT;
  v_fee_kobo BIGINT;
  v_net_kobo BIGINT;
  v_base_kobo BIGINT;
  v_rate_bps INT;
  v_commission_kobo BIGINT;
  v_payment_seq INT := 1;
  v_is_first_paid BOOLEAN := false;
  v_has_referral BOOLEAN := false;
  v_eligible BOOLEAN := false;
  v_commission_id UUID := NULL;
  v_skip_reason TEXT := NULL;
  v_available_at TIMESTAMPTZ;
  v_now TIMESTAMPTZ := now();
  v_recent_ip_count INT := 0;
  v_recent_dev_count INT := 0;
  v_shared_fp_exists BOOLEAN := false;
  v_is_inactive BOOLEAN := false;
BEGIN
  -- Strict guard: only server-side service_role may execute
  IF auth.role() <> 'service_role' THEN
    RAISE EXCEPTION 'Forbidden: service_role required';
  END IF;

  IF p_final_status NOT IN ('successful', 'overpaid') THEN
    RAISE EXCEPTION 'Invalid final payment status: %', p_final_status;
  END IF;

  -- Lock the payment row to prevent concurrent webhook + verify/poll races
  SELECT * INTO v_payment
  FROM public.payments
  WHERE tx_ref = p_tx_ref
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object(
      'ok', false,
      'error', 'payment_not_found'
    );
  END IF;

  -- Idempotency: if already processed, return current state without double-granting
  IF v_payment.status IN ('successful', 'overpaid') THEN
    SELECT * INTO v_profile FROM public.profiles WHERE id = v_payment.user_id;
    RETURN jsonb_build_object(
      'ok', true,
      'already_processed', true,
      'payment_id', v_payment.id,
      'is_premium', COALESCE(v_profile.is_premium, false),
      'expires_at', v_profile.premium_expires_at,
      'commission_created', false,
      'skip_reason', 'already_processed'
    );
  END IF;

  -- Load singleton referral settings
  SELECT * INTO v_settings FROM public.referral_settings WHERE id = 1;

  -- Compute integer kobo fee & net settlement (prefer real Flutterwave figures)
  IF p_app_fee_kobo IS NOT NULL AND p_app_fee_kobo >= 0 THEN
    v_fee_kobo := p_app_fee_kobo;
  ELSIF p_amount_settled_kobo IS NOT NULL AND p_amount_settled_kobo >= 0 AND p_amount_settled_kobo <= p_amount_paid_kobo THEN
    v_fee_kobo := p_amount_paid_kobo - p_amount_settled_kobo;
  ELSE
    -- Fallback formula: fee = gross * fee_bps / 10000, VAT = fee * vat_bps / 10000
    v_fee_kobo :=
      floor((p_amount_paid_kobo::NUMERIC * COALESCE(v_settings.default_flw_fee_bps, 200) + 5000) / 10000)::BIGINT;
    v_fee_kobo := v_fee_kobo +
      floor((v_fee_kobo::NUMERIC * COALESCE(v_settings.default_vat_bps, 750) + 5000) / 10000)::BIGINT;
  END IF;

  IF p_amount_settled_kobo IS NOT NULL AND p_amount_settled_kobo >= 0 AND p_amount_settled_kobo <= p_amount_paid_kobo THEN
    v_net_kobo := p_amount_settled_kobo;
  ELSE
    v_net_kobo := GREATEST(0, p_amount_paid_kobo - v_fee_kobo);
  END IF;

  -- Update payment row atomically
  UPDATE public.payments
  SET
    status = p_final_status,
    flw_id = COALESCE(NULLIF(p_flw_id, ''), flw_id),
    flw_ref = COALESCE(NULLIF(p_flw_ref, ''), flw_ref),
    amount_paid = (p_amount_paid_kobo::NUMERIC / 100.0),
    app_fee_kobo = v_fee_kobo,
    amount_settled_kobo = CASE
      WHEN p_amount_settled_kobo IS NOT NULL AND p_amount_settled_kobo >= 0
        THEN LEAST(p_amount_settled_kobo, p_amount_paid_kobo)
      ELSE NULL
    END,
    net_amount_kobo = v_net_kobo,
    flw_payment_type = COALESCE(p_flw_payment_type, flw_payment_type),
    payment_fingerprint_hash = COALESCE(p_payment_fingerprint_hash, payment_fingerprint_hash),
    paid_at = v_now,
    metadata = COALESCE(metadata, '{}'::jsonb) || COALESCE(p_metadata, '{}'::jsonb)
  WHERE id = v_payment.id;

  -- Check if user has a locked referral record
  SELECT * INTO v_referral
  FROM public.referrals
  WHERE referred_user_id = v_payment.user_id
  FOR UPDATE;

  v_has_referral := FOUND;

  IF v_has_referral AND v_referral.first_paid_at IS NULL THEN
    v_is_first_paid := true;
    IF COALESCE(v_settings.referrals_enabled, false) THEN
      v_bonus_days := GREATEST(0, COALESCE(v_settings.referred_user_reward_days, 0));
    END IF;
  END IF;

  -- Stack Premium duration on public.profiles
  SELECT * INTO v_profile FROM public.profiles WHERE id = v_payment.user_id FOR UPDATE;
  v_base_expiry := GREATEST(v_now, COALESCE(v_profile.premium_expires_at, v_now));
  v_total_days := GREATEST(1, COALESCE(p_duration_days, 30)) + v_bonus_days;
  v_new_expiry := v_base_expiry + (v_total_days || ' days')::INTERVAL;

  UPDATE public.profiles
  SET
    is_premium = true,
    premium_expires_at = v_new_expiry,
    subscription_plan = v_payment.plan_code,
    flw_transaction_id = COALESCE(NULLIF(p_flw_id, ''), flw_transaction_id)
  WHERE id = v_payment.user_id;

  -- Determine referral commission eligibility (NEVER create commissions for unverified payments!)
  IF NOT v_has_referral THEN
    v_skip_reason := 'no_referral';
  ELSIF NOT COALESCE(p_verified_by_flw_api, false) THEN
    v_skip_reason := 'payment_not_api_verified';
  ELSIF NOT COALESCE(v_settings.referrals_enabled, false) THEN
    v_skip_reason := 'referrals_disabled';
  ELSE
    -- Check ambassador suspension status (suspended ambassadors earn zero new commissions)
    SELECT * INTO v_ambassador
    FROM public.ambassadors
    WHERE user_id = v_referral.referrer_user_id;

    IF FOUND AND v_ambassador.status = 'suspended' THEN
      v_skip_reason := 'ambassador_suspended';
      INSERT INTO public.referral_audit_log (
        actor_role, action, entity_type, entity_id, new_values, reason
      ) VALUES (
        'system', 'commission_skipped', 'payment', v_payment.id::text,
        jsonb_build_object('referrer_user_id', v_referral.referrer_user_id),
        'ambassador_suspended'
      );
    ELSE
      -- Count how many prior commissions exist for this referral
      SELECT COUNT(*) + 1 INTO v_payment_seq
      FROM public.commissions
      WHERE referral_id = v_referral.id;

      -- Update referral's first_paid_at & commission window on first paid conversion
      IF v_referral.first_paid_at IS NULL THEN
        UPDATE public.referrals
        SET
          first_paid_at = v_now,
          first_payment_id = v_payment.id,
          reward_days_granted = v_bonus_days,
          commission_window_ends_at = CASE
            WHEN v_settings.commission_mode = 'months'
              THEN v_now + (v_settings.commission_months || ' months')::INTERVAL
            ELSE NULL
          END
        WHERE id = v_referral.id
        RETURNING * INTO v_referral;
      END IF;

      -- Evaluate commission mode
      IF v_settings.commission_mode = 'first_payment' THEN
        v_eligible := (v_payment_seq = 1);
        IF NOT v_eligible THEN v_skip_reason := 'first_payment_only'; END IF;
      ELSIF v_settings.commission_mode = 'months' THEN
        v_eligible := (
          v_referral.commission_window_ends_at IS NULL
          OR v_now <= v_referral.commission_window_ends_at
        );
        IF NOT v_eligible THEN v_skip_reason := 'commission_window_expired'; END IF;
      ELSE
        -- 'lifetime'
        v_eligible := true;
      END IF;

      IF v_eligible THEN
        -- Base: gross or net received after processor fees
        IF v_settings.commission_base = 'gross' THEN
          v_base_kobo := p_amount_paid_kobo;
        ELSE
          v_base_kobo := v_net_kobo;
        END IF;

        -- Rate: per-ambassador override takes priority if approved & set
        IF v_ambassador.id IS NOT NULL
           AND v_ambassador.status = 'approved'
           AND v_ambassador.commission_rate_bps_override IS NOT NULL THEN
          v_rate_bps := v_ambassador.commission_rate_bps_override;
        ELSE
          v_rate_bps := v_settings.commission_rate_bps;
        END IF;

        v_commission_kobo := public.calculate_commission_kobo(
          v_base_kobo,
          v_rate_bps,
          v_settings.rounding_mode
        );

        v_available_at := v_now + (GREATEST(0, v_settings.hold_days) || ' days')::INTERVAL;

        INSERT INTO public.commissions (
          payment_id,
          referral_id,
          referrer_user_id,
          referred_user_id,
          plan_code,
          currency,
          gross_amount_kobo,
          processor_fee_kobo,
          net_amount_kobo,
          base_type,
          base_amount_kobo,
          rate_bps,
          commission_amount_kobo,
          rounding_mode,
          payment_sequence,
          status,
          available_at
        ) VALUES (
          v_payment.id,
          v_referral.id,
          v_referral.referrer_user_id,
          v_referral.referred_user_id,
          v_payment.plan_code,
          COALESCE(v_payment.currency, 'NGN'),
          p_amount_paid_kobo,
          v_fee_kobo,
          v_net_kobo,
          v_settings.commission_base,
          v_base_kobo,
          v_rate_bps,
          v_commission_kobo,
          v_settings.rounding_mode,
          v_payment_seq,
          CASE WHEN v_settings.hold_days = 0 THEN 'available' ELSE 'pending' END,
          v_available_at
        )
        ON CONFLICT (payment_id) DO NOTHING
        RETURNING id INTO v_commission_id;

        -- Non-blocking Fraud Checks (flag for admin review without blocking honest users)
        IF v_commission_id IS NOT NULL THEN
          -- 1. IP signup burst (>= 4 referrals from same IP hash in 24h)
          IF v_referral.ip_hash IS NOT NULL THEN
            SELECT COUNT(*) INTO v_recent_ip_count
            FROM public.referrals
            WHERE ip_hash = v_referral.ip_hash
              AND created_at >= v_now - INTERVAL '24 hours';

            IF v_recent_ip_count >= 4 THEN
              INSERT INTO public.referral_fraud_flags (
                referral_id, referrer_user_id, referred_user_id, payment_id,
                flag_type, severity, details
              ) VALUES (
                v_referral.id, v_referral.referrer_user_id, v_referral.referred_user_id, v_payment.id,
                'ip_burst', 'medium',
                jsonb_build_object('count_24h', v_recent_ip_count)
              );
            END IF;
          END IF;

          -- 2. Device signup burst (>= 3 referrals from same device hash in 7d)
          IF v_referral.device_fingerprint_hash IS NOT NULL THEN
            SELECT COUNT(*) INTO v_recent_dev_count
            FROM public.referrals
            WHERE device_fingerprint_hash = v_referral.device_fingerprint_hash
              AND created_at >= v_now - INTERVAL '7 days';

            IF v_recent_dev_count >= 3 THEN
              INSERT INTO public.referral_fraud_flags (
                referral_id, referrer_user_id, referred_user_id, payment_id,
                flag_type, severity, details
              ) VALUES (
                v_referral.id, v_referral.referrer_user_id, v_referral.referred_user_id, v_payment.id,
                'device_burst', 'high',
                jsonb_build_object('count_7d', v_recent_dev_count)
              );
            END IF;
          END IF;

          -- 3. Referrer & referred sharing payment instrument fingerprint
          IF p_payment_fingerprint_hash IS NOT NULL THEN
            SELECT EXISTS (
              SELECT 1 FROM public.payments
              WHERE user_id = v_referral.referrer_user_id
                AND payment_fingerprint_hash = p_payment_fingerprint_hash
            ) INTO v_shared_fp_exists;

            IF v_shared_fp_exists THEN
              INSERT INTO public.referral_fraud_flags (
                referral_id, referrer_user_id, referred_user_id, payment_id,
                flag_type, severity, details
              ) VALUES (
                v_referral.id, v_referral.referrer_user_id, v_referral.referred_user_id, v_payment.id,
                'shared_payment_details', 'high',
                jsonb_build_object('note', 'Referrer and referred account used matching payment fingerprint')
              );
            END IF;
          END IF;

          -- 4. Referred account never returned / minimal activity since signup
          IF v_profile.last_seen_at IS NOT NULL
             AND v_profile.created_at IS NOT NULL
             AND v_now - v_profile.created_at > INTERVAL '2 days'
             AND v_profile.last_seen_at <= v_profile.created_at + INTERVAL '10 minutes' THEN
            v_is_inactive := true;
            INSERT INTO public.referral_fraud_flags (
              referral_id, referrer_user_id, referred_user_id, payment_id,
              flag_type, severity, details
            ) VALUES (
              v_referral.id, v_referral.referrer_user_id, v_referral.referred_user_id, v_payment.id,
              'inactive_referred', 'low',
              jsonb_build_object('created_at', v_profile.created_at, 'last_seen_at', v_profile.last_seen_at)
            );
          END IF;

          INSERT INTO public.referral_audit_log (
            actor_role, action, entity_type, entity_id, new_values
          ) VALUES (
            'system', 'commission_created', 'commission', v_commission_id::text,
            jsonb_build_object(
              'payment_id', v_payment.id,
              'commission_amount_kobo', v_commission_kobo,
              'base_type', v_settings.commission_base,
              'base_amount_kobo', v_base_kobo,
              'rate_bps', v_rate_bps,
              'payment_sequence', v_payment_seq
            )
          );
        END IF;
      END IF;
    END IF;
  END IF;

  RETURN jsonb_build_object(
    'ok', true,
    'already_processed', false,
    'payment_id', v_payment.id,
    'is_premium', true,
    'expires_at', v_new_expiry,
    'bonus_days_granted', v_bonus_days,
    'commission_created', (v_commission_id IS NOT NULL),
    'commission_id', v_commission_id,
    'commission_amount_kobo', COALESCE(v_commission_kobo, 0),
    'skip_reason', v_skip_reason
  );
END;
$$;

REVOKE ALL ON FUNCTION public.process_verified_payment_and_commission(TEXT, TEXT, TEXT, TEXT, BIGINT, BIGINT, BIGINT, TEXT, TEXT, INT, BOOLEAN, JSONB) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.process_verified_payment_and_commission(TEXT, TEXT, TEXT, TEXT, BIGINT, BIGINT, BIGINT, TEXT, TEXT, INT, BOOLEAN, JSONB) TO service_role;

-- ------------------------------------------------------------------------------
-- 4. AUTOMATIC COMMISSION REVERSAL ON REFUND / CHARGEBACK
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.reverse_payment_commission(
  p_payment_id UUID,
  p_new_payment_status TEXT DEFAULT 'refunded',
  p_reason TEXT DEFAULT 'payment_refunded'
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_comm public.commissions%ROWTYPE;
  v_payout public.payouts%ROWTYPE;
  v_settings public.referral_settings%ROWTYPE;
  v_comm_found BOOLEAN := false;
  v_reversed BOOLEAN := false;
  v_remaining_kobo BIGINT := 0;
  v_new_fee_kobo BIGINT := 0;
  v_new_net_kobo BIGINT := 0;
BEGIN
  IF auth.role() <> 'service_role' AND NOT public.is_referral_admin() THEN
    RAISE EXCEPTION 'Forbidden';
  END IF;

  IF p_new_payment_status NOT IN ('refunded', 'chargeback', 'failed') THEN
    p_new_payment_status := 'refunded';
  END IF;

  UPDATE public.payments
  SET
    status = p_new_payment_status,
    refunded_at = now(),
    refund_reason = p_reason
  WHERE id = p_payment_id;

  SELECT * INTO v_comm
  FROM public.commissions
  WHERE payment_id = p_payment_id
  FOR UPDATE;

  v_comm_found := FOUND;

  IF v_comm_found THEN
    IF v_comm.status IN ('pending', 'available') THEN
      UPDATE public.commissions
      SET
        status = 'reversed',
        payout_id = NULL,
        reversed_at = now(),
        reversal_reason = p_reason,
        updated_at = now()
      WHERE id = v_comm.id;
      v_reversed := true;

      IF v_comm.payout_id IS NOT NULL THEN
        SELECT * INTO v_payout
        FROM public.payouts
        WHERE id = v_comm.payout_id
        FOR UPDATE;

        IF FOUND AND v_payout.status IN ('requested', 'approved') THEN
          SELECT * INTO v_settings FROM public.referral_settings WHERE id = 1;

          SELECT COALESCE(SUM(commission_amount_kobo), 0)::BIGINT INTO v_remaining_kobo
          FROM public.commissions
          WHERE payout_id = v_payout.id
            AND status = 'available';

          IF v_remaining_kobo <= 0 OR v_remaining_kobo < COALESCE(v_settings.min_payout_kobo, 100000) THEN
            UPDATE public.commissions
            SET payout_id = NULL, updated_at = now()
            WHERE payout_id = v_payout.id AND status = 'available';

            UPDATE public.payouts
            SET
              status = 'rejected',
              admin_notes = trim(both ' ' from COALESCE(admin_notes || ' | ', '') || 'Auto-rejected: linked commission reversed (' || p_reason || ')'),
              updated_at = now()
            WHERE id = v_payout.id;
          ELSE
            v_new_fee_kobo := CASE
              WHEN v_payout.is_donation THEN 0
              ELSE public.calculate_ng_transfer_fee_kobo(v_remaining_kobo)
            END;
            v_new_net_kobo := CASE
              WHEN COALESCE(v_settings.payout_fee_payer, 'ambassador') = 'platform' THEN v_remaining_kobo
              ELSE GREATEST(0, v_remaining_kobo - v_new_fee_kobo)
            END;

            UPDATE public.payouts
            SET
              amount_kobo = v_remaining_kobo,
              transfer_fee_kobo = v_new_fee_kobo,
              net_payout_kobo = v_new_net_kobo,
              admin_notes = trim(both ' ' from COALESCE(admin_notes || ' | ', '') || 'Recalculated after commission reversal'),
              updated_at = now()
            WHERE id = v_payout.id;
          END IF;
        END IF;
      END IF;
    END IF;

    -- Always raise a fraud/review flag (critical if commission was already paid out)
    INSERT INTO public.referral_fraud_flags (
      referral_id, referrer_user_id, referred_user_id, payment_id,
      flag_type, severity, details
    ) VALUES (
      v_comm.referral_id, v_comm.referrer_user_id, v_comm.referred_user_id, p_payment_id,
      'payment_refunded',
      CASE WHEN v_comm.status = 'paid' THEN 'high' ELSE 'medium' END,
      jsonb_build_object(
        'previous_commission_status', v_comm.status,
        'previous_payout_id', v_comm.payout_id,
        'auto_reversed', v_reversed,
        'reason', p_reason
      )
    );

    INSERT INTO public.referral_audit_log (
      actor_user_id, actor_role, action, entity_type, entity_id, old_values, new_values, reason
    ) VALUES (
      auth.uid(),
      COALESCE(auth.role(), 'system'),
      'commission_reversed',
      'commission',
      v_comm.id::text,
      jsonb_build_object('status', v_comm.status, 'payout_id', v_comm.payout_id),
      jsonb_build_object('status', CASE WHEN v_reversed THEN 'reversed' ELSE v_comm.status END, 'payment_status', p_new_payment_status),
      p_reason
    );
  END IF;

  RETURN jsonb_build_object(
    'ok', true,
    'commission_found', v_comm_found,
    'reversed', v_reversed
  );
END;
$$;

REVOKE ALL ON FUNCTION public.reverse_payment_commission(UUID, TEXT, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.reverse_payment_commission(UUID, TEXT, TEXT) TO service_role, authenticated;

-- ------------------------------------------------------------------------------
-- 5. RELEASE MATURED COMMISSIONS (pending -> available when hold expires)
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.release_matured_commissions()
RETURNS INT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_count INT := 0;
BEGIN
  IF auth.role() <> 'service_role' AND NOT public.is_referral_admin() THEN
    RAISE EXCEPTION 'Forbidden';
  END IF;

  UPDATE public.commissions
  SET status = 'available', updated_at = now()
  WHERE status = 'pending'
    AND available_at <= now();

  GET DIAGNOSTICS v_count = ROW_COUNT;

  IF v_count > 0 THEN
    INSERT INTO public.referral_audit_log (
      actor_user_id, actor_role, action, entity_type, new_values
    ) VALUES (
      auth.uid(),
      COALESCE(auth.role(), 'system'),
      'matured_commissions_released',
      'commissions',
      jsonb_build_object('released_count', v_count)
    );
  END IF;

  RETURN v_count;
END;
$$;

REVOKE ALL ON FUNCTION public.release_matured_commissions() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.release_matured_commissions() TO service_role, authenticated;

-- ------------------------------------------------------------------------------
-- 6. ATOMIC AMBASSADOR PAYOUT REQUEST
-- Locks available unassigned commissions >= min_payout_kobo into a payout row.
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.request_ambassador_payout(
  p_user_id UUID,
  p_is_donation BOOLEAN DEFAULT false,
  p_donation_target TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_settings public.referral_settings%ROWTYPE;
  v_amb public.ambassadors%ROWTYPE;
  v_total_kobo BIGINT := 0;
  v_fee_kobo BIGINT := 0;
  v_net_kobo BIGINT := 0;
  v_payout_id UUID;
BEGIN
  IF auth.role() <> 'service_role' THEN
    RAISE EXCEPTION 'Forbidden: service_role required';
  END IF;

  SELECT * INTO v_settings FROM public.referral_settings WHERE id = 1;
  IF NOT COALESCE(v_settings.referrals_enabled, false) THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Referrals program is currently paused.');
  END IF;

  SELECT * INTO v_amb FROM public.ambassadors WHERE user_id = p_user_id;
  IF FOUND AND v_amb.status = 'suspended' THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Your ambassador account is suspended. Contact support.');
  END IF;

  IF NOT p_is_donation AND (
    v_amb.id IS NULL OR v_amb.payout_account_number IS NULL OR v_amb.payout_bank_name IS NULL
  ) THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Please save your bank account details before requesting a payout.');
  END IF;

  -- Lock eligible available commissions (PostgreSQL disallows FOR UPDATE with aggregate SUM)
  PERFORM 1
  FROM public.commissions
  WHERE referrer_user_id = p_user_id
    AND status = 'available'
    AND payout_id IS NULL
  FOR UPDATE;

  SELECT COALESCE(SUM(commission_amount_kobo), 0)::BIGINT INTO v_total_kobo
  FROM public.commissions
  WHERE referrer_user_id = p_user_id
    AND status = 'available'
    AND payout_id IS NULL;

  IF v_total_kobo < v_settings.min_payout_kobo THEN
    RETURN jsonb_build_object(
      'ok', false,
      'error', format('Minimum payout is ₦%s. Your available balance is ₦%s.',
        round(v_settings.min_payout_kobo / 100.0, 2),
        round(v_total_kobo / 100.0, 2))
    );
  END IF;

  v_fee_kobo := CASE
    WHEN p_is_donation THEN 0
    ELSE public.calculate_ng_transfer_fee_kobo(v_total_kobo)
  END;

  v_net_kobo := CASE
    WHEN v_settings.payout_fee_payer = 'platform' THEN v_total_kobo
    ELSE GREATEST(0, v_total_kobo - v_fee_kobo)
  END;

  INSERT INTO public.payouts (
    ambassador_user_id,
    amount_kobo,
    transfer_fee_kobo,
    net_payout_kobo,
    currency,
    status,
    is_donation,
    donation_target,
    bank_code,
    bank_name,
    account_number,
    account_name
  ) VALUES (
    p_user_id,
    v_total_kobo,
    v_fee_kobo,
    v_net_kobo,
    'NGN',
    'requested',
    COALESCE(p_is_donation, false),
    CASE WHEN p_is_donation THEN COALESCE(NULLIF(trim(p_donation_target), ''), v_amb.donation_target, 'Branch / Charity') ELSE NULL END,
    CASE WHEN p_is_donation THEN NULL ELSE v_amb.payout_bank_code END,
    CASE WHEN p_is_donation THEN NULL ELSE v_amb.payout_bank_name END,
    CASE WHEN p_is_donation THEN NULL ELSE v_amb.payout_account_number END,
    CASE WHEN p_is_donation THEN NULL ELSE v_amb.payout_account_name END
  )
  RETURNING id INTO v_payout_id;

  -- Attach commissions to this payout request so they cannot be double-requested
  UPDATE public.commissions
  SET payout_id = v_payout_id, updated_at = now()
  WHERE referrer_user_id = p_user_id
    AND status = 'available'
    AND payout_id IS NULL;

  INSERT INTO public.referral_audit_log (
    actor_user_id, actor_role, action, entity_type, entity_id, new_values
  ) VALUES (
    p_user_id, 'user', 'payout_requested', 'payout', v_payout_id::text,
    jsonb_build_object(
      'amount_kobo', v_total_kobo,
      'transfer_fee_kobo', v_fee_kobo,
      'net_payout_kobo', v_net_kobo,
      'is_donation', p_is_donation
    )
  );

  RETURN jsonb_build_object(
    'ok', true,
    'payout_id', v_payout_id,
    'amount_kobo', v_total_kobo,
    'transfer_fee_kobo', v_fee_kobo,
    'net_payout_kobo', v_net_kobo
  );
END;
$$;

REVOKE ALL ON FUNCTION public.request_ambassador_payout(UUID, BOOLEAN, TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.request_ambassador_payout(UUID, BOOLEAN, TEXT) TO service_role;
