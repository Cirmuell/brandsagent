CREATE TABLE public.uiux_documents (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  project_id UUID REFERENCES public.projects(id) ON DELETE CASCADE,
  strategy_id UUID REFERENCES public.strategies(id) ON DELETE CASCADE,
  doc_type TEXT NOT NULL,
  content TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Unique constraint so we only have one doc of a specific type per strategy
ALTER TABLE public.uiux_documents ADD CONSTRAINT unique_strategy_doc_type UNIQUE (strategy_id, doc_type);

ALTER TABLE public.uiux_documents ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view their own uiux documents"
ON public.uiux_documents FOR SELECT
USING (
  EXISTS (
    SELECT 1 FROM public.projects p
    JOIN public.organizations o ON p.org_id = o.id
    LEFT JOIN public.organization_members tm ON o.id = tm.org_id
    WHERE p.id = uiux_documents.project_id
    AND (o.owner_id = auth.uid() OR tm.user_id = auth.uid())
  )
);

CREATE POLICY "Users can insert their own uiux documents"
ON public.uiux_documents FOR INSERT
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.projects p
    JOIN public.organizations o ON p.org_id = o.id
    LEFT JOIN public.organization_members tm ON o.id = tm.org_id
    WHERE p.id = uiux_documents.project_id
    AND (o.owner_id = auth.uid() OR tm.user_id = auth.uid())
  )
);

CREATE POLICY "Users can update their own uiux documents"
ON public.uiux_documents FOR UPDATE
USING (
  EXISTS (
    SELECT 1 FROM public.projects p
    JOIN public.organizations o ON p.org_id = o.id
    LEFT JOIN public.organization_members tm ON o.id = tm.org_id
    WHERE p.id = uiux_documents.project_id
    AND (o.owner_id = auth.uid() OR tm.user_id = auth.uid())
  )
);

CREATE POLICY "Users can delete their own uiux documents"
ON public.uiux_documents FOR DELETE
USING (
  EXISTS (
    SELECT 1 FROM public.projects p
    JOIN public.organizations o ON p.org_id = o.id
    LEFT JOIN public.organization_members tm ON o.id = tm.org_id
    WHERE p.id = uiux_documents.project_id
    AND (o.owner_id = auth.uid() OR tm.user_id = auth.uid())
  )
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.uiux_documents TO anon, authenticated;
