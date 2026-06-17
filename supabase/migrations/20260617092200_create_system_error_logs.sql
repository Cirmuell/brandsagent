CREATE TABLE public.system_error_logs (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  action TEXT NOT NULL,
  error_message TEXT NOT NULL,
  stack_trace TEXT,
  metadata JSONB DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- RLS
ALTER TABLE public.system_error_logs ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, DELETE ON public.system_error_logs TO authenticated;
GRANT SELECT, INSERT, DELETE ON public.system_error_logs TO service_role;
GRANT INSERT ON public.system_error_logs TO anon;

-- Policies
CREATE POLICY "Allow read system_error_logs for admin only"
  ON public.system_error_logs FOR SELECT
  TO authenticated
  USING (
    (SELECT public.has_role(auth.uid(), 'admin')) OR 
    (auth.jwt() ->> 'email' = 'sundaemore@gmail.com')
  );

CREATE POLICY "Allow insert system_error_logs for all"
  ON public.system_error_logs FOR INSERT
  TO authenticated, anon
  WITH CHECK (true);

CREATE POLICY "Allow delete system_error_logs for admin only"
  ON public.system_error_logs FOR DELETE
  TO authenticated
  USING (
    (SELECT public.has_role(auth.uid(), 'admin')) OR 
    (auth.jwt() ->> 'email' = 'sundaemore@gmail.com')
  );

CREATE INDEX idx_system_error_logs_created_at ON public.system_error_logs(created_at DESC);
