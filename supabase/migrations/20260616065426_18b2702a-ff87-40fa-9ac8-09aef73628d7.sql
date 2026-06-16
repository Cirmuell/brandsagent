
-- Security definer helper to avoid recursive RLS on organization_members
CREATE OR REPLACE FUNCTION public.is_org_member(_user_id uuid, _org_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.organization_members
    WHERE user_id = _user_id AND org_id = _org_id
  )
$$;

CREATE OR REPLACE FUNCTION public.is_org_admin(_user_id uuid, _org_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.organization_members
    WHERE user_id = _user_id
      AND org_id = _org_id
      AND role IN ('owner', 'admin')
  )
$$;

DROP POLICY IF EXISTS "Users can view members of their orgs" ON public.organization_members;
CREATE POLICY "Users can view members of their orgs"
ON public.organization_members FOR SELECT
TO authenticated
USING (
  user_id = auth.uid()
  OR public.is_org_member(auth.uid(), org_id)
);

DROP POLICY IF EXISTS "Allow insert to org_members" ON public.organization_members;
CREATE POLICY "Allow insert to org_members"
ON public.organization_members FOR INSERT
TO authenticated
WITH CHECK (
  user_id = auth.uid()
  OR public.is_org_admin(auth.uid(), org_id)
);
