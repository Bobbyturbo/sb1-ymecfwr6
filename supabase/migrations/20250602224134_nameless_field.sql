-- Drop existing storage policies
DROP POLICY IF EXISTS "storage_select" ON storage.objects;
DROP POLICY IF EXISTS "storage_insert" ON storage.objects;
DROP POLICY IF EXISTS "storage_update" ON storage.objects;
DROP POLICY IF EXISTS "storage_delete" ON storage.objects;

-- Create storage policies
CREATE POLICY "storage_select" ON storage.objects
  FOR SELECT TO public
  USING (bucket_id IN ('videos', 'tracks'));

CREATE POLICY "storage_insert" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    (bucket_id = 'videos' OR bucket_id = 'tracks') AND
    STARTS_WITH(name, auth.uid()::text || '/')
  );

CREATE POLICY "storage_update" ON storage.objects
  FOR UPDATE TO authenticated
  USING (
    (bucket_id = 'videos' OR bucket_id = 'tracks') AND
    owner = auth.uid()
  );

CREATE POLICY "storage_delete" ON storage.objects
  FOR DELETE TO authenticated
  USING (
    (bucket_id = 'videos' OR bucket_id = 'tracks') AND
    owner = auth.uid()
  );

-- Configure buckets
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
  ('videos', 'videos', true, 52428800, ARRAY['video/mp4', 'video/webm']),
  ('tracks', 'tracks', true, 52428800, ARRAY['audio/mpeg', 'audio/wav'])
ON CONFLICT (id) DO UPDATE
SET 
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

-- Enable RLS
ALTER TABLE storage.objects ENABLE ROW LEVEL SECURITY;

-- Grant necessary permissions
GRANT ALL ON storage.objects TO authenticated;
GRANT ALL ON storage.buckets TO authenticated;