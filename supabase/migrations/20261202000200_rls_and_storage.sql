-- Migration 0002: Row Level Security (RLS), role helper functions, and private Storage policies.

-- Helper functions executed with definer privileges to avoid recursive RLS lookups on office_memberships
CREATE OR REPLACE FUNCTION public.is_office_member(p_office_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.office_memberships om
    WHERE om.office_id = p_office_id
      AND om.user_id = auth.uid()
      AND om.status = 'active'
  );
$$;

CREATE OR REPLACE FUNCTION public.is_office_owner(p_office_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.office_memberships om
    WHERE om.office_id = p_office_id
      AND om.user_id = auth.uid()
      AND om.role = 'owner'
      AND om.status = 'active'
  );
$$;

-- Enable RLS on every public table
ALTER TABLE public.offices ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.office_sequences ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.office_memberships ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.office_invitations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.parties ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.trucks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bookings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.trips ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.trip_bookings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.delivery_confirmations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payment_allocations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.trip_expenses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cashbook_closings ENABLE ROW LEVEL SECURITY;

-- Offices
CREATE POLICY offices_select_member ON public.offices
  FOR SELECT USING (public.is_office_member(id));

CREATE POLICY offices_update_owner ON public.offices
  FOR UPDATE USING (public.is_office_owner(id))
  WITH CHECK (public.is_office_owner(id));

-- Office Sequences (managed through RPCs; members can read)
CREATE POLICY office_sequences_select_member ON public.office_sequences
  FOR SELECT USING (public.is_office_member(office_id));

-- Office Memberships
CREATE POLICY memberships_select_same_office ON public.office_memberships
  FOR SELECT USING (public.is_office_member(office_id) OR user_id = auth.uid());

CREATE POLICY memberships_insert_owner ON public.office_memberships
  FOR INSERT WITH CHECK (public.is_office_owner(office_id));

CREATE POLICY memberships_update_owner ON public.office_memberships
  FOR UPDATE USING (public.is_office_owner(office_id))
  WITH CHECK (public.is_office_owner(office_id));

CREATE POLICY memberships_delete_owner ON public.office_memberships
  FOR DELETE USING (public.is_office_owner(office_id));

-- Office Invitations (Owner manages; invited email can read their own pending invite)
CREATE POLICY invitations_select_owner_or_invitee ON public.office_invitations
  FOR SELECT USING (
    public.is_office_owner(office_id)
    OR lower(email) = lower(COALESCE(auth.jwt() ->> 'email', ''))
  );

CREATE POLICY invitations_insert_owner ON public.office_invitations
  FOR INSERT WITH CHECK (public.is_office_owner(office_id));

CREATE POLICY invitations_update_owner ON public.office_invitations
  FOR UPDATE USING (public.is_office_owner(office_id))
  WITH CHECK (public.is_office_owner(office_id));

CREATE POLICY invitations_delete_owner ON public.office_invitations
  FOR DELETE USING (public.is_office_owner(office_id));

-- Parties (Clerk & Owner can read/create/update within their office)
CREATE POLICY parties_select_member ON public.parties
  FOR SELECT USING (public.is_office_member(office_id));

CREATE POLICY parties_insert_member ON public.parties
  FOR INSERT WITH CHECK (public.is_office_member(office_id));

CREATE POLICY parties_update_member ON public.parties
  FOR UPDATE USING (public.is_office_member(office_id))
  WITH CHECK (public.is_office_member(office_id));

-- Trucks
CREATE POLICY trucks_select_member ON public.trucks
  FOR SELECT USING (public.is_office_member(office_id));

CREATE POLICY trucks_insert_member ON public.trucks
  FOR INSERT WITH CHECK (public.is_office_member(office_id));

CREATE POLICY trucks_update_member ON public.trucks
  FOR UPDATE USING (public.is_office_member(office_id))
  WITH CHECK (public.is_office_member(office_id));

-- Bookings / Bilties
CREATE POLICY bookings_select_member ON public.bookings
  FOR SELECT USING (public.is_office_member(office_id));

CREATE POLICY bookings_insert_member ON public.bookings
  FOR INSERT WITH CHECK (public.is_office_member(office_id));

CREATE POLICY bookings_update_member ON public.bookings
  FOR UPDATE USING (public.is_office_member(office_id))
  WITH CHECK (public.is_office_member(office_id));

-- Trips
CREATE POLICY trips_select_member ON public.trips
  FOR SELECT USING (public.is_office_member(office_id));

CREATE POLICY trips_insert_member ON public.trips
  FOR INSERT WITH CHECK (public.is_office_member(office_id));

