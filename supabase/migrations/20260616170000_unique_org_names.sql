-- 1. First, automatically deduplicate any existing organization names 
-- by appending a counter (e.g. "BADCO (2)") to the duplicate ones.
WITH numbered AS (
  SELECT id, name, ROW_NUMBER() OVER(PARTITION BY name ORDER BY created_at) as rn
  FROM public.organizations
)
UPDATE public.organizations o
SET name = n.name || ' (' || n.rn || ')'
FROM numbered n
WHERE o.id = n.id AND n.rn > 1;

-- 2. Now that all names are guaranteed to be unique, we can safely apply the constraint.
ALTER TABLE public.organizations
ADD CONSTRAINT unique_org_name UNIQUE (name);
