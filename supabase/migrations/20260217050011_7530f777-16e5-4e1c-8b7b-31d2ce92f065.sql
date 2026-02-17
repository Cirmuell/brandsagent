-- Drop the FK constraint that prevents project creation without auth
ALTER TABLE public.projects DROP CONSTRAINT IF EXISTS projects_user_id_fkey;

-- Make user_id nullable so projects work without authentication
ALTER TABLE public.projects ALTER COLUMN user_id DROP NOT NULL;
ALTER TABLE public.projects ALTER COLUMN user_id SET DEFAULT null;