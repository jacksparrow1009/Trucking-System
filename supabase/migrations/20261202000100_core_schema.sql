-- Maripur Truck Adda Transport Management System
-- Migration 0001: Core multi-tenant schema with integer paisa money,
-- composite same-office foreign keys, idempotency constraints, and operational invariants.

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 1. Offices (independent transport companies / addas)
CREATE TABLE public.offices (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL CHECK (char_length(trim(name)) >= 2),
  adda_location TEXT NOT NULL DEFAULT 'Maripur Truck Adda, Karachi',
  phone TEXT,
  address TEXT,
  bilty_prefix TEXT NOT NULL DEFAULT 'BLT' CHECK (char_length(trim(bilty_prefix)) BETWEEN 1 AND 10),
  initial_opening_cash_paisa BIGINT NOT NULL DEFAULT 0,
  label_config JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 2. Per-office atomic sequences (concurrency-safe numbering)
CREATE TABLE public.office_sequences (
  office_id UUID PRIMARY KEY REFERENCES public.offices(id) ON DELETE CASCADE,
  last_bilty_seq BIGINT NOT NULL DEFAULT 0 CHECK (last_bilty_seq >= 0),
  last_trip_seq BIGINT NOT NULL DEFAULT 0 CHECK (last_trip_seq >= 0),
  last_receipt_seq BIGINT NOT NULL DEFAULT 0 CHECK (last_receipt_seq >= 0)
);

-- 3. Staff memberships (Owner and Clerk roles)
CREATE TABLE public.office_memberships (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  office_id UUID NOT NULL REFERENCES public.offices(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL CHECK (char_length(trim(full_name)) >= 1),
  email TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('owner', 'clerk')),
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'disabled')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (office_id, user_id),
  UNIQUE (office_id, id)
);

CREATE INDEX idx_office_memberships_user ON public.office_memberships (user_id, status);

-- 4. Staff invitations
CREATE TABLE public.office_invitations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  office_id UUID NOT NULL REFERENCES public.offices(id) ON DELETE CASCADE,
  email TEXT NOT NULL,
  full_name TEXT NOT NULL DEFAULT '',
  role TEXT NOT NULL CHECK (role IN ('owner', 'clerk')),
  token UUID NOT NULL UNIQUE DEFAULT gen_random_uuid(),
  invited_by UUID REFERENCES auth.users(id),
  accepted_at TIMESTAMPTZ,
  expires_at TIMESTAMPTZ NOT NULL DEFAULT (now() + interval '14 days'),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (office_id, id)
);

-- 5. Parties (Customers / Senders / Receivers / Truck Owners / Drivers)
CREATE TABLE public.parties (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  office_id UUID NOT NULL REFERENCES public.offices(id) ON DELETE CASCADE,
  name TEXT NOT NULL CHECK (char_length(trim(name)) >= 1),
  party_type TEXT NOT NULL DEFAULT 'customer' CHECK (party_type IN ('customer', 'truck_owner', 'driver', 'both')),
  phone TEXT,
  city TEXT,
  address TEXT,
  notes TEXT,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (office_id, id)
);

CREATE INDEX idx_parties_office_name ON public.parties (office_id, lower(name));

-- 6. Trucks / Gaaris
CREATE TABLE public.trucks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  office_id UUID NOT NULL REFERENCES public.offices(id) ON DELETE CASCADE,
  registration_no TEXT NOT NULL CHECK (char_length(trim(registration_no)) >= 2),
  ownership_type TEXT NOT NULL DEFAULT 'hired' CHECK (ownership_type IN ('owned', 'hired', 'commission')),
  owner_party_id UUID,
  vehicle_type TEXT,
  default_driver_name TEXT,
  default_driver_phone TEXT,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (office_id, id),
  UNIQUE (office_id, registration_no),
  CONSTRAINT fk_trucks_owner_party_same_office
    FOREIGN KEY (office_id, owner_party_id) REFERENCES public.parties(office_id, id)
);

