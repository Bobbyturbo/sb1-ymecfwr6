/*
  # Consolidate Media Tables and Set RLS Policies

  1. Changes
    - Migrate data from separate images and videos tables to media_items
    - Drop redundant images and videos tables
    - Set up comprehensive RLS policies for media_items
    - Configure storage policies for all media buckets

  2. Security
    - Ensure proper access control for media items
    - Maintain group-based access where appropriate
    - Allow users to manage their own media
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
  bucket_name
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
  bucket_id as bucket_name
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

-- Drop existing storage policies to avoid conflicts
DO $$ 
BEGIN
  -- We can't directly check if policies exist on storage.objects
  -- So we'll use a try-catch block to handle potential errors
  BEGIN
    DROP POLICY IF EXISTS "storage_select" ON storage.objects;
  EXCEPTION WHEN OTHERS THEN
    -- Policy doesn't exist or we don't have permission, continue
  END;
  
  BEGIN
    DROP POLICY IF EXISTS "storage_insert" ON storage.objects;
  EXCEPTION WHEN OTHERS THEN
    -- Policy doesn't exist or we don't have permission, continue
  END;
  
  BEGIN
    DROP POLICY IF EXISTS "storage_update" ON storage.objects;
  EXCEPTION WHEN OTHERS THEN
    -- Policy doesn't exist or we don't have permission, continue
  END;
  
  BEGIN
    DROP POLICY IF EXISTS "storage_delete" ON storage.objects;
  EXCEPTION WHEN OTHERS THEN
    -- Policy doesn't exist or we don't have permission, continue
  END;
END $$;

-- Create storage policies for all buckets
-- Note: These may not apply if we don't have permission to modify storage.objects
-- In that case, these policies should be created through the Supabase Dashboard
CREATE POLICY "storage_select" ON storage.objects
  FOR SELECT TO public
  USING (bucket_id IN ('images', 'videos', 'tracks', 'avatars'));

CREATE POLICY "storage_insert" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id IN ('images', 'videos', 'tracks', 'avatars') AND
    STARTS_WITH(name, auth.uid()::text || '/')
  );

CREATE POLICY "storage_update" ON storage.objects
  FOR UPDATE TO authenticated
  USING (
    bucket_id IN ('images', 'videos', 'tracks', 'avatars') AND
    owner = auth.uid()
  );

CREATE POLICY "storage_delete" ON storage.objects
  FOR DELETE TO authenticated
  USING (
    bucket_id IN ('images', 'videos', 'tracks', 'avatars') AND
    owner = auth.uid()
  );

-- Grant necessary permissions
GRANT ALL ON media_items TO authenticated;
GRANT ALL ON storage.buckets TO authenticated;

-- We'll keep the images and videos tables for now to avoid breaking existing code
-- They can be dropped in a future migration once all code is updated to use media_items
-- DROP TABLE IF EXISTS images;
-- DROP TABLE IF EXISTS videos;