-- Drop existing storage policies
DROP POLICY IF EXISTS "storage_access_policy" ON storage.objects;
DROP POLICY IF EXISTS "storage_modify_policy" ON storage.objects;

-- Create storage policies for group-based access
CREATE POLICY "storage_select_policy" ON storage.objects
  FOR SELECT TO authenticated
  USING (
    bucket_id IN ('images', 'videos', 'tracks') AND
    EXISTS (
      SELECT 1 FROM group_members
      WHERE group_id = CAST(SPLIT_PART(name, '/', 1) AS UUID)
      AND user_id = auth.uid()
    )
  );

CREATE POLICY "storage_insert_policy" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id IN ('images', 'videos', 'tracks') AND
    EXISTS (
      SELECT 1 FROM group_members
      WHERE group_id = CAST(SPLIT_PART(name, '/', 1) AS UUID)
      AND user_id = auth.uid()
    )
  );

CREATE POLICY "storage_update_policy" ON storage.objects
  FOR UPDATE TO authenticated
  USING (owner = auth.uid());

CREATE POLICY "storage_delete_policy" ON storage.objects
  FOR DELETE TO authenticated
  USING (owner = auth.uid());

-- Ensure storage buckets exist with proper configuration
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
  ('images', 'images', true, 10485760, ARRAY['image/jpeg', 'image/png', 'image/gif', 'image/webp']),
  ('videos', 'videos', true, 52428800, ARRAY['video/mp4', 'video/webm']),
  ('tracks', 'tracks', true, 52428800, ARRAY['audio/mpeg', 'audio/wav'])
ON CONFLICT (id) DO UPDATE
SET 
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

-- Grant necessary permissions
GRANT ALL ON storage.objects TO authenticated;
GRANT ALL ON storage.buckets TO authenticated;