-- 7. Bookings / Bilties
CREATE TABLE public.bookings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  office_id UUID NOT NULL REFERENCES public.offices(id) ON DELETE CASCADE,
  bilty_number TEXT NOT NULL,
  booking_date DATE NOT NULL DEFAULT ((now() AT TIME ZONE 'Asia/Karachi')::date),
  sender_party_id UUID NOT NULL,
  receiver_party_id UUID NOT NULL,
  payer_party_id UUID NOT NULL,
  payer_role TEXT NOT NULL CHECK (payer_role IN ('sender', 'receiver', 'other')),
  origin TEXT NOT NULL DEFAULT 'Karachi',
  destination TEXT NOT NULL,
  goods_description TEXT NOT NULL,
  package_count INTEGER NOT NULL CHECK (package_count > 0),
  weight_kg NUMERIC(10, 2) CHECK (weight_kg IS NULL OR weight_kg >= 0),
  sender_phone TEXT,
  receiver_phone TEXT,
  agreed_freight_paisa BIGINT NOT NULL CHECK (agreed_freight_paisa >= 0),
  delivery_status TEXT NOT NULL DEFAULT 'booked' CHECK (delivery_status IN ('booked', 'in_transit', 'delivered', 'cancelled')),
  notes TEXT,
  idempotency_key UUID NOT NULL,
  created_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (office_id, id),
  UNIQUE (office_id, bilty_number),
  UNIQUE (office_id, idempotency_key),
  CONSTRAINT fk_bookings_sender_same_office
    FOREIGN KEY (office_id, sender_party_id) REFERENCES public.parties(office_id, id),
  CONSTRAINT fk_bookings_receiver_same_office
    FOREIGN KEY (office_id, receiver_party_id) REFERENCES public.parties(office_id, id),
  CONSTRAINT fk_bookings_payer_same_office
    FOREIGN KEY (office_id, payer_party_id) REFERENCES public.parties(office_id, id)
);

CREATE INDEX idx_bookings_office_date ON public.bookings (office_id, booking_date DESC, created_at DESC);
CREATE INDEX idx_bookings_office_payer ON public.bookings (office_id, payer_party_id);
CREATE INDEX idx_bookings_office_status ON public.bookings (office_id, delivery_status);

-- 8. Trips / Dispatches (Owned, Hired, or Commission-only per trip)
CREATE TABLE public.trips (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  office_id UUID NOT NULL REFERENCES public.offices(id) ON DELETE CASCADE,
  trip_number TEXT NOT NULL,
  trip_date DATE NOT NULL DEFAULT ((now() AT TIME ZONE 'Asia/Karachi')::date),
  arrangement TEXT NOT NULL CHECK (arrangement IN ('owned', 'hired', 'commission')),
  truck_id UUID,
  truck_number TEXT NOT NULL,
  driver_name TEXT NOT NULL,
  driver_phone TEXT,
  driver_party_id UUID,
  truck_owner_party_id UUID,
  route_origin TEXT NOT NULL DEFAULT 'Karachi',
  route_destination TEXT NOT NULL,
  agreed_hire_paisa BIGINT NOT NULL DEFAULT 0 CHECK (agreed_hire_paisa >= 0),
  commission_paisa BIGINT NOT NULL DEFAULT 0 CHECK (commission_paisa >= 0),
  commission_payer_party_id UUID,
  status TEXT NOT NULL DEFAULT 'dispatched' CHECK (status IN ('dispatched', 'completed', 'cancelled')),
  notes TEXT,
  idempotency_key UUID NOT NULL,
  created_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (office_id, id),
  UNIQUE (office_id, trip_number),
  UNIQUE (office_id, idempotency_key),
  CONSTRAINT fk_trips_truck_same_office
    FOREIGN KEY (office_id, truck_id) REFERENCES public.trucks(office_id, id),
  CONSTRAINT fk_trips_driver_party_same_office
    FOREIGN KEY (office_id, driver_party_id) REFERENCES public.parties(office_id, id),
  CONSTRAINT fk_trips_truck_owner_same_office
    FOREIGN KEY (office_id, truck_owner_party_id) REFERENCES public.parties(office_id, id),
  CONSTRAINT fk_trips_commission_payer_same_office
    FOREIGN KEY (office_id, commission_payer_party_id) REFERENCES public.parties(office_id, id),
  CONSTRAINT chk_trips_hired_requires_owner
    CHECK (arrangement <> 'hired' OR truck_owner_party_id IS NOT NULL)
);

CREATE INDEX idx_trips_office_date ON public.trips (office_id, trip_date DESC, created_at DESC);
CREATE INDEX idx_trips_office_truck_no ON public.trips (office_id, lower(truck_number));

-- 9. Trip Bookings (Multi-stop manifest; prevents one booking on two active trips simultaneously)
CREATE TABLE public.trip_bookings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  office_id UUID NOT NULL REFERENCES public.offices(id) ON DELETE CASCADE,
  trip_id UUID NOT NULL,
  booking_id UUID NOT NULL,
  stop_order INTEGER NOT NULL DEFAULT 1 CHECK (stop_order > 0),
  stop_city TEXT NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT true,
  assigned_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (office_id, id),
  UNIQUE (office_id, trip_id, booking_id),
  CONSTRAINT fk_trip_bookings_trip_same_office
    FOREIGN KEY (office_id, trip_id) REFERENCES public.trips(office_id, id) ON DELETE CASCADE,
  CONSTRAINT fk_trip_bookings_booking_same_office
    FOREIGN KEY (office_id, booking_id) REFERENCES public.bookings(office_id, id)
);

