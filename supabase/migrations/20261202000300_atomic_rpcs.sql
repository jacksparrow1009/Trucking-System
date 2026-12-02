-- Migration 0003: Atomic, concurrency-safe, idempotent RPCs for core transport & ledger operations.

-- 1. Create a new transport office and assign the caller as Owner
CREATE OR REPLACE FUNCTION public.create_office_with_owner(
  p_name TEXT,
  p_adda_location TEXT DEFAULT 'Maripur Truck Adda, Karachi',
  p_phone TEXT DEFAULT NULL,
  p_address TEXT DEFAULT NULL,
  p_bilty_prefix TEXT DEFAULT 'BLT',
  p_initial_opening_cash_paisa BIGINT DEFAULT 0,
  p_owner_name TEXT DEFAULT 'Owner'
)
RETURNS public.offices
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id UUID := auth.uid();
  v_email TEXT := COALESCE(auth.jwt() ->> 'email', '');
  v_office public.offices;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  INSERT INTO public.offices (
    name,
    adda_location,
    phone,
    address,
    bilty_prefix,
    initial_opening_cash_paisa
  )
  VALUES (
    trim(p_name),
    COALESCE(NULLIF(trim(p_adda_location), ''), 'Maripur Truck Adda, Karachi'),
    NULLIF(trim(p_phone), ''),
    NULLIF(trim(p_address), ''),
    upper(COALESCE(NULLIF(trim(p_bilty_prefix), ''), 'BLT')),
    COALESCE(p_initial_opening_cash_paisa, 0)
  )
  RETURNING * INTO v_office;

  INSERT INTO public.office_sequences (office_id) VALUES (v_office.id);

  INSERT INTO public.office_memberships (office_id, user_id, full_name, email, role, status)
  VALUES (v_office.id, v_user_id, COALESCE(NULLIF(trim(p_owner_name), ''), 'Owner'), v_email, 'owner', 'active');

  RETURN v_office;
END;
$$;