CREATE POLICY trips_update_member ON public.trips
  FOR UPDATE USING (public.is_office_member(office_id))
  WITH CHECK (public.is_office_member(office_id));

-- Trip Bookings
CREATE POLICY trip_bookings_select_member ON public.trip_bookings
  FOR SELECT USING (public.is_office_member(office_id));

CREATE POLICY trip_bookings_insert_member ON public.trip_bookings
  FOR INSERT WITH CHECK (public.is_office_member(office_id));

CREATE POLICY trip_bookings_update_member ON public.trip_bookings
  FOR UPDATE USING (public.is_office_member(office_id))
  WITH CHECK (public.is_office_member(office_id));

-- Delivery Confirmations
CREATE POLICY delivery_select_member ON public.delivery_confirmations
  FOR SELECT USING (public.is_office_member(office_id));

CREATE POLICY delivery_insert_member ON public.delivery_confirmations
  FOR INSERT WITH CHECK (public.is_office_member(office_id));

CREATE POLICY delivery_update_member ON public.delivery_confirmations
  FOR UPDATE USING (public.is_office_member(office_id))
  WITH CHECK (public.is_office_member(office_id));

-- Payments
-- Ordinary receipts/payouts can be inserted by any active office member.
-- Reversals (is_reversal = true) and marking original payment reversed are restricted to Owners!
CREATE POLICY payments_select_member ON public.payments
  FOR SELECT USING (public.is_office_member(office_id));

CREATE POLICY payments_insert_member_ordinary ON public.payments
  FOR INSERT WITH CHECK (
    public.is_office_member(office_id)
    AND (is_reversal = false OR public.is_office_owner(office_id))
  );

CREATE POLICY payments_update_owner_only ON public.payments
  FOR UPDATE USING (public.is_office_owner(office_id))
  WITH CHECK (public.is_office_owner(office_id));

-- Payment Allocations
CREATE POLICY allocations_select_member ON public.payment_allocations
  FOR SELECT USING (public.is_office_member(office_id));

CREATE POLICY allocations_insert_member ON public.payment_allocations
  FOR INSERT WITH CHECK (public.is_office_member(office_id));

CREATE POLICY allocations_update_owner_only ON public.payment_allocations
  FOR UPDATE USING (public.is_office_owner(office_id))
  WITH CHECK (public.is_office_owner(office_id));

-- Trip Expenses
CREATE POLICY trip_expenses_select_member ON public.trip_expenses
  FOR SELECT USING (public.is_office_member(office_id));

CREATE POLICY trip_expenses_insert_member ON public.trip_expenses
  FOR INSERT WITH CHECK (public.is_office_member(office_id));

CREATE POLICY trip_expenses_update_owner_only ON public.trip_expenses
  FOR UPDATE USING (public.is_office_owner(office_id))
  WITH CHECK (public.is_office_owner(office_id));

-- Cashbook Closings
CREATE POLICY cashbook_select_member ON public.cashbook_closings
  FOR SELECT USING (public.is_office_member(office_id));

CREATE POLICY cashbook_insert_member ON public.cashbook_closings
  FOR INSERT WITH CHECK (public.is_office_member(office_id));

CREATE POLICY cashbook_update_owner_only ON public.cashbook_closings
  FOR UPDATE USING (public.is_office_owner(office_id))
  WITH CHECK (public.is_office_owner(office_id));

-- Private Storage Bucket for Delivery Receipt Photos
-- Convention: object key MUST start with "<office_id>/<booking_id>/<filename>"
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'delivery-proofs',
  'delivery-proofs',
  false,
  5242880,
  ARRAY['image/jpeg', 'image/png', 'image/webp', 'application/pdf']
)
ON CONFLICT (id) DO NOTHING;

CREATE POLICY delivery_proofs_select_same_office ON storage.objects
  FOR SELECT TO authenticated
  USING (
    bucket_id = 'delivery-proofs'
    AND (storage.foldername(name))[1] ~ '^[0-9a-fA-F-]{36}$'
    AND public.is_office_member(((storage.foldername(name))[1])::uuid)
  );

CREATE POLICY delivery_proofs_insert_same_office ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'delivery-proofs'
    AND (storage.foldername(name))[1] ~ '^[0-9a-fA-F-]{36}$'
    AND public.is_office_member(((storage.foldername(name))[1])::uuid)
  );

CREATE POLICY delivery_proofs_delete_owner_only ON storage.objects
  FOR DELETE TO authenticated
  USING (
    bucket_id = 'delivery-proofs'
    AND (storage.foldername(name))[1] ~ '^[0-9a-fA-F-]{36}$'
    AND public.is_office_owner(((storage.foldername(name))[1])::uuid)
  );
