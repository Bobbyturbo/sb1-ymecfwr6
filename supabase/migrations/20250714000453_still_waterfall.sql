/*
  # Fix Video Upload RLS System

  1. Changes
    - Add is_public column to media_items
    - Add storage path and bucket reference columns
    - Create proper RLS policies for media uploads
    - Configure video storage bucket with correct MIME types
*/

-- Add is_public column to media_items if it doesn't exist
ALTER TABLE media_items
ADD COLUMN IF NOT EXISTS is_public BOOLEAN NOT NULL DEFAULT false;

-- Add storage path and bucket reference columns if they don't exist
ALTER TABLE media_items
ADD COLUMN IF NOT EXISTS storage_path TEXT,
ADD COLUMN IF NOT EXISTS bucket_id TEXT REFERENCES storage.buckets(id);

-- Create index for better performance
CREATE INDEX IF NOT EXISTS idx_media_items_is_public ON media_items(is_public);

-- Drop existing media_items policies to avoid conflicts
DO $$
DECLARE
  policy_exists BOOLEAN;
BEGIN
  -- Check and drop media_items_insert_policy
  SELECT EXISTS (
    SELECT 1 FROM pg_policies 
    WHERE tablename = 'media_items' AND policyname = 'media_items_insert_policy'
  ) INTO policy_exists;
  
  IF policy_exists THEN
    DROP POLICY "media_items_insert_policy" ON media_items;
  END IF;

  -- Check and drop media_items_select_policy
  SELECT EXISTS (
    SELECT 1 FROM pg_policies 
    WHERE tablename = 'media_items' AND policyname = 'media_items_select_policy'
  ) INTO policy_exists;
  
  IF policy_exists THEN
    DROP POLICY "media_items_select_policy" ON media_items;
  END IF;

  -- Check and drop media_items_update_policy
  SELECT EXISTS (
    SELECT 1 FROM pg_policies 
    WHERE tablename = 'media_items' AND policyname = 'media_items_update_policy'
  ) INTO policy_exists;
  
  IF policy_exists THEN
    DROP POLICY "media_items_update_policy" ON media_items;
  END IF;

  -- Check and drop media_items_delete_policy
  SELECT EXISTS (
    SELECT 1 FROM pg_policies 
    WHERE tablename = 'media_items' AND policyname = 'media_items_delete_policy'
  ) INTO policy_exists;
  
  IF policy_exists THEN
    DROP POLICY "media_items_delete_policy" ON media_items;
  END IF;

  -- Check and drop media_items_permissive_insert
  SELECT EXISTS (
    SELECT 1 FROM pg_policies 
    WHERE tablename = 'media_items' AND policyname = 'media_items_permissive_insert'
  ) INTO policy_exists;
  
  IF policy_exists THEN
    DROP POLICY "media_items_permissive_insert" ON media_items;
  END IF;

  -- Check and drop media_select
  SELECT EXISTS (
    SELECT 1 FROM pg_policies 
    WHERE tablename = 'media_items' AND policyname = 'media_select'
  ) INTO policy_exists;
  
  IF policy_exists THEN
    DROP POLICY "media_select" ON media_items;
  END IF;

  -- Check and drop media_insert
  SELECT EXISTS (
    SELECT 1 FROM pg_policies 
    WHERE tablename = 'media_items' AND policyname = 'media_insert'
  ) INTO policy_exists;
  
  IF policy_exists THEN
    DROP POLICY "media_insert" ON media_items;
  END IF;

  -- Check and drop media_update
  SELECT EXISTS (
    SELECT 1 FROM pg_policies 
    WHERE tablename = 'media_items' AND policyname = 'media_update'
  ) INTO policy_exists;
  
  IF policy_exists THEN
    DROP POLICY "media_update" ON media_items;
  END IF;

  -- Check and drop media_delete
  SELECT EXISTS (
    SELECT 1 FROM pg_policies 
    WHERE tablename = 'media_items' AND policyname = 'media_delete'
  ) INTO policy_exists;
  
  IF policy_exists THEN
    DROP POLICY "media_delete" ON media_items;
  END IF;

  -- Check and drop media_items_select_own_or_public
  SELECT EXISTS (
    SELECT 1 FROM pg_policies 
    WHERE tablename = 'media_items' AND policyname = 'media_items_select_own_or_public'
  ) INTO policy_exists;
  
  IF policy_exists THEN
    DROP POLICY "media_items_select_own_or_public" ON media_items;
  END IF;

  -- Check and drop media_items_insert_own
  SELECT EXISTS (
    SELECT 1 FROM pg_policies 
    WHERE tablename = 'media_items' AND policyname = 'media_items_insert_own'
  ) INTO policy_exists;
  
  IF policy_exists THEN
    DROP POLICY "media_items_insert_own" ON media_items;
  END IF;

  -- Check and drop media_items_update_own
  SELECT EXISTS (
    SELECT 1 FROM pg_policies 
    WHERE tablename = 'media_items' AND policyname = 'media_items_update_own'
  ) INTO policy_exists;
  
  IF policy_exists THEN
    DROP POLICY "media_items_update_own" ON media_items;
  END IF;

  -- Check and drop media_items_delete_own_or_admin
  SELECT EXISTS (
    SELECT 1 FROM pg_policies 
    WHERE tablename = 'media_items' AND policyname = 'media_items_delete_own_or_admin'
  ) INTO policy_exists;
  
  IF policy_exists THEN
    DROP POLICY "media_items_delete_own_or_admin" ON media_items;
  END IF;
END $$;

-- Create new media_items policies with unique names
CREATE POLICY "media_items_select_v2"
  ON media_items
  FOR SELECT
  TO authenticated
  USING (
    user_id = auth.uid() OR
    is_public = true OR
    (group_id IS NOT NULL AND EXISTS (
      SELECT 1 FROM group_members
      WHERE group_id = media_items.group_id
      AND user_id = auth.uid()
    ))
  );

CREATE POLICY "media_items_insert_v2"
  ON media_items
  FOR INSERT
  TO authenticated
  WITH CHECK (user_id = auth.uid());

CREATE POLICY "media_items_update_v2"
  ON media_items
  FOR UPDATE
  TO authenticated
  USING (user_id = auth.uid());

CREATE POLICY "media_items_delete_v2"
  ON media_items
  FOR DELETE
  TO authenticated
  USING (
    user_id = auth.uid() OR
    (group_id IS NOT NULL AND EXISTS (
      SELECT 1 FROM group_members
      WHERE group_id = media_items.group_id
      AND user_id = auth.uid()
      AND is_admin = true
    ))
  );

-- Configure storage buckets with proper settings
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
  ('videos', 'videos', true, 52428800, ARRAY[
    'video/mp4',
    'video/webm',
    'video/quicktime',
    'video/x-msvideo',
    'video/mpeg',
    'video/ogg',
    'video/3gpp'
  ])
ON CONFLICT (id) DO UPDATE
SET 
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

-- Enable RLS on media_items
ALTER TABLE media_items ENABLE ROW LEVEL SECURITY;