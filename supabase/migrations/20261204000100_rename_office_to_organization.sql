-- Migration 0005: Refactor top-level tenant entity from "office" to "organization"
-- cleanly in-place so each transport company is an Organization (ready for future
-- multi-branch / multi-office support underneath an Organization).

-- 1. Rename core tenant tables
ALTER TABLE public.offices RENAME TO organizations;
ALTER TABLE public.office_sequences RENAME TO organization_sequences;
ALTER TABLE public.office_memberships RENAME TO organization_memberships;
ALTER TABLE public.office_invitations RENAME TO organization_invitations;

-- 2. Rename office_id -> organization_id across all tenant-scoped tables
-- (PostgreSQL automatically updates referencing composite FKs, unique constraints, and indexes)
ALTER TABLE public.organization_sequences RENAME COLUMN office_id TO organization_id;
ALTER TABLE public.organization_memberships RENAME COLUMN office_id TO organization_id;
ALTER TABLE public.organization_invitations RENAME COLUMN office_id TO organization_id;
ALTER TABLE public.parties RENAME COLUMN office_id TO organization_id;
ALTER TABLE public.trucks RENAME COLUMN office_id TO organization_id;
ALTER TABLE public.bookings RENAME COLUMN office_id TO organization_id;
ALTER TABLE public.trips RENAME COLUMN office_id TO organization_id;
ALTER TABLE public.trip_bookings RENAME COLUMN office_id TO organization_id;
ALTER TABLE public.delivery_confirmations RENAME COLUMN office_id TO organization_id;
ALTER TABLE public.payments RENAME COLUMN office_id TO organization_id;
ALTER TABLE public.payment_allocations RENAME COLUMN office_id TO organization_id;
ALTER TABLE public.trip_expenses RENAME COLUMN office_id TO organization_id;
ALTER TABLE public.cashbook_closings RENAME COLUMN office_id TO organization_id;

-- 3. Update triggers to reference organization_id
CREATE OR REPLACE FUNCTION public.trg_validate_payment_allocation()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
  v_payment RECORD;
  v_booking RECORD;
  v_payment_allocated BIGINT;
  v_booking_allocated BIGINT;
BEGIN
  IF NEW.is_reversed THEN
    RETURN NEW;
  END IF;

  SELECT id, organization_id, direction, purpose, amount_paisa, is_reversal, reversed_at
    INTO v_payment
    FROM public.payments
   WHERE id = NEW.payment_id AND organization_id = NEW.organization_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Payment not found in organization %', NEW.organization_id;
  END IF;

  IF v_payment.direction <> 'receipt' OR v_payment.purpose <> 'customer_freight' THEN
    RAISE EXCEPTION 'Only customer freight receipts can be allocated to bilties';
  END IF;

  IF v_payment.is_reversal OR v_payment.reversed_at IS NOT NULL THEN
    RAISE EXCEPTION 'Cannot allocate a reversed payment';
  END IF;

  SELECT id, organization_id, agreed_freight_paisa, delivery_status
    INTO v_booking
    FROM public.bookings
   WHERE id = NEW.booking_id AND organization_id = NEW.organization_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Bilty not found in organization %', NEW.organization_id;
  END IF;

  IF v_booking.delivery_status = 'cancelled' THEN
    RAISE EXCEPTION 'Cannot allocate payment to a cancelled bilty';
  END IF;

  SELECT COALESCE(SUM(amount_paisa), 0)
    INTO v_payment_allocated
    FROM public.payment_allocations
   WHERE organization_id = NEW.organization_id
     AND payment_id = NEW.payment_id
     AND is_reversed = false
     AND id <> NEW.id;

  IF v_payment_allocated + NEW.amount_paisa > v_payment.amount_paisa THEN
    RAISE EXCEPTION 'Over-allocation: total allocated (% paisa) exceeds payment amount (% paisa)',
      v_payment_allocated + NEW.amount_paisa, v_payment.amount_paisa;
  END IF;

  SELECT COALESCE(SUM(amount_paisa), 0)
    INTO v_booking_allocated
    FROM public.payment_allocations
   WHERE organization_id = NEW.organization_id
     AND booking_id = NEW.booking_id
     AND is_reversed = false
     AND id <> NEW.id;

  IF v_booking_allocated + NEW.amount_paisa > v_booking.agreed_freight_paisa THEN
    RAISE EXCEPTION 'Over-allocation: total allocated (% paisa) exceeds bilty agreed freight (% paisa)',
      v_booking_allocated + NEW.amount_paisa, v_booking.agreed_freight_paisa;
  END IF;

  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.trg_protect_posted_payments()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'Posted payments cannot be deleted. Use a linked reversal instead.';
  END IF;

  IF TG_OP = 'UPDATE' THEN
    IF OLD.amount_paisa <> NEW.amount_paisa
       OR OLD.direction <> NEW.direction
       OR OLD.method <> NEW.method
       OR OLD.purpose <> NEW.purpose
       OR OLD.payment_date <> NEW.payment_date
       OR OLD.organization_id <> NEW.organization_id
       OR OLD.party_id IS DISTINCT FROM NEW.party_id
       OR OLD.trip_id IS DISTINCT FROM NEW.trip_id
       OR OLD.is_reversal <> NEW.is_reversal
       OR OLD.reverses_payment_id IS DISTINCT FROM NEW.reverses_payment_id THEN
      RAISE EXCEPTION 'Posted financial entries are immutable. Use an owner-approved linked reversal.';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

