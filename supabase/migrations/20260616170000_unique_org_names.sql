-- Add unique constraint to organization names to prevent duplicates
ALTER TABLE public.organizations
ADD CONSTRAINT unique_org_name UNIQUE (name);
