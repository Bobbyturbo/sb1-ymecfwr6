/*
  # Fix RLS policies for video uploads

  1. Storage Policies
    - Update videos bucket policies to allow authenticated users to upload
    - Ensure proper folder-based access control

  2. Database Policies  
    - Update media_items table policies to allow proper video insertion
    - Ensure users can insert their own media items

  3. Security
    - Maintain proper user isolation
    - Allow authenticated users to upload to their own folders
*/

-- First, ensure the videos bucket exists and has proper policies
INSERT INTO storage.buckets (id, name, public) 
VALUES ('videos', 'videos', false) 
ON CONFLICT (id) DO NOTHING;

-- Drop existing storage policies for videos bucket to recreate them
DROP POLICY IF EXISTS "videos_policy_select" ON storage.objects;
DROP POLICY IF EXISTS "videos_policy_insert" ON storage.objects;
DROP POLICY IF EXISTS "videos_policy_update" ON storage.objects;
DROP POLICY IF EXISTS "videos_policy_delete" ON storage.objects;
DROP POLICY IF EXISTS "Allow authenticated users to upload videos" ON storage.objects;
DROP POLICY IF EXISTS "Allow users to view their own videos" ON storage.objects;
DROP POLICY IF EXISTS "Allow users to delete their own videos" ON storage.objects;

-- Create comprehensive storage policies for videos bucket
CREATE POLICY "videos_authenticated_insert" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'videos' AND 
    auth.uid()::text = (storage.foldername(name))[1]
  );

CREATE POLICY "videos_authenticated_select" ON storage.objects
  FOR SELECT TO authenticated
  USING (
    bucket_id = 'videos' AND 
    auth.uid()::text = (storage.foldername(name))[1]
  );

CREATE POLICY "videos_authenticated_update" ON storage.objects
  FOR UPDATE TO authenticated
  USING (
    bucket_id = 'videos' AND 
    auth.uid()::text = (storage.foldername(name))[1]
  )
  WITH CHECK (
    bucket_id = 'videos' AND 
    auth.uid()::text = (storage.foldername(name))[1]
  );

CREATE POLICY "videos_authenticated_delete" ON storage.objects
  FOR DELETE TO authenticated
  USING (
    bucket_id = 'videos' AND 
    auth.uid()::text = (storage.foldername(name))[1]
  );

-- Update media_items table policies to ensure proper video insertion
-- First drop existing conflicting policies
DROP POLICY IF EXISTS "media_items_insert_policy" ON media_items;
DROP POLICY IF EXISTS "media_items_select_policy" ON media_items;
DROP POLICY IF EXISTS "media_items_update_policy" ON media_items;
DROP POLICY IF EXISTS "media_items_delete_policy" ON media_items;

-- Create new comprehensive policies for media_items
CREATE POLICY "media_items_insert_own" ON media_items
  FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "media_items_select_own_or_public" ON media_items
  FOR SELECT TO authenticated
  USING (
    user_id = auth.uid() OR 
    is_public = true OR 
    (group_id IS NOT NULL AND EXISTS (
      SELECT 1 FROM group_members 
      WHERE group_members.group_id = media_items.group_id 
      AND group_members.user_id = auth.uid()
    ))
  );

CREATE POLICY "media_items_update_own" ON media_items
  FOR UPDATE TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

CREATE POLICY "media_items_delete_own_or_admin" ON media_items
  FOR DELETE TO authenticated
  USING (
    user_id = auth.uid() OR 
    (group_id IS NOT NULL AND EXISTS (
      SELECT 1 FROM group_members 
      WHERE group_members.group_id = media_items.group_id 
      AND group_members.user_id = auth.uid() 
      AND group_members.is_admin = true
    ))
  );

-- Ensure RLS is enabled on media_items table
ALTER TABLE media_items ENABLE ROW LEVEL SECURITY;