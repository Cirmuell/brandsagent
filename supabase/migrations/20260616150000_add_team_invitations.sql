CREATE TABLE public.team_invitations (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  org_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  email TEXT NOT NULL,
  token UUID NOT NULL DEFAULT gen_random_uuid() UNIQUE,
  status TEXT NOT NULL DEFAULT 'pending',
  invited_by UUID NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.team_invitations ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view invites for their orgs" 
ON public.team_invitations FOR SELECT 
USING (
  org_id IN (
    SELECT org_id FROM public.organization_members WHERE user_id = auth.uid()
  )
);

CREATE POLICY "Admins/Owners can create invites" 
ON public.team_invitations FOR INSERT 
WITH CHECK (
  org_id IN (
    SELECT org_id FROM public.organization_members WHERE user_id = auth.uid() AND role IN ('owner', 'admin')
  )
);

CREATE POLICY "Admins/Owners can delete invites" 
ON public.team_invitations FOR DELETE 
USING (
  org_id IN (
    SELECT org_id FROM public.organization_members WHERE user_id = auth.uid() AND role IN ('owner', 'admin')
  )
);

-- RPC Function to safely accept an invite bypassing RLS
CREATE OR REPLACE FUNCTION public.accept_team_invite(invite_token UUID)
RETURNS UUID AS $$
DECLARE
  v_invite RECORD;
  v_user_id UUID;
BEGIN
  -- Get the current authenticated user
  v_user_id := auth.uid();
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  -- Find the valid pending invite
  SELECT * INTO v_invite
  FROM public.team_invitations
  WHERE token = invite_token AND status = 'pending'
  FOR UPDATE; -- lock the row to prevent race conditions

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Invalid or expired invitation';
  END IF;

  -- Update invite status
  UPDATE public.team_invitations
  SET status = 'accepted', updated_at = now()
  WHERE id = v_invite.id;

  -- Add user to organization
  -- Using ON CONFLICT DO NOTHING in case they are already a member
  INSERT INTO public.organization_members (org_id, user_id, role)
  VALUES (v_invite.org_id, v_user_id, 'member')
  ON CONFLICT (org_id, user_id) DO NOTHING;

  RETURN v_invite.org_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- RPC Function to safely get invite details for the UI before accepting
CREATE OR REPLACE FUNCTION public.get_invite_details(invite_token UUID)
RETURNS TABLE (org_name TEXT, inviter_email TEXT) AS $$
BEGIN
  RETURN QUERY
  SELECT o.name, p.email
  FROM public.team_invitations i
  JOIN public.organizations o ON i.org_id = o.id
  LEFT JOIN public.profiles p ON i.invited_by = p.id
  WHERE i.token = invite_token AND i.status = 'pending';
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
