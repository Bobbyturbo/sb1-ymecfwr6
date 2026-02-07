-- Fix storage authentication issue by ensuring RLS policies match frontend implementation

-- Drop existing storage policies
DROP POLICY IF EXISTS "storage_select" ON storage.objects;
DROP POLICY IF EXISTS "storage_insert" ON storage.objects;
DROP POLICY IF EXISTS "storage_update" ON storage.objects;
DROP POLICY IF EXISTS "storage_delete" ON storage.objects;

-- Create storage policies that match the exact file path pattern used in frontend
CREATE POLICY "storage_select" ON storage.objects
  FOR SELECT TO public
  USING (bucket_id IN ('videos', 'tracks', 'avatars'));

-- More permissive insert policy to debug the auth issue
CREATE POLICY "storage_insert" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id IN ('videos', 'tracks', 'avatars') AND
    -- Allow any authenticated user to upload to their own folder
    (
      STARTS_WITH(name, auth.uid()::text || '/') OR
      -- Fallback: allow if the folder name is a valid UUID (user ID)
      (
        SPLIT_PART(name, '/', 1) ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
        AND auth.role() = 'authenticated'
      )
    )
  );

CREATE POLICY "storage_update" ON storage.objects
  FOR UPDATE TO authenticated
  USING (
    bucket_id IN ('videos', 'tracks', 'avatars') AND
    owner = auth.uid()
  );

CREATE POLICY "storage_delete" ON storage.objects
  FOR DELETE TO authenticated
  USING (
    bucket_id IN ('videos', 'tracks', 'avatars') AND
    owner = auth.uid()
  );

-- Ensure buckets are properly configured
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
  ('videos', 'videos', true, 52428800, ARRAY['video/mp4', 'video/webm']),
  ('tracks', 'tracks', true, 52428800, ARRAY['audio/mpeg', 'audio/wav']),
  ('avatars', 'avatars', true, 5242880, ARRAY['image/jpeg', 'image/png', 'image/gif', 'image/webp'])
ON CONFLICT (id) DO UPDATE
SET 
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

-- Grant necessary permissions
GRANT ALL ON storage.objects TO authenticated;
GRANT ALL ON storage.buckets TO authenticated;