-- Create organizations table
CREATE TABLE public.organizations (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.organizations ENABLE ROW LEVEL SECURITY;

-- Create organization_members table
CREATE TABLE public.organization_members (
  org_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  user_id UUID NOT NULL, -- references auth.users in practice
  role TEXT NOT NULL DEFAULT 'member', -- 'owner', 'admin', 'member'
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (org_id, user_id)
);

ALTER TABLE public.organization_members ENABLE ROW LEVEL SECURITY;

-- Add org_id to projects
ALTER TABLE public.projects 
ADD COLUMN org_id UUID REFERENCES public.organizations(id) ON DELETE SET NULL;

-- --- RLS Policies ---

-- Organizations: Users can view orgs they belong to
CREATE POLICY "Users can view their organizations" 
ON public.organizations FOR SELECT 
USING (
  id IN (SELECT org_id FROM public.organization_members WHERE user_id = auth.uid())
);

-- Organizations: Users can create orgs
CREATE POLICY "Users can create organizations" 
ON public.organizations FOR INSERT 
WITH CHECK (true);

-- Organization Members: Users can view members of their orgs
CREATE POLICY "Users can view members of their orgs" 
ON public.organization_members FOR SELECT 
USING (
  org_id IN (SELECT org_id FROM public.organization_members WHERE user_id = auth.uid())
);

-- Organization Members: Users can insert if they are an owner/admin (simplified to allow anyone to join for now if they have an invite, or system function handles it)
-- For this prototype, we'll allow insert if they are authenticated (to allow initial creation)
CREATE POLICY "Allow insert to org_members" 
ON public.organization_members FOR INSERT 
WITH CHECK (auth.uid() = user_id OR org_id IN (SELECT org_id FROM public.organization_members WHERE user_id = auth.uid() AND role IN ('owner', 'admin')));

-- Update Projects policies to allow org members
-- Previously it might have been user_id = auth.uid() or public.
-- We add an OR condition for org_id.
-- Note: existing policies on projects might need to be dropped first if they conflict, but we'll add a permissive one for orgs.
CREATE POLICY "Org members can select projects" 
ON public.projects FOR SELECT 
USING (
  org_id IN (SELECT org_id FROM public.organization_members WHERE user_id = auth.uid())
);

CREATE POLICY "Org members can update projects" 
ON public.projects FOR UPDATE 
USING (
  org_id IN (SELECT org_id FROM public.organization_members WHERE user_id = auth.uid())
);
