-- Fix Row-Level Security on Data Models

-- 1. STRATEGIES
ALTER TABLE public.strategies ENABLE ROW LEVEL SECURITY;

-- Drop permissive policies if they exist (they might be missing or named differently)
DROP POLICY IF EXISTS "Allow all access to strategies" ON public.strategies;

CREATE POLICY "Org members can access strategies" 
ON public.strategies FOR ALL
USING (
  project_id IN (
    SELECT id FROM public.projects WHERE org_id IN (
      SELECT org_id FROM public.organization_members WHERE user_id = auth.uid()
    )
  )
)
WITH CHECK (
  project_id IN (
    SELECT id FROM public.projects WHERE org_id IN (
      SELECT org_id FROM public.organization_members WHERE user_id = auth.uid()
    )
  )
);

-- 2. DESIGN CONCEPTS
ALTER TABLE public.design_concepts ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Allow all access to design_concepts" ON public.design_concepts;

CREATE POLICY "Org members can access design concepts" 
ON public.design_concepts FOR ALL
USING (
  project_id IN (
    SELECT id FROM public.projects WHERE org_id IN (
      SELECT org_id FROM public.organization_members WHERE user_id = auth.uid()
    )
  )
)
WITH CHECK (
  project_id IN (
    SELECT id FROM public.projects WHERE org_id IN (
      SELECT org_id FROM public.organization_members WHERE user_id = auth.uid()
    )
  )
);

-- 3. BRAND GUIDES
ALTER TABLE public.brand_guides ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Allow all access to brand_guides" ON public.brand_guides;

CREATE POLICY "Org members can access brand guides" 
ON public.brand_guides FOR ALL
USING (
  project_id IN (
    SELECT id FROM public.projects WHERE org_id IN (
      SELECT org_id FROM public.organization_members WHERE user_id = auth.uid()
    )
  )
)
WITH CHECK (
  project_id IN (
    SELECT id FROM public.projects WHERE org_id IN (
      SELECT org_id FROM public.organization_members WHERE user_id = auth.uid()
    )
  )
);

-- 4. STYLE GUIDE SAMPLES
ALTER TABLE public.style_guide_samples ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Allow all access to style_guide_samples" ON public.style_guide_samples;

CREATE POLICY "Org members can access style guide samples" 
ON public.style_guide_samples FOR ALL
USING (
  project_id IN (
    SELECT id FROM public.projects WHERE org_id IN (
      SELECT org_id FROM public.organization_members WHERE user_id = auth.uid()
    )
  )
)
WITH CHECK (
  project_id IN (
    SELECT id FROM public.projects WHERE org_id IN (
      SELECT org_id FROM public.organization_members WHERE user_id = auth.uid()
    )
  )
);

-- 5. STORAGE BUCKETS
-- training_files
DROP POLICY IF EXISTS "Allow uploads to training_files" ON storage.objects;
DROP POLICY IF EXISTS "Allow reading training_files" ON storage.objects;

CREATE POLICY "Authenticated users can upload training files"
ON storage.objects FOR INSERT
WITH CHECK (bucket_id = 'training_files' AND auth.role() = 'authenticated');

CREATE POLICY "Authenticated users can read training files"
ON storage.objects FOR SELECT
USING (bucket_id = 'training_files' AND auth.role() = 'authenticated');

CREATE POLICY "Authenticated users can delete training files"
ON storage.objects FOR DELETE
USING (bucket_id = 'training_files' AND auth.role() = 'authenticated');

-- style_guide_samples
DROP POLICY IF EXISTS "Public read style_guide_samples" ON storage.objects;
DROP POLICY IF EXISTS "Anyone upload style_guide_samples" ON storage.objects;
DROP POLICY IF EXISTS "Anyone delete style_guide_samples" ON storage.objects;

CREATE POLICY "Authenticated users can upload style guide samples"
ON storage.objects FOR INSERT
WITH CHECK (bucket_id = 'style_guide_samples' AND auth.role() = 'authenticated');

CREATE POLICY "Authenticated users can read style guide samples"
ON storage.objects FOR SELECT
USING (bucket_id = 'style_guide_samples' AND auth.role() = 'authenticated');

CREATE POLICY "Authenticated users can delete style guide samples"
ON storage.objects FOR DELETE
USING (bucket_id = 'style_guide_samples' AND auth.role() = 'authenticated');
