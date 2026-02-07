-- Drop existing image policies
DROP POLICY IF EXISTS "images_select" ON images;
DROP POLICY IF EXISTS "images_insert" ON images;
DROP POLICY IF EXISTS "images_update" ON images;
DROP POLICY IF EXISTS "images_delete" ON images;

-- Create image table policies matching tracks exactly
CREATE POLICY "images_select" ON images
  FOR SELECT TO authenticated
  USING (user_id = auth.uid());

CREATE POLICY "images_insert" ON images
  FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid());

CREATE POLICY "images_update" ON images
  FOR UPDATE TO authenticated
  USING (user_id = auth.uid());

CREATE POLICY "images_delete" ON images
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
  USING (user_id = auth.uid());

CREATE POLICY "videos_insert" ON videos
  FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid());

CREATE POLICY "videos_update" ON videos
  FOR UPDATE TO authenticated
  USING (user_id = auth.uid());

CREATE POLICY "videos_delete" ON videos
  FOR DELETE TO authenticated
  USING (user_id = auth.uid());

-- Configure storage buckets (this should work as it's configuration, not table modification)
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
  ('images', 'images', true, 10485760, ARRAY['image/jpeg', 'image/png', 'image/gif', 'image/webp']),
  ('videos', 'videos', true, 52428800, ARRAY['video/mp4', 'video/webm']),
  ('tracks', 'tracks', true, 52428800, ARRAY['audio/mpeg', 'audio/wav']),
  ('avatars', 'avatars', true, 5242880, ARRAY['image/jpeg', 'image/png', 'image/gif', 'image/webp'])
ON CONFLICT (id) DO UPDATE
SET 
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

-- Enable RLS on our own tables (not storage.objects)
ALTER TABLE images ENABLE ROW LEVEL SECURITY;
ALTER TABLE videos ENABLE ROW LEVEL SECURITY;