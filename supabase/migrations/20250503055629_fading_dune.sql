/*
  # Fix Media Uploads and Foreign Keys

  1. Changes
    - Fix foreign key relationship between media_items and users
    - Simplify storage policies
    - Update RLS policies for better security
    - Add proper indexes

  2. Security
    - Ensure proper access control
    - Prevent unauthorized uploads
    - Maintain group-based access
*/

-- Drop existing problematic policies
DROP POLICY IF EXISTS "storage_select" ON storage.objects;
DROP POLICY IF EXISTS "storage_insert" ON storage.objects;
DROP POLICY IF EXISTS "storage_update" ON storage.objects;
DROP POLICY IF EXISTS "storage_delete" ON storage.objects;
DROP POLICY IF EXISTS "media_select" ON media_items;
DROP POLICY IF EXISTS "media_insert" ON media_items;
DROP POLICY IF EXISTS "media_update" ON media_items;
DROP POLICY IF EXISTS "media_delete" ON media_items;

-- Fix foreign key relationship
ALTER TABLE media_items
DROP CONSTRAINT IF EXISTS media_items_user_id_fkey;

ALTER TABLE media_items
ADD CONSTRAINT media_items_user_id_fkey
FOREIGN KEY (user_id)
REFERENCES users(id)
ON DELETE CASCADE;

-- Create storage policies with proper access control
CREATE POLICY "storage_select" ON storage.objects
  FOR SELECT TO public
  USING (bucket_id IN ('images', 'videos'));

CREATE POLICY "storage_insert" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id IN ('images', 'videos') AND
    STARTS_WITH(name, auth.uid()::text)
  );

CREATE POLICY "storage_update" ON storage.objects
  FOR UPDATE TO authenticated
  USING (
    bucket_id IN ('images', 'videos') AND
    owner = auth.uid()
  );

CREATE POLICY "storage_delete" ON storage.objects
  FOR DELETE TO authenticated
  USING (
    bucket_id IN ('images', 'videos') AND
    owner = auth.uid()
  );

-- Create media_items policies
CREATE POLICY "media_select" ON media_items
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM group_members
      WHERE group_id = media_items.group_id
      AND user_id = auth.uid()
    )
  );

CREATE POLICY "media_insert" ON media_items
  FOR INSERT TO authenticated
  WITH CHECK (
    user_id = auth.uid() AND
    EXISTS (
      SELECT 1 FROM group_members
      WHERE group_id = media_items.group_id
      AND user_id = auth.uid()
    )
  );

CREATE POLICY "media_update" ON media_items
  FOR UPDATE TO authenticated
  USING (
    user_id = auth.uid() OR
    EXISTS (
      SELECT 1 FROM group_members
      WHERE group_id = media_items.group_id
      AND user_id = auth.uid()
      AND is_admin = true
    )
  );

CREATE POLICY "media_delete" ON media_items
  FOR DELETE TO authenticated
  USING (
    user_id = auth.uid() OR
    EXISTS (
      SELECT 1 FROM group_members
      WHERE group_id = media_items.group_id
      AND user_id = auth.uid()
      AND is_admin = true
    )
  );

-- Ensure storage buckets exist with proper configuration
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
  ('images', 'images', true, 10485760, ARRAY['image/jpeg', 'image/png', 'image/gif', 'image/webp']),
  ('videos', 'videos', true, 52428800, ARRAY['video/mp4', 'video/webm'])
ON CONFLICT (id) DO UPDATE
SET 
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

-- Add helpful indexes
CREATE INDEX IF NOT EXISTS idx_media_items_user_id ON media_items(user_id);
CREATE INDEX IF NOT EXISTS idx_media_items_group_id ON media_items(group_id);
CREATE INDEX IF NOT EXISTS idx_media_items_type ON media_items(type);

-- Grant necessary permissions
GRANT ALL ON storage.objects TO postgres, anon, authenticated, service_role;
GRANT ALL ON storage.buckets TO postgres, anon, authenticated, service_role;

-- Enable RLS
ALTER TABLE media_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE storage.objects ENABLE ROW LEVEL SECURITY;