-- Critical invariant: a booking cannot be attached to two active trips at once.
CREATE UNIQUE INDEX uq_trip_bookings_one_active_trip
  ON public.trip_bookings (office_id, booking_id)
  WHERE is_active = true;

CREATE INDEX idx_trip_bookings_trip ON public.trip_bookings (office_id, trip_id);

-- 10. Delivery Confirmations (one per booking, optional private receipt photo)
CREATE TABLE public.delivery_confirmations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  office_id UUID NOT NULL REFERENCES public.offices(id) ON DELETE CASCADE,
  booking_id UUID NOT NULL,
  trip_id UUID,
  receiver_name TEXT NOT NULL CHECK (char_length(trim(receiver_name)) >= 1),
  delivered_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  receipt_photo_path TEXT,
  notes TEXT,
  confirmed_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (office_id, id),
  UNIQUE (office_id, booking_id),
  CONSTRAINT fk_delivery_booking_same_office
    FOREIGN KEY (office_id, booking_id) REFERENCES public.bookings(office_id, id),
  CONSTRAINT fk_delivery_trip_same_office
    FOREIGN KEY (office_id, trip_id) REFERENCES public.trips(office_id, id)
);

-- 11. Payments (Immutable posted receipts & payouts; corrections use linked reversals)
CREATE TABLE public.payments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  office_id UUID NOT NULL REFERENCES public.offices(id) ON DELETE CASCADE,
  receipt_number TEXT NOT NULL,
  payment_date DATE NOT NULL DEFAULT ((now() AT TIME ZONE 'Asia/Karachi')::date),
  direction TEXT NOT NULL CHECK (direction IN ('receipt', 'payout')),
  method TEXT NOT NULL CHECK (method IN ('cash', 'bank_transfer', 'cheque', 'digital')),
  purpose TEXT NOT NULL CHECK (
    purpose IN (
      'customer_freight',
      'truck_hire_payment',
      'commission_receipt',
      'driver_advance',
      'driver_advance_return',
      'trip_expense_direct',
      'office_expense',
      'other'
    )
  ),
  party_id UUID,
  trip_id UUID,
  amount_paisa BIGINT NOT NULL CHECK (amount_paisa > 0),
  reference_no TEXT,
  notes TEXT,
  idempotency_key UUID NOT NULL,
  is_reversal BOOLEAN NOT NULL DEFAULT false,
  reverses_payment_id UUID,
  reversed_at TIMESTAMPTZ,
  reversed_by UUID REFERENCES auth.users(id),
  reversal_reason TEXT,
  created_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (office_id, id),
  UNIQUE (office_id, receipt_number),
  UNIQUE (office_id, idempotency_key),
  CONSTRAINT fk_payments_party_same_office
    FOREIGN KEY (office_id, party_id) REFERENCES public.parties(office_id, id),
  CONSTRAINT fk_payments_trip_same_office
    FOREIGN KEY (office_id, trip_id) REFERENCES public.trips(office_id, id),
  CONSTRAINT fk_payments_reverses_same_office
    FOREIGN KEY (office_id, reverses_payment_id) REFERENCES public.payments(office_id, id),
  CONSTRAINT chk_payments_reversal_link
    CHECK (
      (is_reversal = false AND reverses_payment_id IS NULL)
      OR (is_reversal = true AND reverses_payment_id IS NOT NULL)
    )
);

CREATE INDEX idx_payments_office_date ON public.payments (office_id, payment_date DESC, created_at DESC);
CREATE INDEX idx_payments_office_party ON public.payments (office_id, party_id);
CREATE INDEX idx_payments_office_trip ON public.payments (office_id, trip_id);
CREATE UNIQUE INDEX uq_payments_single_reversal ON public.payments (office_id, reverses_payment_id)
  WHERE reverses_payment_id IS NOT NULL;

-- 12. Payment Allocations (Supports partial payments, multi-bilty payments, and later allocation)
CREATE TABLE public.payment_allocations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  office_id UUID NOT NULL REFERENCES public.offices(id) ON DELETE CASCADE,
  payment_id UUID NOT NULL,
  booking_id UUID NOT NULL,
  amount_paisa BIGINT NOT NULL CHECK (amount_paisa > 0),
  allocated_by UUID REFERENCES auth.users(id),
  allocated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  is_reversed BOOLEAN NOT NULL DEFAULT false,
  reversed_at TIMESTAMPTZ,
  UNIQUE (office_id, id),
  CONSTRAINT fk_allocations_payment_same_office
    FOREIGN KEY (office_id, payment_id) REFERENCES public.payments(office_id, id),
  CONSTRAINT fk_allocations_booking_same_office
    FOREIGN KEY (office_id, booking_id) REFERENCES public.bookings(office_id, id)
);

