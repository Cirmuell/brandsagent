
-- Design concepts table for the Design Studio
CREATE TABLE public.design_concepts (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  project_id uuid REFERENCES public.projects(id) ON DELETE CASCADE,
  type text NOT NULL DEFAULT 'logo',
  title text,
  description text,
  image_url text,
  rationale text,
  vector_data jsonb DEFAULT '{}'::jsonb,
  colors jsonb DEFAULT '[]'::jsonb,
  typography jsonb DEFAULT '{}'::jsonb,
  status text NOT NULL DEFAULT 'draft',
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.design_concepts ENABLE ROW LEVEL SECURITY;

-- For now, allow all access (no auth yet)
CREATE POLICY "Allow all access to design_concepts"
  ON public.design_concepts FOR ALL
  USING (true)
  WITH CHECK (true);

-- Index for project lookups
CREATE INDEX idx_design_concepts_project ON public.design_concepts(project_id);
CREATE INDEX idx_design_concepts_type ON public.design_concepts(type);