-- 4. Create organization-scoped RLS helper functions
CREATE OR REPLACE FUNCTION public.is_org_member(p_organization_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.organization_memberships om
    WHERE om.organization_id = p_organization_id
      AND om.user_id = auth.uid()
      AND om.status = 'active'
  );
$$;

CREATE OR REPLACE FUNCTION public.is_org_owner(p_organization_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.organization_memberships om
    WHERE om.organization_id = p_organization_id
      AND om.user_id = auth.uid()
      AND om.role = 'owner'
      AND om.status = 'active'
  );
$$;

-- 5. Replace old RLS policies on all tables & storage.objects
DROP POLICY IF EXISTS offices_select_member ON public.organizations;
DROP POLICY IF EXISTS offices_update_owner ON public.organizations;
CREATE POLICY organizations_select_member ON public.organizations
  FOR SELECT USING (public.is_org_member(id));
CREATE POLICY organizations_update_owner ON public.organizations
  FOR UPDATE USING (public.is_org_owner(id))
  WITH CHECK (public.is_org_owner(id));

DROP POLICY IF EXISTS office_sequences_select_member ON public.organization_sequences;
CREATE POLICY organization_sequences_select_member ON public.organization_sequences
  FOR SELECT USING (public.is_org_member(organization_id));

DROP POLICY IF EXISTS memberships_select_same_office ON public.organization_memberships;
DROP POLICY IF EXISTS memberships_insert_owner ON public.organization_memberships;
DROP POLICY IF EXISTS memberships_update_owner ON public.organization_memberships;
DROP POLICY IF EXISTS memberships_delete_owner ON public.organization_memberships;
CREATE POLICY memberships_select_same_org ON public.organization_memberships
  FOR SELECT USING (public.is_org_member(organization_id) OR user_id = auth.uid());
CREATE POLICY memberships_insert_org_owner ON public.organization_memberships
  FOR INSERT WITH CHECK (public.is_org_owner(organization_id));
CREATE POLICY memberships_update_org_owner ON public.organization_memberships
  FOR UPDATE USING (public.is_org_owner(organization_id))
  WITH CHECK (public.is_org_owner(organization_id));
CREATE POLICY memberships_delete_org_owner ON public.organization_memberships
  FOR DELETE USING (public.is_org_owner(organization_id));

DROP POLICY IF EXISTS invitations_select_owner_or_invitee ON public.organization_invitations;
DROP POLICY IF EXISTS invitations_insert_owner ON public.organization_invitations;
DROP POLICY IF EXISTS invitations_update_owner ON public.organization_invitations;
DROP POLICY IF EXISTS invitations_delete_owner ON public.organization_invitations;
CREATE POLICY invitations_select_org_owner_or_invitee ON public.organization_invitations
  FOR SELECT USING (
    public.is_org_owner(organization_id)
    OR lower(email) = lower(COALESCE(auth.jwt() ->> 'email', ''))
  );
CREATE POLICY invitations_insert_org_owner ON public.organization_invitations
  FOR INSERT WITH CHECK (public.is_org_owner(organization_id));
CREATE POLICY invitations_update_org_owner ON public.organization_invitations
  FOR UPDATE USING (public.is_org_owner(organization_id))
  WITH CHECK (public.is_org_owner(organization_id));
CREATE POLICY invitations_delete_org_owner ON public.organization_invitations
  FOR DELETE USING (public.is_org_owner(organization_id));

DROP POLICY IF EXISTS parties_select_member ON public.parties;
DROP POLICY IF EXISTS parties_insert_member ON public.parties;
DROP POLICY IF EXISTS parties_update_member ON public.parties;
CREATE POLICY parties_select_org_member ON public.parties
  FOR SELECT USING (public.is_org_member(organization_id));
CREATE POLICY parties_insert_org_member ON public.parties
  FOR INSERT WITH CHECK (public.is_org_member(organization_id));
CREATE POLICY parties_update_org_member ON public.parties
  FOR UPDATE USING (public.is_org_member(organization_id))
  WITH CHECK (public.is_org_member(organization_id));

