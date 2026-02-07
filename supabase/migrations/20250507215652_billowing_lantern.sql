-- Drop existing policies
DROP POLICY IF EXISTS "media_select" ON media_items;
DROP POLICY IF EXISTS "media_insert" ON media_items;
DROP POLICY IF EXISTS "media_update" ON media_items;
DROP POLICY IF EXISTS "media_delete" ON media_items;
DROP POLICY IF EXISTS "storage_select" ON storage.objects;
DROP POLICY IF EXISTS "storage_insert" ON storage.objects;
DROP POLICY IF EXISTS "storage_update" ON storage.objects;
DROP POLICY IF EXISTS "storage_delete" ON storage.objects;
DROP POLICY IF EXISTS "Anyone can upload media" ON storage.objects;
DROP POLICY IF EXISTS "Users can insert their own media" ON media_items;

-- Disable RLS temporarily
ALTER TABLE media_items DISABLE ROW LEVEL SECURITY;
ALTER TABLE storage.objects DISABLE ROW LEVEL SECURITY;

-- Ensure storage buckets exist and are public
INSERT INTO storage.buckets (id, name, public)
VALUES
  ('images', 'images', true),
  ('videos', 'videos', true),
  ('avatars', 'avatars', true)
ON CONFLICT (id) DO UPDATE
SET public = true;

-- Grant necessary permissions
GRANT ALL ON media_items TO authenticated;
GRANT ALL ON storage.objects TO authenticated;
GRANT ALL ON storage.buckets TO authenticated;