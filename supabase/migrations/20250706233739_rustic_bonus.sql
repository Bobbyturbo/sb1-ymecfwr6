/*
  # Consolidate Media Tables and Fix RLS Policies

  1. Changes
    - Migrate data from separate tables (images, videos) to unified media_items table
    - Add is_public flag to media_items for public access control
    - Create comprehensive RLS policies for media_items
    - Configure storage buckets with proper settings

  2. Security
    - Enable RLS on media_items table
    - Create proper access control policies
    - Ensure users can only manage their own media
*/

-- First, migrate any data from images table to media_items if it doesn't already exist
INSERT INTO media_items (
  title,
  type,
  url,
  thumbnail_url,
  location,
  user_id,
  group_id,
  created_at,
  updated_at,
  storage_path,
  file_name,
  bucket_name
)
SELECT
  title,
  'image' as type,
  url,
  thumbnail_url,
  location,
  user_id,
  group_id,
  created_at,
  updated_at,
  storage_path,
  file_name,
  bucket_id as bucket_name
FROM
  images i
WHERE
  NOT EXISTS (
    SELECT 1 FROM media_items m
    WHERE m.url = i.url
  );

-- Migrate any data from videos table to media_items if it doesn't already exist
INSERT INTO media_items (
  title,
  type,
  url,
  thumbnail_url,
  duration,
  location,
  user_id,
  group_id,
  created_at,
  updated_at,
  storage_path,
  file_name,
  bucket_name,
  is_public
)
SELECT
  title,
  'video' as type,
  url,
  thumbnail_url,
  duration,
  location,
  user_id,
  group_id,
  created_at,
  updated_at,
  storage_path,
  file_name,
  bucket_id as bucket_name,
  is_public
FROM
  videos v
WHERE
  NOT EXISTS (
    SELECT 1 FROM media_items m
    WHERE m.url = v.url
  );

-- Add is_public column to media_items if it doesn't exist
DO $$ 
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'media_items' AND column_name = 'is_public'
  ) THEN
    ALTER TABLE media_items ADD COLUMN is_public BOOLEAN NOT NULL DEFAULT FALSE;
  END IF;
END $$;

-- Make sure group_id is nullable in media_items
ALTER TABLE media_items
ALTER COLUMN group_id DROP NOT NULL;

-- Drop all existing policies on media_items to avoid conflicts
DROP POLICY IF EXISTS "media_delete" ON media_items;
DROP POLICY IF EXISTS "media_insert" ON media_items;
DROP POLICY IF EXISTS "media_items_delete_policy" ON media_items;
DROP POLICY IF EXISTS "media_items_insert_policy" ON media_items;
DROP POLICY IF EXISTS "media_items_permissive_insert" ON media_items;
DROP POLICY IF EXISTS "media_items_select_policy" ON media_items;
DROP POLICY IF EXISTS "media_items_update_policy" ON media_items;
DROP POLICY IF EXISTS "media_select" ON media_items;
DROP POLICY IF EXISTS "media_update" ON media_items;

-- Create comprehensive policies for media_items
CREATE POLICY "media_items_select_policy" ON media_items
  FOR SELECT TO authenticated
  USING (
    user_id = auth.uid() OR
    is_public = true OR
    (group_id IS NOT NULL AND EXISTS (
      SELECT 1 FROM group_members
      WHERE group_id = media_items.group_id
      AND user_id = auth.uid()
    ))
  );

CREATE POLICY "media_items_insert_policy" ON media_items
  FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid());

CREATE POLICY "media_items_update_policy" ON media_items
  FOR UPDATE TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

CREATE POLICY "media_items_delete_policy" ON media_items
  FOR DELETE TO authenticated
  USING (
    user_id = auth.uid() OR
    (group_id IS NOT NULL AND EXISTS (
      SELECT 1 FROM group_members
      WHERE group_id = media_items.group_id
      AND user_id = auth.uid()
      AND is_admin = true
    ))
  );

-- Enable RLS on media_items
ALTER TABLE media_items ENABLE ROW LEVEL SECURITY;

-- Configure storage buckets with proper settings
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
  ('images', 'images', true, 10485760, ARRAY['image/jpeg', 'image/png', 'image/gif', 'image/webp']),
  ('videos', 'videos', true, 52428800, ARRAY['video/mp4', 'video/webm', 'video/quicktime', 'video/x-msvideo']),
  ('tracks', 'tracks', true, 52428800, ARRAY['audio/mpeg', 'audio/wav']),
  ('avatars', 'avatars', true, 5242880, ARRAY['image/jpeg', 'image/png', 'image/gif', 'image/webp'])
ON CONFLICT (id) DO UPDATE
SET 
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

-- Create function to ensure personal group exists for media uploads
CREATE OR REPLACE FUNCTION ensure_personal_group()
RETURNS TRIGGER AS $$
DECLARE
  personal_group_id uuid;
BEGIN
  -- Check if user has a personal group
  SELECT id INTO personal_group_id
  FROM groups
  WHERE creator_id = NEW.user_id AND name = 'Personal';
  
  -- If no personal group exists, use the group_id as provided
  -- The personal group should be created when the user is created
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create trigger for personal group handling
DROP TRIGGER IF EXISTS ensure_personal_group_trigger ON media_items;
CREATE TRIGGER ensure_personal_group_trigger
  BEFORE INSERT ON media_items
  FOR EACH ROW
  EXECUTE FUNCTION ensure_personal_group();

-- Grant necessary permissions
GRANT ALL ON media_items TO authenticated;
GRANT ALL ON storage.buckets TO authenticated;

-- Add helpful indexes for better performance
CREATE INDEX IF NOT EXISTS idx_media_items_user_id ON media_items(user_id);
CREATE INDEX IF NOT EXISTS idx_media_items_group_id ON media_items(group_id);
CREATE INDEX IF NOT EXISTS idx_media_items_type ON media_items(type);
CREATE INDEX IF NOT EXISTS idx_media_items_is_public ON media_items(is_public);