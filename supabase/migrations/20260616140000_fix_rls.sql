-- Fix infinite recursion in organization_members SELECT policy
DROP POLICY IF EXISTS "Users can view members of their orgs" ON public.organization_members;

CREATE POLICY "Users can view members of their orgs" 
ON public.organization_members FOR SELECT 
USING (
  -- Base case: You can always see your own membership row. 
  -- This breaks the infinite recursion.
  user_id = auth.uid() 
  OR 
  -- Recursive case: You can see other members if you share an org_id
  org_id IN (
    SELECT org_id FROM public.organization_members WHERE user_id = auth.uid()
  )
);

-- Also fix the INSERT policy just in case, using the same base case logic
DROP POLICY IF EXISTS "Allow insert to org_members" ON public.organization_members;

CREATE POLICY "Allow insert to org_members" 
ON public.organization_members FOR INSERT 
WITH CHECK (
  user_id = auth.uid() 
  OR 
  org_id IN (
    SELECT org_id FROM public.organization_members 
    WHERE user_id = auth.uid() AND role IN ('owner', 'admin')
  )
);
