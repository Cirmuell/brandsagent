
-- Create training_files storage bucket if it doesn't exist
INSERT INTO storage.buckets (id, name, public)
VALUES ('training_files', 'training_files', false)
ON CONFLICT (id) DO NOTHING;

-- Allow anyone to upload (for dev; tighten with auth later)
CREATE POLICY "Allow uploads to training_files"
ON storage.objects FOR INSERT
WITH CHECK (bucket_id = 'training_files');

CREATE POLICY "Allow reading training_files"
ON storage.objects FOR SELECT
USING (bucket_id = 'training_files');
