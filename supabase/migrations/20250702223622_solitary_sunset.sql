/*
  # Fix Video Upload RLS Policies

  1. Security Updates
    - Clean up duplicate and conflicting RLS policies on media_items table
    - Ensure proper INSERT policy for authenticated users
    - Fix storage bucket policies for videos bucket

  2. Changes
    - Remove duplicate/conflicting policies
    - Create clear, working policies for media_items table
    - Ensure storage policies allow authenticated users to upload to their own folders
*/

-- First, drop all existing policies on media_items to clean up conflicts
DROP POLICY IF EXISTS "media_delete" ON media_items;
DROP POLICY IF EXISTS "media_insert" ON media_items;
DROP POLICY IF EXISTS "media_items_delete_policy" ON media_items;
DROP POLICY IF EXISTS "media_items_select_policy" ON media_items;
DROP POLICY IF EXISTS "media_items_update_policy" ON media_items;
DROP POLICY IF EXISTS "media_select" ON media_items;
DROP POLICY IF EXISTS "media_update" ON media_items;

-- Create clean, working policies for media_items
CREATE POLICY "media_items_insert_policy"
  ON media_items
  FOR INSERT
  TO authenticated
  WITH CHECK (user_id = auth.uid());

CREATE POLICY "media_items_select_policy"
  ON media_items
  FOR SELECT
  TO authenticated
  USING (
    user_id = auth.uid() 
    OR (
      group_id IS NOT NULL 
      AND EXISTS (
        SELECT 1 FROM group_members 
        WHERE group_members.group_id = media_items.group_id 
        AND group_members.user_id = auth.uid()
      )
    )
  );

CREATE POLICY "media_items_update_policy"
  ON media_items
  FOR UPDATE
  TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

CREATE POLICY "media_items_delete_policy"
  ON media_items
  FOR DELETE
  TO authenticated
  USING (
    user_id = auth.uid() 
    OR (
      group_id IS NOT NULL 
      AND EXISTS (
        SELECT 1 FROM group_members 
        WHERE group_members.group_id = media_items.group_id 
        AND group_members.user_id = auth.uid() 
        AND group_members.is_admin = true
      )
    )
  );

-- Ensure the videos storage bucket exists and has proper policies
INSERT INTO storage.buckets (id, name, public)
VALUES ('videos', 'videos', false)
ON CONFLICT (id) DO NOTHING;

-- Drop existing storage policies for videos bucket to avoid conflicts
DROP POLICY IF EXISTS "videos_insert_policy" ON storage.objects;
DROP POLICY IF EXISTS "videos_select_policy" ON storage.objects;
DROP POLICY IF EXISTS "videos_update_policy" ON storage.objects;
DROP POLICY IF EXISTS "videos_delete_policy" ON storage.objects;

-- Create storage policies for videos bucket
CREATE POLICY "videos_insert_policy"
  ON storage.objects
  FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'videos' 
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

CREATE POLICY "videos_select_policy"
  ON storage.objects
  FOR SELECT
  TO authenticated
  USING (
    bucket_id = 'videos' 
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

CREATE POLICY "videos_update_policy"
  ON storage.objects
  FOR UPDATE
  TO authenticated
  USING (
    bucket_id = 'videos' 
    AND (storage.foldername(name))[1] = auth.uid()::text
  )
  WITH CHECK (
    bucket_id = 'videos' 
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

CREATE POLICY "videos_delete_policy"
  ON storage.objects
  FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'videos' 
    AND (storage.foldername(name))[1] = auth.uid()::text
  );