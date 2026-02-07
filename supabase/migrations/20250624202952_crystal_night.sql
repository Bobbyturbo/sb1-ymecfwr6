-- We cannot modify storage.objects table directly, so we'll only work with what we can control

-- Configure videos bucket with all the MIME types you requested
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'videos',
  'videos',
  true,
  52428800, -- 50MB
  ARRAY[
    'video/mp4',
    'video/mpeg',
    'video/quicktime',
    'video/webm',
    'video/ogg',
    'video/x-msvideo', -- .avi
    'video/3gpp'       -- .3gp
  ]
)
ON CONFLICT (id) DO UPDATE
SET 
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

-- Also configure tracks and avatars buckets to ensure consistency
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
  ('tracks', 'tracks', true, 52428800, ARRAY['audio/mpeg', 'audio/wav']),
  ('avatars', 'avatars', true, 5242880, ARRAY['image/jpeg', 'image/png', 'image/gif', 'image/webp'])
ON CONFLICT (id) DO UPDATE
SET 
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

-- Drop existing video table policies
DROP POLICY IF EXISTS "videos_select" ON videos;
DROP POLICY IF EXISTS "videos_insert" ON videos;
DROP POLICY IF EXISTS "videos_update" ON videos;
DROP POLICY IF EXISTS "videos_delete" ON videos;

-- Create simplified video table policies matching tracks exactly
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

-- Enable RLS on videos table
ALTER TABLE videos ENABLE ROW LEVEL SECURITY;

-- Grant permissions on tables we own
GRANT ALL ON videos TO authenticated;
GRANT ALL ON storage.buckets TO authenticated;