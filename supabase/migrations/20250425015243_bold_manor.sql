/*
  # Fix Media Upload Functionality

  1. Storage
    - Ensure storage buckets exist with correct permissions
    - Set appropriate file size limits and MIME types
    - Update storage policies

  2. Media Items
    - Add indexes for performance
    - Update RLS policies
*/

-- Ensure storage buckets exist with correct configuration
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
  ('images', 'images', true, 10485760, ARRAY['image/jpeg', 'image/png', 'image/gif', 'image/webp']),
  ('videos', 'videos', true, 52428800, ARRAY['video/mp4', 'video/webm'])
ON CONFLICT (id) DO UPDATE
SET 
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

-- Drop existing storage policies
DROP POLICY IF EXISTS "Public Access" ON storage.objects;
DROP POLICY IF EXISTS "Authenticated Upload" ON storage.objects;
DROP POLICY IF EXISTS "Owner Access" ON storage.objects;
DROP POLICY IF EXISTS "Owner Delete" ON storage.objects;

-- Create new storage policies
CREATE POLICY "Media Storage Access"
  ON storage.objects FOR SELECT
  TO authenticated
  USING (bucket_id IN ('images', 'videos'));

CREATE POLICY "Media Storage Upload"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id IN ('images', 'videos')
    AND (auth.uid() IS NOT NULL)
  );

CREATE POLICY "Media Storage Update"
  ON storage.objects FOR UPDATE
  TO authenticated
  USING (auth.uid() = owner)
  WITH CHECK (bucket_id IN ('images', 'videos'));

CREATE POLICY "Media Storage Delete"
  ON storage.objects FOR DELETE
  TO authenticated
  USING (
    bucket_id IN ('images', 'videos')
    AND auth.uid() = owner
  );

-- Add indexes for media_items
CREATE INDEX IF NOT EXISTS idx_media_items_type ON media_items(type);
CREATE INDEX IF NOT EXISTS idx_media_items_group_id ON media_items(group_id);

-- Update media items policies
DROP POLICY IF EXISTS "Media Access" ON media_items;
DROP POLICY IF EXISTS "Media Management" ON media_items;

CREATE POLICY "Media Items Access"
  ON media_items
  FOR SELECT
  TO authenticated
  USING (
    group_id IN (
      SELECT id FROM groups WHERE NOT is_private
      UNION
      SELECT group_id FROM group_members WHERE user_id = auth.uid()
    )
  );

CREATE POLICY "Media Items Insert"
  ON media_items
  FOR INSERT
  TO authenticated
  WITH CHECK (
    group_id IN (
      SELECT group_id FROM group_members WHERE user_id = auth.uid()
    )
  );

CREATE POLICY "Media Items Update"
  ON media_items
  FOR UPDATE
  TO authenticated
  USING (
    user_id = auth.uid() OR
    EXISTS (
      SELECT 1 FROM group_members
      WHERE group_members.group_id = media_items.group_id
      AND group_members.user_id = auth.uid()
      AND group_members.is_admin = true
    )
  );

CREATE POLICY "Media Items Delete"
  ON media_items
  FOR DELETE
  TO authenticated
  USING (
    user_id = auth.uid() OR
    EXISTS (
      SELECT 1 FROM group_members
      WHERE group_members.group_id = media_items.group_id
      AND group_members.user_id = auth.uid()
      AND group_members.is_admin = true
    )
  );