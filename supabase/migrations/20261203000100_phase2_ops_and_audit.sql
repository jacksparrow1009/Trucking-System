-- Migration 0004 (Phase 2): Safe operational corrections (cancel unpaid bilty,
-- remove undelivered bilty from active trip) while preserving full audit trail.

ALTER TABLE public.bookings
  ADD COLUMN IF NOT EXISTS cancelled_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS cancelled_by UUID REFERENCES auth.users(id),
  ADD COLUMN IF NOT EXISTS cancel_reason TEXT;

-- 1. Remove an undelivered bilty from an active trip so it can be reassigned to another gaari
CREATE OR REPLACE FUNCTION public.remove_booking_from_trip_atomic(
  p_office_id UUID,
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

  IF v_booking.delivery_status = 'delivered' THEN
    RAISE EXCEPTION 'Cannot remove a delivered bilty from its trip';
  END IF;

  SELECT *
    INTO v_tb
    FROM public.trip_bookings
   WHERE office_id = p_office_id
     AND trip_id = p_trip_id
     AND booking_id = p_booking_id
     AND is_active = true
   FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Bilty is not actively assigned to this trip';
  END IF;

  UPDATE public.trip_bookings
     SET is_active = false
   WHERE office_id = p_office_id
     AND id = v_tb.id;

  IF v_booking.delivery_status = 'in_transit' THEN
    UPDATE public.bookings
       SET delivery_status = 'booked'
     WHERE office_id = p_office_id
       AND id = p_booking_id;
  END IF;

  RETURN jsonb_build_object('removed', true, 'booking_id', p_booking_id, 'trip_id', p_trip_id);
END;
$$;

-- 2. Cancel a bilty safely (Owner or Clerk; blocked if delivered or has active payment allocations)
CREATE OR REPLACE FUNCTION public.cancel_bilty_atomic(
  p_office_id UUID,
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
  IF NOT public.is_office_member(p_office_id) THEN
    RAISE EXCEPTION 'Not authorized for this office';
  END IF;

  IF p_reason IS NULL OR char_length(trim(p_reason)) < 3 THEN
    RAISE EXCEPTION 'Provide a cancellation reason (at least 3 characters)';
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

  IF v_booking.delivery_status = 'delivered' THEN
    RAISE EXCEPTION 'Cannot cancel a bilty that has already been delivered';
  END IF;

  IF v_booking.delivery_status = 'cancelled' THEN
    RETURN jsonb_build_object('booking', to_jsonb(v_booking), 'already_cancelled', true);
  END IF;

  SELECT COALESCE(SUM(amount_paisa), 0)
    INTO v_allocated
    FROM public.payment_allocations
   WHERE office_id = p_office_id
     AND booking_id = p_booking_id
     AND is_reversed = false;

  IF v_allocated > 0 THEN
    RAISE EXCEPTION 'Cannot cancel a bilty that has active allocated payments. Ask an Owner to reverse those payments first.';
  END IF;

  -- Detach from any active trip first
  UPDATE public.trip_bookings
     SET is_active = false
   WHERE office_id = p_office_id
     AND booking_id = p_booking_id
     AND is_active = true;

  UPDATE public.bookings
     SET delivery_status = 'cancelled',
         cancelled_at = now(),
         cancelled_by = auth.uid(),
         cancel_reason = trim(p_reason)
   WHERE office_id = p_office_id
     AND id = p_booking_id
  RETURNING * INTO v_booking;

  RETURN jsonb_build_object('booking', to_jsonb(v_booking), 'already_cancelled', false);
END;
$$;
