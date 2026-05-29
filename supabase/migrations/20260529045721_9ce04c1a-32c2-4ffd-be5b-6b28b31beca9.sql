
-- Brand Style Guide tables + storage bucket

CREATE TABLE public.style_guide_samples (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  project_id UUID,
  file_path TEXT NOT NULL,
  file_type TEXT,
  file_name TEXT,
  analysis JSONB DEFAULT '{}'::jsonb,
  thumbnail_url TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.style_guide_samples TO anon, authenticated;
GRANT ALL ON public.style_guide_samples TO service_role;

ALTER TABLE public.style_guide_samples ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Allow all access to style_guide_samples"
ON public.style_guide_samples FOR ALL USING (true) WITH CHECK (true);

CREATE TABLE public.brand_guides (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  project_id UUID,
  strategy_id UUID,
  content JSONB NOT NULL DEFAULT '{}'::jsonb,
  version INT NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.brand_guides TO anon, authenticated;
GRANT ALL ON public.brand_guides TO service_role;

ALTER TABLE public.brand_guides ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Allow all access to brand_guides"
ON public.brand_guides FOR ALL USING (true) WITH CHECK (true);

-- Storage bucket for sample brand style guides
INSERT INTO storage.buckets (id, name, public)
VALUES ('style_guide_samples', 'style_guide_samples', true)
ON CONFLICT (id) DO NOTHING;

CREATE POLICY "Public read style_guide_samples"
ON storage.objects FOR SELECT USING (bucket_id = 'style_guide_samples');

CREATE POLICY "Anyone upload style_guide_samples"
ON storage.objects FOR INSERT WITH CHECK (bucket_id = 'style_guide_samples');

CREATE POLICY "Anyone delete style_guide_samples"
ON storage.objects FOR DELETE USING (bucket_id = 'style_guide_samples');
