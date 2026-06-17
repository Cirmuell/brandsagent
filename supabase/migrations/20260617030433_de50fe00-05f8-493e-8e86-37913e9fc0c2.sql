CREATE TABLE public.test_email_logs (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  recipient TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('success','failure')),
  provider_id TEXT,
  error_message TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT ON public.test_email_logs TO authenticated;
GRANT ALL ON public.test_email_logs TO service_role;

ALTER TABLE public.test_email_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users view own test email logs"
  ON public.test_email_logs FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users insert own test email logs"
  ON public.test_email_logs FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE INDEX idx_test_email_logs_user_created ON public.test_email_logs(user_id, created_at DESC);