DROP POLICY IF EXISTS trucks_select_member ON public.trucks;
DROP POLICY IF EXISTS trucks_insert_member ON public.trucks;
DROP POLICY IF EXISTS trucks_update_member ON public.trucks;
CREATE POLICY trucks_select_org_member ON public.trucks
  FOR SELECT USING (public.is_org_member(organization_id));
CREATE POLICY trucks_insert_org_member ON public.trucks
  FOR INSERT WITH CHECK (public.is_org_member(organization_id));
CREATE POLICY trucks_update_org_member ON public.trucks
  FOR UPDATE USING (public.is_org_member(organization_id))
  WITH CHECK (public.is_org_member(organization_id));

DROP POLICY IF EXISTS bookings_select_member ON public.bookings;
DROP POLICY IF EXISTS bookings_insert_member ON public.bookings;
DROP POLICY IF EXISTS bookings_update_member ON public.bookings;
CREATE POLICY bookings_select_org_member ON public.bookings
  FOR SELECT USING (public.is_org_member(organization_id));
CREATE POLICY bookings_insert_org_member ON public.bookings
  FOR INSERT WITH CHECK (public.is_org_member(organization_id));
CREATE POLICY bookings_update_org_member ON public.bookings
  FOR UPDATE USING (public.is_org_member(organization_id))
  WITH CHECK (public.is_org_member(organization_id));

DROP POLICY IF EXISTS trips_select_member ON public.trips;
DROP POLICY IF EXISTS trips_insert_member ON public.trips;
DROP POLICY IF EXISTS trips_update_member ON public.trips;
CREATE POLICY trips_select_org_member ON public.trips
  FOR SELECT USING (public.is_org_member(organization_id));
CREATE POLICY trips_insert_org_member ON public.trips
  FOR INSERT WITH CHECK (public.is_org_member(organization_id));
CREATE POLICY trips_update_org_member ON public.trips
  FOR UPDATE USING (public.is_org_member(organization_id))
  WITH CHECK (public.is_org_member(organization_id));

DROP POLICY IF EXISTS trip_bookings_select_member ON public.trip_bookings;
DROP POLICY IF EXISTS trip_bookings_insert_member ON public.trip_bookings;
DROP POLICY IF EXISTS trip_bookings_update_member ON public.trip_bookings;
CREATE POLICY trip_bookings_select_org_member ON public.trip_bookings
  FOR SELECT USING (public.is_org_member(organization_id));
CREATE POLICY trip_bookings_insert_org_member ON public.trip_bookings
  FOR INSERT WITH CHECK (public.is_org_member(organization_id));
CREATE POLICY trip_bookings_update_org_member ON public.trip_bookings
  FOR UPDATE USING (public.is_org_member(organization_id))
  WITH CHECK (public.is_org_member(organization_id));

DROP POLICY IF EXISTS delivery_select_member ON public.delivery_confirmations;
DROP POLICY IF EXISTS delivery_insert_member ON public.delivery_confirmations;
DROP POLICY IF EXISTS delivery_update_member ON public.delivery_confirmations;
CREATE POLICY delivery_select_org_member ON public.delivery_confirmations
  FOR SELECT USING (public.is_org_member(organization_id));
CREATE POLICY delivery_insert_org_member ON public.delivery_confirmations
  FOR INSERT WITH CHECK (public.is_org_member(organization_id));
CREATE POLICY delivery_update_org_member ON public.delivery_confirmations
  FOR UPDATE USING (public.is_org_member(organization_id))
  WITH CHECK (public.is_org_member(organization_id));

DROP POLICY IF EXISTS payments_select_member ON public.payments;
DROP POLICY IF EXISTS payments_insert_member_ordinary ON public.payments;
DROP POLICY IF EXISTS payments_update_owner_only ON public.payments;
CREATE POLICY payments_select_org_member ON public.payments
  FOR SELECT USING (public.is_org_member(organization_id));
CREATE POLICY payments_insert_org_member_ordinary ON public.payments
  FOR INSERT WITH CHECK (
    public.is_org_member(organization_id)
    AND (is_reversal = false OR public.is_org_owner(organization_id))
  );
CREATE POLICY payments_update_org_owner_only ON public.payments
  FOR UPDATE USING (public.is_org_owner(organization_id))
  WITH CHECK (public.is_org_owner(organization_id));

DROP POLICY IF EXISTS allocations_select_member ON public.payment_allocations;
DROP POLICY IF EXISTS allocations_insert_member ON public.payment_allocations;
DROP POLICY IF EXISTS allocations_update_owner_only ON public.payment_allocations;
CREATE POLICY allocations_select_org_member ON public.payment_allocations
  FOR SELECT USING (public.is_org_member(organization_id));
CREATE POLICY allocations_insert_org_member ON public.payment_allocations
  FOR INSERT WITH CHECK (public.is_org_member(organization_id));
