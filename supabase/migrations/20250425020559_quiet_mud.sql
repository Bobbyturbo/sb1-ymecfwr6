/*
  # Configure Storage and Media Items

  1. Storage Configuration
    - Set up storage buckets for media files
    - Configure file size limits and allowed MIME types
    - Update storage access policies

  2. Media Items
    - Add performance indexes
    - Update access policies for better security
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
DROP POLICY IF EXISTS "Media Storage Access" ON storage.objects;
DROP POLICY IF EXISTS "Media Storage Upload" ON storage.objects;
DROP POLICY IF EXISTS "Media Storage Update" ON storage.objects;
DROP POLICY IF EXISTS "Media Storage Delete" ON storage.objects;

-- Create storage policies
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies 
    WHERE policyname = 'Media Storage Access' 
    AND tablename = 'objects' 
    AND schemaname = 'storage'
  ) THEN
    CREATE POLICY "Media Storage Access"
      ON storage.objects FOR SELECT
      TO authenticated
      USING (bucket_id IN ('images', 'videos'));
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies 
    WHERE policyname = 'Media Storage Upload' 
    AND tablename = 'objects' 
    AND schemaname = 'storage'
  ) THEN
    CREATE POLICY "Media Storage Upload"
      ON storage.objects FOR INSERT
      TO authenticated
      WITH CHECK (
        bucket_id IN ('images', 'videos')
        AND (auth.uid() IS NOT NULL)
      );
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies 
    WHERE policyname = 'Media Storage Update' 
    AND tablename = 'objects' 
    AND schemaname = 'storage'
  ) THEN
    CREATE POLICY "Media Storage Update"
      ON storage.objects FOR UPDATE
      TO authenticated
      USING (auth.uid() = owner)
      WITH CHECK (bucket_id IN ('images', 'videos'));
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies 
    WHERE policyname = 'Media Storage Delete' 
    AND tablename = 'objects' 
    AND schemaname = 'storage'
  ) THEN
    CREATE POLICY "Media Storage Delete"
      ON storage.objects FOR DELETE
      TO authenticated
      USING (
        bucket_id IN ('images', 'videos')
        AND auth.uid() = owner
      );
  END IF;
END $$;

-- Add indexes for media_items
CREATE INDEX IF NOT EXISTS idx_media_items_type ON media_items(type);
CREATE INDEX IF NOT EXISTS idx_media_items_group_id ON media_items(group_id);
CREATE INDEX IF NOT EXISTS idx_media_items_user_id ON media_items(user_id);

-- Update media items policies
DROP POLICY IF EXISTS "Media Items Access" ON media_items;
DROP POLICY IF EXISTS "Media Items Insert" ON media_items;
DROP POLICY IF EXISTS "Media Items Update" ON media_items;
DROP POLICY IF EXISTS "Media Items Delete" ON media_items;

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