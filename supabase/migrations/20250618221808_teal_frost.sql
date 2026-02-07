-- Drop existing storage policies (these we can modify)
DROP POLICY IF EXISTS "storage_select" ON storage.objects;
DROP POLICY IF EXISTS "storage_insert" ON storage.objects;
DROP POLICY IF EXISTS "storage_update" ON storage.objects;
DROP POLICY IF EXISTS "storage_delete" ON storage.objects;

-- Create storage policies exactly as they were on June 2nd when tracks worked
CREATE POLICY "storage_select" ON storage.objects
  FOR SELECT TO public
  USING (bucket_id IN ('videos', 'tracks', 'avatars'));

CREATE POLICY "storage_insert" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id IN ('videos', 'tracks', 'avatars') AND
    STARTS_WITH(name, auth.uid()::text || '/')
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

-- Configure buckets exactly as they were on June 2nd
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

-- Drop existing track policies
DROP POLICY IF EXISTS "tracks_select" ON tracks;
DROP POLICY IF EXISTS "tracks_insert" ON tracks;
DROP POLICY IF EXISTS "tracks_update" ON tracks;
DROP POLICY IF EXISTS "tracks_delete" ON tracks;

-- Create track table policies exactly as they were on June 2nd
CREATE POLICY "tracks_select" ON tracks
  FOR SELECT TO authenticated
  USING (
    user_id = auth.uid() OR
    (group_id IS NOT NULL AND EXISTS (
      SELECT 1 FROM group_members
      WHERE group_id = tracks.group_id
      AND user_id = auth.uid()
    ))
  );

CREATE POLICY "tracks_insert" ON tracks
  FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid());

CREATE POLICY "tracks_update" ON tracks
  FOR UPDATE TO authenticated
  USING (user_id = auth.uid());

CREATE POLICY "tracks_delete" ON tracks
  FOR DELETE TO authenticated
  USING (user_id = auth.uid());

-- Drop existing video policies
DROP POLICY IF EXISTS "videos_select" ON videos;
DROP POLICY IF EXISTS "videos_insert" ON videos;
DROP POLICY IF EXISTS "videos_update" ON videos;
DROP POLICY IF EXISTS "videos_delete" ON videos;

-- Create video table policies matching tracks exactly
CREATE POLICY "videos_select" ON videos
  FOR SELECT TO authenticated
  USING (
    user_id = auth.uid() OR
    (group_id IS NOT NULL AND EXISTS (
      SELECT 1 FROM group_members
      WHERE group_id = videos.group_id
      AND user_id = auth.uid()
    ))
  );

CREATE POLICY "videos_insert" ON videos
  FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid());

CREATE POLICY "videos_update" ON videos
  FOR UPDATE TO authenticated
  USING (user_id = auth.uid());

CREATE POLICY "videos_delete" ON videos
  FOR DELETE TO authenticated
  USING (user_id = auth.uid());