CREATE POLICY allocations_update_org_owner_only ON public.payment_allocations
  FOR UPDATE USING (public.is_org_owner(organization_id))
  WITH CHECK (public.is_org_owner(organization_id));

DROP POLICY IF EXISTS trip_expenses_select_member ON public.trip_expenses;
DROP POLICY IF EXISTS trip_expenses_insert_member ON public.trip_expenses;
DROP POLICY IF EXISTS trip_expenses_update_owner_only ON public.trip_expenses;
CREATE POLICY trip_expenses_select_org_member ON public.trip_expenses
  FOR SELECT USING (public.is_org_member(organization_id));
CREATE POLICY trip_expenses_insert_org_member ON public.trip_expenses
  FOR INSERT WITH CHECK (public.is_org_member(organization_id));
CREATE POLICY trip_expenses_update_org_owner_only ON public.trip_expenses
  FOR UPDATE USING (public.is_org_owner(organization_id))
  WITH CHECK (public.is_org_owner(organization_id));

DROP POLICY IF EXISTS cashbook_select_member ON public.cashbook_closings;
DROP POLICY IF EXISTS cashbook_insert_member ON public.cashbook_closings;
DROP POLICY IF EXISTS cashbook_update_owner_only ON public.cashbook_closings;
CREATE POLICY cashbook_select_org_member ON public.cashbook_closings
  FOR SELECT USING (public.is_org_member(organization_id));
CREATE POLICY cashbook_insert_org_member ON public.cashbook_closings
  FOR INSERT WITH CHECK (public.is_org_member(organization_id));
CREATE POLICY cashbook_update_org_owner_only ON public.cashbook_closings
  FOR UPDATE USING (public.is_org_owner(organization_id))
  WITH CHECK (public.is_org_owner(organization_id));

-- Private Storage policies using <organization_id>/<booking_id>/<filename>
DROP POLICY IF EXISTS delivery_proofs_select_same_office ON storage.objects;
DROP POLICY IF EXISTS delivery_proofs_insert_same_office ON storage.objects;
DROP POLICY IF EXISTS delivery_proofs_delete_owner_only ON storage.objects;

CREATE POLICY delivery_proofs_select_same_org ON storage.objects
  FOR SELECT TO authenticated
  USING (
    bucket_id = 'delivery-proofs'
    AND (storage.foldername(name))[1] ~ '^[0-9a-fA-F-]{36}$'
    AND public.is_org_member(((storage.foldername(name))[1])::uuid)
  );

CREATE POLICY delivery_proofs_insert_same_org ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'delivery-proofs'
    AND (storage.foldername(name))[1] ~ '^[0-9a-fA-F-]{36}$'
    AND public.is_org_member(((storage.foldername(name))[1])::uuid)
  );

CREATE POLICY delivery_proofs_delete_org_owner_only ON storage.objects
  FOR DELETE TO authenticated
  USING (
    bucket_id = 'delivery-proofs'
    AND (storage.foldername(name))[1] ~ '^[0-9a-fA-F-]{36}$'
    AND public.is_org_owner(((storage.foldername(name))[1])::uuid)
  );

-- 6. Drop old office-named RPCs and recreate with organization parameters
DROP FUNCTION IF EXISTS public.create_office_with_owner(TEXT, TEXT, TEXT, TEXT, TEXT, BIGINT, TEXT);
DROP FUNCTION IF EXISTS public.accept_office_invitation(UUID, TEXT);
DROP FUNCTION IF EXISTS public.create_bilty_atomic(UUID, UUID, DATE, UUID, UUID, UUID, TEXT, TEXT, TEXT, TEXT, INTEGER, NUMERIC, TEXT, TEXT, BIGINT, TEXT);
DROP FUNCTION IF EXISTS public.dispatch_trip_atomic(UUID, UUID, DATE, TEXT, UUID, TEXT, TEXT, TEXT, UUID, UUID, TEXT, TEXT, BIGINT, BIGINT, UUID, TEXT, JSONB);
DROP FUNCTION IF EXISTS public.confirm_delivery_atomic(UUID, UUID, TEXT, TIMESTAMPTZ, TEXT, TEXT);
DROP FUNCTION IF EXISTS public.record_payment_atomic(UUID, UUID, DATE, TEXT, TEXT, TEXT, UUID, UUID, BIGINT, TEXT, TEXT, JSONB);
DROP FUNCTION IF EXISTS public.allocate_payment_atomic(UUID, UUID, JSONB);
DROP FUNCTION IF EXISTS public.reverse_payment_atomic(UUID, UUID, TEXT);
DROP FUNCTION IF EXISTS public.record_trip_expense_atomic(UUID, UUID, UUID, DATE, TEXT, TEXT, BIGINT, TEXT, TEXT);
DROP FUNCTION IF EXISTS public.remove_booking_from_trip_atomic(UUID, UUID, UUID);
DROP FUNCTION IF EXISTS public.cancel_bilty_atomic(UUID, UUID, TEXT);
DROP FUNCTION IF EXISTS public.is_office_member(UUID);
DROP FUNCTION IF EXISTS public.is_office_owner(UUID);

