-- ============================================================================
-- Trucking Desk — Staff Phone Compulsory, Invitation Email Optional
-- Safe, idempotent migration for existing and new databases.
-- ============================================================================

-- 1. Add phone column and make email optional on organization_invitations
ALTER TABLE public.organization_invitations
  ADD COLUMN IF NOT EXISTS phone TEXT NOT NULL DEFAULT '';

ALTER TABLE public.organization_invitations
  ALTER COLUMN email DROP NOT NULL;

-- 2. Add optional phone column on organization_memberships so accepted staff keep their phone
ALTER TABLE public.organization_memberships
  ADD COLUMN IF NOT EXISTS phone TEXT;

-- 3. Update RLS policy on organization_invitations to safely handle NULL/empty email
DROP POLICY IF EXISTS invitations_select_org_owner_or_invitee ON public.organization_invitations;
CREATE POLICY invitations_select_org_owner_or_invitee ON public.organization_invitations
  FOR SELECT USING (
    public.is_org_owner(organization_id)
    OR (
      email IS NOT NULL
      AND trim(email) <> ''
      AND lower(email) = lower(COALESCE(auth.jwt() ->> 'email', ''))
    )
  );

-- 4. Update accept_organization_invitation RPC:
--    Only enforce email match when the owner specified an email on the invitation.
--    Copy invitation phone onto the resulting staff membership.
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

  IF v_inv.email IS NOT NULL AND trim(v_inv.email) <> '' AND lower(v_inv.email) <> v_email THEN
    RAISE EXCEPTION 'This invitation was issued for %, not %', v_inv.email, v_email;
  END IF;

  INSERT INTO public.organization_memberships (
    organization_id,
    user_id,
    full_name,
    email,
    phone,
    role,
    status
  )
  VALUES (
    v_inv.organization_id,
    v_user_id,
    COALESCE(NULLIF(trim(p_full_name), ''), NULLIF(trim(v_inv.full_name), ''), v_email),
    v_email,
    NULLIF(trim(v_inv.phone), ''),
    v_inv.role,
    'active'
  )
  ON CONFLICT (organization_id, user_id) DO UPDATE
    SET role = EXCLUDED.role,
        status = 'active',
        full_name = EXCLUDED.full_name,
        phone = COALESCE(EXCLUDED.phone, public.organization_memberships.phone)
  RETURNING * INTO v_membership;

  UPDATE public.organization_invitations
     SET accepted_at = now()
   WHERE id = v_inv.id;

  RETURN v_membership;
END;
$$;

GRANT EXECUTE ON FUNCTION public.accept_organization_invitation(UUID, TEXT) TO authenticated;