-- 2. Accept an invitation by token (matching authenticated user's email)
CREATE OR REPLACE FUNCTION public.accept_office_invitation(
  p_token UUID,
  p_full_name TEXT
)
RETURNS public.office_memberships
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id UUID := auth.uid();
  v_email TEXT := lower(COALESCE(auth.jwt() ->> 'email', ''));
  v_inv public.office_invitations;
  v_membership public.office_memberships;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  SELECT *
    INTO v_inv
    FROM public.office_invitations
   WHERE token = p_token
     AND accepted_at IS NULL
     AND expires_at > now()
   FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Invitation is invalid or expired';
  END IF;

  IF lower(v_inv.email) <> v_email THEN
    RAISE EXCEPTION 'This invitation was issued for %, not %', v_inv.email, v_email;
  END IF;

  INSERT INTO public.office_memberships (office_id, user_id, full_name, email, role, status)
  VALUES (
    v_inv.office_id,
    v_user_id,
    COALESCE(NULLIF(trim(p_full_name), ''), NULLIF(trim(v_inv.full_name), ''), v_email),
    v_email,
    v_inv.role,
    'active'
  )
  ON CONFLICT (office_id, user_id) DO UPDATE
    SET role = EXCLUDED.role,
        status = 'active',
        full_name = EXCLUDED.full_name
  RETURNING * INTO v_membership;

  UPDATE public.office_invitations
     SET accepted_at = now()
   WHERE id = v_inv.id;

  RETURN v_membership;
END;
$$;

-- 3. Create Bilty atomically (concurrency-safe unique bilty_number + idempotent retry)
CREATE OR REPLACE FUNCTION public.create_bilty_atomic(
  p_office_id UUID,
  p_idempotency_key UUID,
  p_booking_date DATE,
  p_sender_party_id UUID,
  p_receiver_party_id UUID,
  p_payer_party_id UUID,
  p_payer_role TEXT,
  p_origin TEXT,
  p_destination TEXT,
  p_goods_description TEXT,
  p_package_count INTEGER,
  p_weight_kg NUMERIC,
  p_sender_phone TEXT,
  p_receiver_phone TEXT,
  p_agreed_freight_paisa BIGINT,
  p_notes TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_existing public.bookings;
  v_created public.bookings;
  v_next_seq BIGINT;
  v_prefix TEXT;
  v_bilty_number TEXT;
BEGIN
  IF NOT public.is_office_member(p_office_id) THEN
    RAISE EXCEPTION 'Not authorized for this office';
  END IF;

  -- Idempotency check: return already-issued bilty on retry without consuming a new sequence number
  SELECT *
    INTO v_existing
    FROM public.bookings
   WHERE office_id = p_office_id
     AND idempotency_key = p_idempotency_key;

  IF FOUND THEN
    RETURN jsonb_build_object('booking', to_jsonb(v_existing), 'replayed', true);
  END IF;

  -- Lock the office sequence row so simultaneous clerks never collide
  INSERT INTO public.office_sequences (office_id)
  VALUES (p_office_id)
  ON CONFLICT (office_id) DO NOTHING;

  UPDATE public.office_sequences
     SET last_bilty_seq = last_bilty_seq + 1
   WHERE office_id = p_office_id
  RETURNING last_bilty_seq INTO v_next_seq;

  SELECT bilty_prefix INTO v_prefix FROM public.offices WHERE id = p_office_id;
  v_bilty_number := COALESCE(v_prefix, 'BLT') || '-' || lpad(v_next_seq::text, 5, '0');

  INSERT INTO public.bookings (
    office_id,
    bilty_number,
    booking_date,
    sender_party_id,
    receiver_party_id,
    payer_party_id,
    payer_role,
    origin,
    destination,
    goods_description,
    package_count,
    weight_kg,
    sender_phone,
    receiver_phone,
    agreed_freight_paisa,
    notes,
    idempotency_key,
    created_by
  )
  VALUES (
    p_office_id,
    v_bilty_number,
    COALESCE(p_booking_date, (now() AT TIME ZONE 'Asia/Karachi')::date),
    p_sender_party_id,
    p_receiver_party_id,
    p_payer_party_id,
    p_payer_role,
    trim(p_origin),
    trim(p_destination),
    trim(p_goods_description),
    p_package_count,
    p_weight_kg,
    NULLIF(trim(p_sender_phone), ''),
    NULLIF(trim(p_receiver_phone), ''),
    p_agreed_freight_paisa,
    NULLIF(trim(p_notes), ''),
    p_idempotency_key,
    auth.uid()
  )
  RETURNING * INTO v_created;

  RETURN jsonb_build_object('booking', to_jsonb(v_created), 'replayed', false);
END;
$$;

-- 4. Dispatch a Trip atomically (attaches bookings, prevents double active trip assignment)
CREATE OR REPLACE FUNCTION public.dispatch_trip_atomic(
  p_office_id UUID,
  p_idempotency_key UUID,
  p_trip_date DATE,
  p_arrangement TEXT,
  p_truck_id UUID,
  p_truck_number TEXT,
  p_driver_name TEXT,
  p_driver_phone TEXT,
  p_driver_party_id UUID,
  p_truck_owner_party_id UUID,
  p_route_origin TEXT,
  p_route_destination TEXT,
  p_agreed_hire_paisa BIGINT,
  p_commission_paisa BIGINT,
  p_commission_payer_party_id UUID,
  p_notes TEXT,
  p_booking_stops JSONB -- array of { booking_id, stop_order, stop_city }
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_existing public.trips;
  v_trip public.trips;
  v_next_seq BIGINT;
  v_trip_number TEXT;
  v_stop JSONB;
  v_booking RECORD;
  v_idx INTEGER := 0;
BEGIN
  IF NOT public.is_office_member(p_office_id) THEN
    RAISE EXCEPTION 'Not authorized for this office';
  END IF;

  SELECT *
    INTO v_existing
    FROM public.trips
   WHERE office_id = p_office_id
     AND idempotency_key = p_idempotency_key;

  IF FOUND THEN
    RETURN jsonb_build_object('trip', to_jsonb(v_existing), 'replayed', true);
  END IF;

  IF p_booking_stops IS NULL OR jsonb_typeof(p_booking_stops) <> 'array' OR jsonb_array_length(p_booking_stops) = 0 THEN
    RAISE EXCEPTION 'At least one bilty must be attached to dispatch a trip';
  END IF;

  INSERT INTO public.office_sequences (office_id)
  VALUES (p_office_id)
  ON CONFLICT (office_id) DO NOTHING;

  UPDATE public.office_sequences
     SET last_trip_seq = last_trip_seq + 1
   WHERE office_id = p_office_id
  RETURNING last_trip_seq INTO v_next_seq;

  v_trip_number := 'TRP-' || lpad(v_next_seq::text, 5, '0');

  INSERT INTO public.trips (
    office_id,
    trip_number,
    trip_date,
    arrangement,
    truck_id,
    truck_number,
    driver_name,
    driver_phone,
    driver_party_id,
    truck_owner_party_id,
    route_origin,
    route_destination,
    agreed_hire_paisa,
    commission_paisa,
    commission_payer_party_id,
    notes,
    idempotency_key,
    created_by
  )
  VALUES (
    p_office_id,
    v_trip_number,
    COALESCE(p_trip_date, (now() AT TIME ZONE 'Asia/Karachi')::date),
    p_arrangement,
    p_truck_id,
    upper(trim(p_truck_number)),
    trim(p_driver_name),
    NULLIF(trim(p_driver_phone), ''),
    p_driver_party_id,
    p_truck_owner_party_id,
    trim(p_route_origin),
    trim(p_route_destination),
    COALESCE(p_agreed_hire_paisa, 0),
    COALESCE(p_commission_paisa, 0),
    p_commission_payer_party_id,
    NULLIF(trim(p_notes), ''),
    p_idempotency_key,
    auth.uid()
  )
  RETURNING * INTO v_trip;

  FOR v_stop IN SELECT * FROM jsonb_array_elements(p_booking_stops)
  LOOP
    v_idx := v_idx + 1;

    SELECT id, bilty_number, destination, delivery_status
      INTO v_booking
      FROM public.bookings
     WHERE office_id = p_office_id
       AND id = (v_stop ->> 'booking_id')::uuid
     FOR UPDATE;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Booking % not found in this office', v_stop ->> 'booking_id';
    END IF;

    IF v_booking.delivery_status IN ('delivered', 'cancelled') THEN
      RAISE EXCEPTION 'Bilty % cannot be dispatched because it is already %', v_booking.bilty_number, v_booking.delivery_status;
    END IF;

    IF EXISTS (
      SELECT 1
        FROM public.trip_bookings tb
       WHERE tb.office_id = p_office_id
         AND tb.booking_id = v_booking.id
         AND tb.is_active = true
    ) THEN
      RAISE EXCEPTION 'Bilty % is already assigned to another active trip', v_booking.bilty_number;
    END IF;

    INSERT INTO public.trip_bookings (
      office_id,
      trip_id,
      booking_id,
      stop_order,
      stop_city,
      is_active
    )
    VALUES (
      p_office_id,
      v_trip.id,
      v_booking.id,
      COALESCE((v_stop ->> 'stop_order')::int, v_idx),
      COALESCE(NULLIF(trim(v_stop ->> 'stop_city'), ''), v_booking.destination),
      true
    );

    UPDATE public.bookings
       SET delivery_status = 'in_transit'
     WHERE office_id = p_office_id
       AND id = v_booking.id;
  END LOOP;

  RETURN jsonb_build_object('trip', to_jsonb(v_trip), 'replayed', false);
END;
$$;

-- 5. Confirm Delivery for one booking (leaves sibling bookings on the same truck open)
CREATE OR REPLACE FUNCTION public.confirm_delivery_atomic(
  p_office_id UUID,
  p_booking_id UUID,
  p_receiver_name TEXT,
  p_delivered_at TIMESTAMPTZ DEFAULT now(),
  p_receipt_photo_path TEXT DEFAULT NULL,
  p_notes TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_booking public.bookings;
  v_active_trip_id UUID;
  v_delivery public.delivery_confirmations;
  v_remaining_open INTEGER;
BEGIN
  IF NOT public.is_office_member(p_office_id) THEN
    RAISE EXCEPTION 'Not authorized for this office';
  END IF;

  SELECT *
    INTO v_booking
    FROM public.bookings
   WHERE office_id = p_office_id
     AND id = p_booking_id
   FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Bilty not found in this office';
  END IF;

  IF v_booking.delivery_status = 'cancelled' THEN
    RAISE EXCEPTION 'Cancelled bilty cannot be delivered';
  END IF;

  -- Verify photo path belongs to the same office if provided
  IF p_receipt_photo_path IS NOT NULL AND length(trim(p_receipt_photo_path)) > 0 THEN
    IF split_part(p_receipt_photo_path, '/', 1) <> p_office_id::text THEN
      RAISE EXCEPTION 'Receipt photo path must belong to this office';
    END IF;
  END IF;

  SELECT trip_id
    INTO v_active_trip_id
    FROM public.trip_bookings
   WHERE office_id = p_office_id
     AND booking_id = p_booking_id
     AND is_active = true
   LIMIT 1;

  INSERT INTO public.delivery_confirmations (
    office_id,
    booking_id,
    trip_id,
    receiver_name,
    delivered_at,
    receipt_photo_path,
    notes,
    confirmed_by
  )
  VALUES (
    p_office_id,
    p_booking_id,
    v_active_trip_id,
    trim(p_receiver_name),
    COALESCE(p_delivered_at, now()),
    NULLIF(trim(p_receipt_photo_path), ''),
    NULLIF(trim(p_notes), ''),
    auth.uid()
  )
  ON CONFLICT (office_id, booking_id) DO UPDATE
    SET receiver_name = EXCLUDED.receiver_name,
        delivered_at = EXCLUDED.delivered_at,
        receipt_photo_path = COALESCE(EXCLUDED.receipt_photo_path, delivery_confirmations.receipt_photo_path),
        notes = EXCLUDED.notes
  RETURNING * INTO v_delivery;

  UPDATE public.bookings
     SET delivery_status = 'delivered'
   WHERE office_id = p_office_id
     AND id = p_booking_id;

  -- If all bookings on this trip are delivered, mark the trip completed (leaving partial trips dispatched)
  IF v_active_trip_id IS NOT NULL THEN
    SELECT COUNT(*)
      INTO v_remaining_open
      FROM public.trip_bookings tb
      JOIN public.bookings b
        ON b.office_id = tb.office_id AND b.id = tb.booking_id
     WHERE tb.office_id = p_office_id
       AND tb.trip_id = v_active_trip_id
       AND tb.is_active = true
       AND b.delivery_status <> 'delivered';

    IF v_remaining_open = 0 THEN
      UPDATE public.trips
         SET status = 'completed'
       WHERE office_id = p_office_id
         AND id = v_active_trip_id
         AND status = 'dispatched';
    END IF;
  END IF;

  RETURN jsonb_build_object('delivery', to_jsonb(v_delivery));
END;
$$;

-- 6. Record Payment + Optional Allocations atomically & idempotently
CREATE OR REPLACE FUNCTION public.record_payment_atomic(
  p_office_id UUID,
  p_idempotency_key UUID,
  p_payment_date DATE,
  p_direction TEXT,
  p_method TEXT,
  p_purpose TEXT,
  p_party_id UUID,
  p_trip_id UUID,
  p_amount_paisa BIGINT,
  p_reference_no TEXT DEFAULT NULL,
  p_notes TEXT DEFAULT NULL,
  p_allocations JSONB DEFAULT '[]'::jsonb -- array of { booking_id, amount_paisa }
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_existing public.payments;
  v_payment public.payments;
  v_next_seq BIGINT;
  v_receipt_no TEXT;
  v_alloc JSONB;
  v_alloc_total BIGINT := 0;
BEGIN
  IF NOT public.is_office_member(p_office_id) THEN
    RAISE EXCEPTION 'Not authorized for this office';
  END IF;

  -- Idempotency check: repeating the same submission leaves balances untouched
  SELECT *
    INTO v_existing
    FROM public.payments
   WHERE office_id = p_office_id
     AND idempotency_key = p_idempotency_key;

  IF FOUND THEN
    RETURN jsonb_build_object('payment', to_jsonb(v_existing), 'replayed', true);
  END IF;

  IF p_amount_paisa IS NULL OR p_amount_paisa <= 0 THEN
    RAISE EXCEPTION 'Payment amount must be greater than zero';
  END IF;

  INSERT INTO public.office_sequences (office_id)
  VALUES (p_office_id)
  ON CONFLICT (office_id) DO NOTHING;

  UPDATE public.office_sequences
     SET last_receipt_seq = last_receipt_seq + 1
   WHERE office_id = p_office_id
  RETURNING last_receipt_seq INTO v_next_seq;

  v_receipt_no := CASE WHEN p_direction = 'receipt' THEN 'RCP-' ELSE 'PAY-' END || lpad(v_next_seq::text, 5, '0');

  INSERT INTO public.payments (
    office_id,
    receipt_number,
    payment_date,
    direction,
    method,
    purpose,
    party_id,
    trip_id,
    amount_paisa,
    reference_no,
    notes,
    idempotency_key,
    created_by
  )
  VALUES (
    p_office_id,
    v_receipt_no,
    COALESCE(p_payment_date, (now() AT TIME ZONE 'Asia/Karachi')::date),
    p_direction,
    p_method,
    p_purpose,
    p_party_id,
    p_trip_id,
    p_amount_paisa,
    NULLIF(trim(p_reference_no), ''),
    NULLIF(trim(p_notes), ''),
    p_idempotency_key,
    auth.uid()
  )
  RETURNING * INTO v_payment;

  IF p_allocations IS NOT NULL AND jsonb_typeof(p_allocations) = 'array' AND jsonb_array_length(p_allocations) > 0 THEN
    FOR v_alloc IN SELECT * FROM jsonb_array_elements(p_allocations)
    LOOP
      IF COALESCE((v_alloc ->> 'amount_paisa')::bigint, 0) > 0 THEN
        v_alloc_total := v_alloc_total + (v_alloc ->> 'amount_paisa')::bigint;
        INSERT INTO public.payment_allocations (
          office_id,
          payment_id,
          booking_id,
          amount_paisa,
          allocated_by
        )
        VALUES (
          p_office_id,
          v_payment.id,
          (v_alloc ->> 'booking_id')::uuid,
          (v_alloc ->> 'amount_paisa')::bigint,
          auth.uid()
        );
      END IF;
    END LOOP;
  END IF;

  RETURN jsonb_build_object(
    'payment', to_jsonb(v_payment),
    'allocated_paisa', v_alloc_total,
    'unallocated_paisa', p_amount_paisa - v_alloc_total,
    'replayed', false
  );
END;
$$;

-- 7. Allocate an existing on-account receipt to one or more bilties later (without creating a second receipt)
CREATE OR REPLACE FUNCTION public.allocate_payment_atomic(
  p_office_id UUID,
  p_payment_id UUID,
  p_allocations JSONB
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_payment public.payments;
  v_alloc JSONB;
  v_added BIGINT := 0;
BEGIN
  IF NOT public.is_office_member(p_office_id) THEN
    RAISE EXCEPTION 'Not authorized for this office';
  END IF;

  SELECT *
    INTO v_payment
    FROM public.payments
   WHERE office_id = p_office_id
     AND id = p_payment_id
   FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Receipt not found in this office';
  END IF;

  IF p_allocations IS NULL OR jsonb_typeof(p_allocations) <> 'array' OR jsonb_array_length(p_allocations) = 0 THEN
    RAISE EXCEPTION 'Provide at least one bilty allocation';
  END IF;

  FOR v_alloc IN SELECT * FROM jsonb_array_elements(p_allocations)
  LOOP
    IF COALESCE((v_alloc ->> 'amount_paisa')::bigint, 0) > 0 THEN
      INSERT INTO public.payment_allocations (
        office_id,
        payment_id,
        booking_id,
        amount_paisa,
        allocated_by
      )
      VALUES (
        p_office_id,
        v_payment.id,
        (v_alloc ->> 'booking_id')::uuid,
        (v_alloc ->> 'amount_paisa')::bigint,
        auth.uid()
      );
      v_added := v_added + (v_alloc ->> 'amount_paisa')::bigint;
    END IF;
  END LOOP;

  RETURN jsonb_build_object('payment_id', v_payment.id, 'newly_allocated_paisa', v_added);
END;
$$;

-- 8. Reverse a posted payment (Owner ONLY; preserves original + creates linked counter-entry)
CREATE OR REPLACE FUNCTION public.reverse_payment_atomic(
  p_office_id UUID,
  p_payment_id UUID,
  p_reason TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_original public.payments;
  v_reversal public.payments;
  v_next_seq BIGINT;
  v_rev_receipt TEXT;
  v_opposite_direction TEXT;
BEGIN
  IF NOT public.is_office_owner(p_office_id) THEN
    RAISE EXCEPTION 'Only an office Owner can reverse posted financial entries';
  END IF;

  IF p_reason IS NULL OR char_length(trim(p_reason)) < 3 THEN
    RAISE EXCEPTION 'A clear reversal reason (at least 3 characters) is required';
  END IF;

  SELECT *
    INTO v_original
    FROM public.payments
   WHERE office_id = p_office_id
     AND id = p_payment_id
   FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Payment not found in this office';
  END IF;

  IF v_original.is_reversal THEN
    RAISE EXCEPTION 'Cannot reverse a reversal entry';
  END IF;

  IF v_original.reversed_at IS NOT NULL THEN
    RAISE EXCEPTION 'This payment has already been reversed';
  END IF;

  UPDATE public.office_sequences
     SET last_receipt_seq = last_receipt_seq + 1
   WHERE office_id = p_office_id
  RETURNING last_receipt_seq INTO v_next_seq;

  v_rev_receipt := 'REV-' || lpad(v_next_seq::text, 5, '0');
  v_opposite_direction := CASE WHEN v_original.direction = 'receipt' THEN 'payout' ELSE 'receipt' END;

  -- Mark original as reversed (trigger allows reversal metadata update)
  UPDATE public.payments
     SET reversed_at = now(),
         reversed_by = auth.uid(),
         reversal_reason = trim(p_reason)
   WHERE office_id = p_office_id
     AND id = v_original.id;

  -- Mark its allocations reversed so bilties immediately reflect updated balance due
  UPDATE public.payment_allocations
     SET is_reversed = true,
         reversed_at = now()
   WHERE office_id = p_office_id
     AND payment_id = v_original.id
     AND is_reversed = false;

  -- Insert linked counter-entry to preserve full audit trail
  INSERT INTO public.payments (
    office_id,
    receipt_number,
    payment_date,
    direction,
    method,
    purpose,
    party_id,
    trip_id,
    amount_paisa,
    reference_no,
    notes,
    idempotency_key,
    is_reversal,
    reverses_payment_id,
    reversal_reason,
    created_by
  )
  VALUES (
    p_office_id,
    v_rev_receipt,
    (now() AT TIME ZONE 'Asia/Karachi')::date,
    v_opposite_direction,
    v_original.method,
    v_original.purpose,
    v_original.party_id,
    v_original.trip_id,
    v_original.amount_paisa,
    v_original.receipt_number,
    'Reversal of ' || v_original.receipt_number || ': ' || trim(p_reason),
    gen_random_uuid(),
    true,
    v_original.id,
    trim(p_reason),
    auth.uid()
  )
  RETURNING * INTO v_reversal;

  RETURN jsonb_build_object('original_id', v_original.id, 'reversal', to_jsonb(v_reversal));
END;
$$;

-- 9. Record Owned-Truck Trip Expense atomically (handles driver_advance vs office_direct without double counting)
CREATE OR REPLACE FUNCTION public.record_trip_expense_atomic(
  p_office_id UUID,
  p_idempotency_key UUID,
  p_trip_id UUID,
  p_expense_date DATE,
  p_category TEXT,
  p_description TEXT,
  p_amount_paisa BIGINT,
  p_funding_source TEXT,
  p_method TEXT DEFAULT 'cash'
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_existing public.trip_expenses;
  v_trip public.trips;
  v_payment_id UUID := NULL;
  v_next_seq BIGINT;
  v_expense public.trip_expenses;
BEGIN
  IF NOT public.is_office_member(p_office_id) THEN
    RAISE EXCEPTION 'Not authorized for this office';
  END IF;

  SELECT *
    INTO v_existing
    FROM public.trip_expenses
   WHERE office_id = p_office_id
     AND idempotency_key = p_idempotency_key;

  IF FOUND THEN
    RETURN jsonb_build_object('expense', to_jsonb(v_existing), 'replayed', true);
  END IF;

  SELECT *
    INTO v_trip
    FROM public.trips
   WHERE office_id = p_office_id
     AND id = p_trip_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Trip not found in this office';
  END IF;

  -- If paid directly by office (not out of driver advance), record the cash/bank payout atomically.
  -- If funded from driver_advance, NO new cash payout is recorded (advance cash already left drawer!).
  IF p_funding_source = 'office_direct' THEN
    UPDATE public.office_sequences
       SET last_receipt_seq = last_receipt_seq + 1
     WHERE office_id = p_office_id
    RETURNING last_receipt_seq INTO v_next_seq;

    INSERT INTO public.payments (
      office_id,
      receipt_number,
      payment_date,
      direction,
      method,
      purpose,
      party_id,
      trip_id,
      amount_paisa,
      notes,
      idempotency_key,
      created_by
    )
    VALUES (
      p_office_id,
      'PAY-' || lpad(v_next_seq::text, 5, '0'),
      COALESCE(p_expense_date, (now() AT TIME ZONE 'Asia/Karachi')::date),
      'payout',
      COALESCE(p_method, 'cash'),
      'trip_expense_direct',
      v_trip.driver_party_id,
      v_trip.id,
      p_amount_paisa,
      p_category || ': ' || trim(p_description),
      gen_random_uuid(),
      auth.uid()
    )
    RETURNING id INTO v_payment_id;
  END IF;

  INSERT INTO public.trip_expenses (
    office_id,
    trip_id,
    expense_date,
    category,
    description,
    amount_paisa,
    funding_source,
    linked_payment_id,
    idempotency_key,
    created_by
  )
  VALUES (
    p_office_id,
    p_trip_id,
    COALESCE(p_expense_date, (now() AT TIME ZONE 'Asia/Karachi')::date),
    p_category,
    trim(p_description),
    p_amount_paisa,
    p_funding_source,
    v_payment_id,
    p_idempotency_key,
    auth.uid()
  )
  RETURNING * INTO v_expense;

  RETURN jsonb_build_object('expense', to_jsonb(v_expense), 'replayed', false);
END;
$$;
