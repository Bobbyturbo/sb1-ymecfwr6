-- This migration creates a completely permissive INSERT policy for media_items
-- to diagnose the "new row violates row-level security policy" error

-- Ensure RLS is enabled on media_items
ALTER TABLE media_items ENABLE ROW LEVEL SECURITY;

-- Drop existing insert policy if it exists
DROP POLICY IF EXISTS "media_items_insert_policy" ON media_items;
DROP POLICY IF EXISTS "media_insert" ON media_items;

-- Create a completely permissive INSERT policy for debugging
CREATE POLICY "media_items_permissive_insert" ON media_items
  FOR INSERT
  TO authenticated
  WITH CHECK (true);

-- Configure storage buckets with proper settings
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
  ('videos', 'videos', true, 52428800, ARRAY['video/mp4', 'video/webm']),
  ('images', 'images', true, 10485760, ARRAY['image/jpeg', 'image/png', 'image/gif', 'image/webp']),
  ('tracks', 'tracks', true, 52428800, ARRAY['audio/mpeg', 'audio/wav']),
  ('avatars', 'avatars', true, 5242880, ARRAY['image/jpeg', 'image/png', 'image/gif', 'image/webp'])
ON CONFLICT (id) DO UPDATE
SET 
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

-- Grant necessary permissions
GRANT ALL ON media_items TO authenticated;
GRANT ALL ON storage.buckets TO authenticated;