-- Create Organization with Owner
CREATE OR REPLACE FUNCTION public.create_organization_with_owner(
  p_name TEXT,
  p_adda_location TEXT DEFAULT 'Maripur Truck Adda, Karachi',
  p_phone TEXT DEFAULT NULL,
  p_address TEXT DEFAULT NULL,
  p_bilty_prefix TEXT DEFAULT 'BLT',
  p_initial_opening_cash_paisa BIGINT DEFAULT 0,
  p_owner_name TEXT DEFAULT 'Owner'
)
RETURNS public.organizations
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id UUID := auth.uid();
  v_email TEXT := COALESCE(auth.jwt() ->> 'email', '');
  v_org public.organizations;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  INSERT INTO public.organizations (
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
  RETURNING * INTO v_org;

  INSERT INTO public.organization_sequences (organization_id) VALUES (v_org.id);

  INSERT INTO public.organization_memberships (organization_id, user_id, full_name, email, role, status)
  VALUES (v_org.id, v_user_id, COALESCE(NULLIF(trim(p_owner_name), ''), 'Owner'), v_email, 'owner', 'active');

  RETURN v_org;
END;
$$;

-- Accept Organization Invitation
CREATE OR REPLACE FUNCTION public.accept_organization_invitation(
  p_token UUID,
  p_full_name TEXT
)
RETURNS public.organization_memberships
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id UUID := auth.uid();
  v_email TEXT := lower(COALESCE(auth.jwt() ->> 'email', ''));
  v_inv public.organization_invitations;
  v_membership public.organization_memberships;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  SELECT *
    INTO v_inv
    FROM public.organization_invitations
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

  INSERT INTO public.organization_memberships (organization_id, user_id, full_name, email, role, status)
  VALUES (
    v_inv.organization_id,
    v_user_id,
    COALESCE(NULLIF(trim(p_full_name), ''), NULLIF(trim(v_inv.full_name), ''), v_email),
    v_email,
    v_inv.role,
    'active'
  )
  ON CONFLICT (organization_id, user_id) DO UPDATE
    SET role = EXCLUDED.role,
        status = 'active',
        full_name = EXCLUDED.full_name
  RETURNING * INTO v_membership;

  UPDATE public.organization_invitations
     SET accepted_at = now()
   WHERE id = v_inv.id;

  RETURN v_membership;
END;
$$;

-- Create Bilty Atomically
CREATE OR REPLACE FUNCTION public.create_bilty_atomic(
  p_organization_id UUID,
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
  IF NOT public.is_org_member(p_organization_id) THEN
    RAISE EXCEPTION 'Not authorized for this organization';
  END IF;

  SELECT *
    INTO v_existing
    FROM public.bookings
   WHERE organization_id = p_organization_id
     AND idempotency_key = p_idempotency_key;

  IF FOUND THEN
    RETURN jsonb_build_object('booking', to_jsonb(v_existing), 'replayed', true);
  END IF;

  INSERT INTO public.organization_sequences (organization_id)
  VALUES (p_organization_id)
  ON CONFLICT (organization_id) DO NOTHING;

  UPDATE public.organization_sequences
     SET last_bilty_seq = last_bilty_seq + 1
   WHERE organization_id = p_organization_id
  RETURNING last_bilty_seq INTO v_next_seq;

  SELECT bilty_prefix INTO v_prefix FROM public.organizations WHERE id = p_organization_id;
  v_bilty_number := COALESCE(v_prefix, 'BLT') || '-' || lpad(v_next_seq::text, 5, '0');

  INSERT INTO public.bookings (
    organization_id,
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
    p_organization_id,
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

-- Dispatch Trip Atomically
CREATE OR REPLACE FUNCTION public.dispatch_trip_atomic(
  p_organization_id UUID,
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
  p_booking_stops JSONB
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
  IF NOT public.is_org_member(p_organization_id) THEN
    RAISE EXCEPTION 'Not authorized for this organization';
  END IF;

  SELECT *
    INTO v_existing
    FROM public.trips
   WHERE organization_id = p_organization_id
     AND idempotency_key = p_idempotency_key;

  IF FOUND THEN
    RETURN jsonb_build_object('trip', to_jsonb(v_existing), 'replayed', true);
  END IF;

  IF p_booking_stops IS NULL OR jsonb_typeof(p_booking_stops) <> 'array' OR jsonb_array_length(p_booking_stops) = 0 THEN
    RAISE EXCEPTION 'At least one bilty must be attached to dispatch a trip';
  END IF;

  INSERT INTO public.organization_sequences (organization_id)
  VALUES (p_organization_id)
  ON CONFLICT (organization_id) DO NOTHING;

  UPDATE public.organization_sequences
     SET last_trip_seq = last_trip_seq + 1
   WHERE organization_id = p_organization_id
  RETURNING last_trip_seq INTO v_next_seq;

  v_trip_number := 'TRP-' || lpad(v_next_seq::text, 5, '0');

  INSERT INTO public.trips (
    organization_id,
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
    p_organization_id,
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
     WHERE organization_id = p_organization_id
       AND id = (v_stop ->> 'booking_id')::uuid
     FOR UPDATE;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Booking % not found in this organization', v_stop ->> 'booking_id';
    END IF;

    IF v_booking.delivery_status IN ('delivered', 'cancelled') THEN
      RAISE EXCEPTION 'Bilty % cannot be dispatched because it is already %', v_booking.bilty_number, v_booking.delivery_status;
    END IF;

    IF EXISTS (
      SELECT 1
        FROM public.trip_bookings tb
       WHERE tb.organization_id = p_organization_id
         AND tb.booking_id = v_booking.id
         AND tb.is_active = true
    ) THEN
      RAISE EXCEPTION 'Bilty % is already assigned to another active trip', v_booking.bilty_number;
    END IF;

    INSERT INTO public.trip_bookings (
      organization_id,
      trip_id,
      booking_id,
      stop_order,
      stop_city,
      is_active
    )
    VALUES (
      p_organization_id,
      v_trip.id,
      v_booking.id,
      COALESCE((v_stop ->> 'stop_order')::int, v_idx),
      COALESCE(NULLIF(trim(v_stop ->> 'stop_city'), ''), v_booking.destination),
      true
    );

    UPDATE public.bookings
       SET delivery_status = 'in_transit'
     WHERE organization_id = p_organization_id
       AND id = v_booking.id;
  END LOOP;

  RETURN jsonb_build_object('trip', to_jsonb(v_trip), 'replayed', false);
END;
$$;

-- Confirm Delivery Atomically
CREATE OR REPLACE FUNCTION public.confirm_delivery_atomic(
  p_organization_id UUID,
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
  IF NOT public.is_org_member(p_organization_id) THEN
    RAISE EXCEPTION 'Not authorized for this organization';
  END IF;

  SELECT *
    INTO v_booking
    FROM public.bookings
   WHERE organization_id = p_organization_id
     AND id = p_booking_id
   FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Bilty not found in this organization';
  END IF;

  IF v_booking.delivery_status = 'cancelled' THEN
    RAISE EXCEPTION 'Cancelled bilty cannot be delivered';
  END IF;

  IF p_receipt_photo_path IS NOT NULL AND length(trim(p_receipt_photo_path)) > 0 THEN
    IF split_part(p_receipt_photo_path, '/', 1) <> p_organization_id::text THEN
      RAISE EXCEPTION 'Receipt photo path must belong to this organization';
    END IF;
  END IF;

  SELECT trip_id
    INTO v_active_trip_id
    FROM public.trip_bookings
   WHERE organization_id = p_organization_id
     AND booking_id = p_booking_id
     AND is_active = true
   LIMIT 1;

  INSERT INTO public.delivery_confirmations (
    organization_id,
    booking_id,
    trip_id,
    receiver_name,
    delivered_at,
    receipt_photo_path,
    notes,
    confirmed_by
  )
  VALUES (
    p_organization_id,
    p_booking_id,
    v_active_trip_id,
    trim(p_receiver_name),
    COALESCE(p_delivered_at, now()),
    NULLIF(trim(p_receipt_photo_path), ''),
    NULLIF(trim(p_notes), ''),
    auth.uid()
  )
  ON CONFLICT (organization_id, booking_id) DO UPDATE
    SET receiver_name = EXCLUDED.receiver_name,
        delivered_at = EXCLUDED.delivered_at,
        receipt_photo_path = COALESCE(EXCLUDED.receipt_photo_path, delivery_confirmations.receipt_photo_path),
        notes = EXCLUDED.notes
  RETURNING * INTO v_delivery;

  UPDATE public.bookings
     SET delivery_status = 'delivered'
   WHERE organization_id = p_organization_id
     AND id = p_booking_id;

  IF v_active_trip_id IS NOT NULL THEN
    SELECT COUNT(*)
      INTO v_remaining_open
      FROM public.trip_bookings tb
      JOIN public.bookings b
        ON b.organization_id = tb.organization_id AND b.id = tb.booking_id
     WHERE tb.organization_id = p_organization_id
       AND tb.trip_id = v_active_trip_id
       AND tb.is_active = true
       AND b.delivery_status <> 'delivered';

    IF v_remaining_open = 0 THEN
      UPDATE public.trips
         SET status = 'completed'
       WHERE organization_id = p_organization_id
         AND id = v_active_trip_id
         AND status = 'dispatched';
    END IF;
  END IF;

  RETURN jsonb_build_object('delivery', to_jsonb(v_delivery));
END;
$$;

-- Record Payment Atomically
CREATE OR REPLACE FUNCTION public.record_payment_atomic(
  p_organization_id UUID,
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
  p_allocations JSONB DEFAULT '[]'::jsonb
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
  IF NOT public.is_org_member(p_organization_id) THEN
    RAISE EXCEPTION 'Not authorized for this organization';
  END IF;

  SELECT *
    INTO v_existing
    FROM public.payments
   WHERE organization_id = p_organization_id
     AND idempotency_key = p_idempotency_key;

  IF FOUND THEN
    RETURN jsonb_build_object('payment', to_jsonb(v_existing), 'replayed', true);
  END IF;

  IF p_amount_paisa IS NULL OR p_amount_paisa <= 0 THEN
    RAISE EXCEPTION 'Payment amount must be greater than zero';
  END IF;

  INSERT INTO public.organization_sequences (organization_id)
  VALUES (p_organization_id)
  ON CONFLICT (organization_id) DO NOTHING;

  UPDATE public.organization_sequences
     SET last_receipt_seq = last_receipt_seq + 1
   WHERE organization_id = p_organization_id
  RETURNING last_receipt_seq INTO v_next_seq;

  v_receipt_no := CASE WHEN p_direction = 'receipt' THEN 'RCP-' ELSE 'PAY-' END || lpad(v_next_seq::text, 5, '0');

  INSERT INTO public.payments (
    organization_id,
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
    p_organization_id,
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
          organization_id,
          payment_id,
          booking_id,
          amount_paisa,
          allocated_by
        )
        VALUES (
          p_organization_id,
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

-- Allocate Existing Payment Atomically
CREATE OR REPLACE FUNCTION public.allocate_payment_atomic(
  p_organization_id UUID,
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
  IF NOT public.is_org_member(p_organization_id) THEN
    RAISE EXCEPTION 'Not authorized for this organization';
  END IF;

  SELECT *
    INTO v_payment
    FROM public.payments
   WHERE organization_id = p_organization_id
     AND id = p_payment_id
   FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Receipt not found in this organization';
  END IF;

  IF p_allocations IS NULL OR jsonb_typeof(p_allocations) <> 'array' OR jsonb_array_length(p_allocations) = 0 THEN
    RAISE EXCEPTION 'Provide at least one bilty allocation';
  END IF;

  FOR v_alloc IN SELECT * FROM jsonb_array_elements(p_allocations)
  LOOP
    IF COALESCE((v_alloc ->> 'amount_paisa')::bigint, 0) > 0 THEN
      INSERT INTO public.payment_allocations (
        organization_id,
        payment_id,
        booking_id,
        amount_paisa,
        allocated_by
      )
      VALUES (
        p_organization_id,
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

-- Reverse Payment Atomically (Owner Only)
CREATE OR REPLACE FUNCTION public.reverse_payment_atomic(
  p_organization_id UUID,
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
  IF NOT public.is_org_owner(p_organization_id) THEN
    RAISE EXCEPTION 'Only an organization Owner can reverse posted financial entries';
  END IF;

  IF p_reason IS NULL OR char_length(trim(p_reason)) < 3 THEN
    RAISE EXCEPTION 'A clear reversal reason (at least 3 characters) is required';
  END IF;

  SELECT *
    INTO v_original
    FROM public.payments
   WHERE organization_id = p_organization_id
     AND id = p_payment_id
   FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Payment not found in this organization';
  END IF;

  IF v_original.is_reversal THEN
    RAISE EXCEPTION 'Cannot reverse a reversal entry';
  END IF;

  IF v_original.reversed_at IS NOT NULL THEN
    RAISE EXCEPTION 'This payment has already been reversed';
  END IF;

  UPDATE public.organization_sequences
     SET last_receipt_seq = last_receipt_seq + 1
   WHERE organization_id = p_organization_id
  RETURNING last_receipt_seq INTO v_next_seq;

  v_rev_receipt := 'REV-' || lpad(v_next_seq::text, 5, '0');
  v_opposite_direction := CASE WHEN v_original.direction = 'receipt' THEN 'payout' ELSE 'receipt' END;

  UPDATE public.payments
     SET reversed_at = now(),
         reversed_by = auth.uid(),
         reversal_reason = trim(p_reason)
   WHERE organization_id = p_organization_id
     AND id = v_original.id;

  UPDATE public.payment_allocations
     SET is_reversed = true,
         reversed_at = now()
   WHERE organization_id = p_organization_id
     AND payment_id = v_original.id
     AND is_reversed = false;

  INSERT INTO public.payments (
    organization_id,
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
    p_organization_id,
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

-- Record Trip Expense Atomically
CREATE OR REPLACE FUNCTION public.record_trip_expense_atomic(
  p_organization_id UUID,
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
  IF NOT public.is_org_member(p_organization_id) THEN
    RAISE EXCEPTION 'Not authorized for this organization';
  END IF;

  SELECT *
    INTO v_existing
    FROM public.trip_expenses
   WHERE organization_id = p_organization_id
     AND idempotency_key = p_idempotency_key;

  IF FOUND THEN
    RETURN jsonb_build_object('expense', to_jsonb(v_existing), 'replayed', true);
  END IF;

  SELECT *
    INTO v_trip
    FROM public.trips
   WHERE organization_id = p_organization_id
     AND id = p_trip_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Trip not found in this organization';
  END IF;

  IF p_funding_source = 'office_direct' THEN
    UPDATE public.organization_sequences
       SET last_receipt_seq = last_receipt_seq + 1
     WHERE organization_id = p_organization_id
    RETURNING last_receipt_seq INTO v_next_seq;

    INSERT INTO public.payments (
      organization_id,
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
      p_organization_id,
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
    organization_id,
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
    p_organization_id,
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

-- Remove Undelivered Bilty from Active Trip
CREATE OR REPLACE FUNCTION public.remove_booking_from_trip_atomic(
  p_organization_id UUID,
  p_trip_id UUID,
  p_booking_id UUID
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_booking public.bookings;
  v_tb public.trip_bookings;
BEGIN
  IF NOT public.is_org_member(p_organization_id) THEN
    RAISE EXCEPTION 'Not authorized for this organization';
  END IF;

  SELECT *
    INTO v_booking
    FROM public.bookings
   WHERE organization_id = p_organization_id
     AND id = p_booking_id
   FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Bilty not found in this organization';
  END IF;

  IF v_booking.delivery_status = 'delivered' THEN
    RAISE EXCEPTION 'Cannot remove a delivered bilty from its trip';
  END IF;

  SELECT *
    INTO v_tb
    FROM public.trip_bookings
   WHERE organization_id = p_organization_id
     AND trip_id = p_trip_id
     AND booking_id = p_booking_id
     AND is_active = true
   FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Bilty is not actively assigned to this trip';
  END IF;

  UPDATE public.trip_bookings
     SET is_active = false
   WHERE organization_id = p_organization_id
     AND id = v_tb.id;

  IF v_booking.delivery_status = 'in_transit' THEN
    UPDATE public.bookings
       SET delivery_status = 'booked'
     WHERE organization_id = p_organization_id
       AND id = p_booking_id;
  END IF;

  RETURN jsonb_build_object('removed', true, 'booking_id', p_booking_id, 'trip_id', p_trip_id);
END;
$$;

-- Cancel Unpaid / Undelivered Bilty Atomically
CREATE OR REPLACE FUNCTION public.cancel_bilty_atomic(
  p_organization_id UUID,
  p_booking_id UUID,
  p_reason TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_booking public.bookings;
  v_allocated BIGINT;
BEGIN
  IF NOT public.is_org_member(p_organization_id) THEN
    RAISE EXCEPTION 'Not authorized for this organization';
  END IF;

  IF p_reason IS NULL OR char_length(trim(p_reason)) < 3 THEN
    RAISE EXCEPTION 'Provide a cancellation reason (at least 3 characters)';
  END IF;

  SELECT *
    INTO v_booking
    FROM public.bookings
   WHERE organization_id = p_organization_id
     AND id = p_booking_id
   FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Bilty not found in this organization';
  END IF;

  IF v_booking.delivery_status = 'delivered' THEN
    RAISE EXCEPTION 'Cannot cancel a bilty that has already been delivered';
  END IF;

  IF v_booking.delivery_status = 'cancelled' THEN
    RETURN jsonb_build_object('booking', to_jsonb(v_booking), 'already_cancelled', true);
  END IF;

  SELECT COALESCE(SUM(amount_paisa), 0)
    INTO v_allocated
    FROM public.payment_allocations
   WHERE organization_id = p_organization_id
     AND booking_id = p_booking_id
     AND is_reversed = false;

  IF v_allocated > 0 THEN
    RAISE EXCEPTION 'Cannot cancel a bilty that has active allocated payments. Ask an Owner to reverse those payments first.';
  END IF;

  UPDATE public.trip_bookings
     SET is_active = false
   WHERE organization_id = p_organization_id
     AND booking_id = p_booking_id
     AND is_active = true;

  UPDATE public.bookings
     SET delivery_status = 'cancelled',
         cancelled_at = now(),
         cancelled_by = auth.uid(),
         cancel_reason = trim(p_reason)
   WHERE organization_id = p_organization_id
     AND id = p_booking_id
  RETURNING * INTO v_booking;

  RETURN jsonb_build_object('booking', to_jsonb(v_booking), 'already_cancelled', false);
END;
$$;