CREATE INDEX idx_allocations_payment ON public.payment_allocations (office_id, payment_id) WHERE is_reversed = false;
CREATE INDEX idx_allocations_booking ON public.payment_allocations (office_id, booking_id) WHERE is_reversed = false;

-- 13. Trip Expenses (For owned trucks; tracks whether funded from driver advance or paid directly by office)
CREATE TABLE public.trip_expenses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  office_id UUID NOT NULL REFERENCES public.offices(id) ON DELETE CASCADE,
  trip_id UUID NOT NULL,
  expense_date DATE NOT NULL DEFAULT ((now() AT TIME ZONE 'Asia/Karachi')::date),
  category TEXT NOT NULL CHECK (
    category IN ('diesel', 'toll', 'driver_bhatta', 'repair', 'loading_unloading', 'police_challan', 'other')
  ),
  description TEXT NOT NULL,
  amount_paisa BIGINT NOT NULL CHECK (amount_paisa > 0),
  funding_source TEXT NOT NULL CHECK (funding_source IN ('driver_advance', 'office_direct')),
  linked_payment_id UUID,
  idempotency_key UUID NOT NULL,
  is_reversed BOOLEAN NOT NULL DEFAULT false,
  reversed_at TIMESTAMPTZ,
  reversed_by UUID REFERENCES auth.users(id),
  reversal_reason TEXT,
  created_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (office_id, id),
  UNIQUE (office_id, idempotency_key),
  CONSTRAINT fk_trip_expenses_trip_same_office
    FOREIGN KEY (office_id, trip_id) REFERENCES public.trips(office_id, id),
  CONSTRAINT fk_trip_expenses_payment_same_office
    FOREIGN KEY (office_id, linked_payment_id) REFERENCES public.payments(office_id, id)
);

CREATE INDEX idx_trip_expenses_trip ON public.trip_expenses (office_id, trip_id);

-- 14. Daily Cashbook Closings
CREATE TABLE public.cashbook_closings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  office_id UUID NOT NULL REFERENCES public.offices(id) ON DELETE CASCADE,
  closing_date DATE NOT NULL,
  opening_cash_paisa BIGINT NOT NULL,
  cash_received_paisa BIGINT NOT NULL,
  cash_paid_paisa BIGINT NOT NULL,
  expected_closing_paisa BIGINT NOT NULL,
  actual_count_paisa BIGINT NOT NULL,
  difference_paisa BIGINT NOT NULL,
  notes TEXT,
  closed_by UUID REFERENCES auth.users(id),
  closed_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (office_id, id),
  UNIQUE (office_id, closing_date)
);

-- Enforce allocation bounds at database trigger level (defense in depth alongside RPCs)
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

  SELECT id, office_id, direction, purpose, amount_paisa, is_reversal, reversed_at
    INTO v_payment
    FROM public.payments
   WHERE id = NEW.payment_id AND office_id = NEW.office_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Payment not found in office %', NEW.office_id;
  END IF;

  IF v_payment.direction <> 'receipt' OR v_payment.purpose <> 'customer_freight' THEN
    RAISE EXCEPTION 'Only customer freight receipts can be allocated to bilties';
  END IF;

  IF v_payment.is_reversal OR v_payment.reversed_at IS NOT NULL THEN
    RAISE EXCEPTION 'Cannot allocate a reversed payment';
  END IF;

  SELECT id, office_id, agreed_freight_paisa, delivery_status
    INTO v_booking
    FROM public.bookings
   WHERE id = NEW.booking_id AND office_id = NEW.office_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Bilty not found in office %', NEW.office_id;
  END IF;

  IF v_booking.delivery_status = 'cancelled' THEN
    RAISE EXCEPTION 'Cannot allocate payment to a cancelled bilty';
  END IF;

  SELECT COALESCE(SUM(amount_paisa), 0)
    INTO v_payment_allocated
    FROM public.payment_allocations
   WHERE office_id = NEW.office_id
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
   WHERE office_id = NEW.office_id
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

CREATE TRIGGER validate_payment_allocation_before_write
  BEFORE INSERT OR UPDATE ON public.payment_allocations
  FOR EACH ROW
  EXECUTE FUNCTION public.trg_validate_payment_allocation();

-- Prevent destructive modification or deletion of posted payments (history must be preserved via reversals)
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
       OR OLD.office_id <> NEW.office_id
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

CREATE TRIGGER protect_posted_payments_immutability
  BEFORE UPDATE OR DELETE ON public.payments
  FOR EACH ROW
  EXECUTE FUNCTION public.trg_protect_posted_payments();
