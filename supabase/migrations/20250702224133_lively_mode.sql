/*
  # Fix Video Upload RLS Policies

  1. Storage Policies
    - Create proper RLS policies for videos bucket to allow authenticated users to upload
    - Allow users to upload to their own folder (user_id/filename.ext)
  
  2. Database Policies
    - Ensure media_items table policies work correctly for video uploads
    - Fix any conflicts with existing policies

  3. Security
    - Maintain security by ensuring users can only upload to their own folders
    - Users can only create media_items with their own user_id
*/

-- First, ensure the videos bucket exists and has RLS enabled
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'videos',
  'videos', 
  true,
  52428800, -- 50MB limit
  ARRAY['video/mp4', 'video/webm', 'video/quicktime', 'video/x-msvideo']
)
ON CONFLICT (id) DO UPDATE SET
  public = true,
  file_size_limit = 52428800,
  allowed_mime_types = ARRAY['video/mp4', 'video/webm', 'video/quicktime', 'video/x-msvideo'];

-- Drop existing storage policies for videos bucket if they exist
DROP POLICY IF EXISTS "videos_upload_policy" ON storage.objects;
DROP POLICY IF EXISTS "videos_select_policy" ON storage.objects;
DROP POLICY IF EXISTS "videos_delete_policy" ON storage.objects;

-- Create storage policies for videos bucket
CREATE POLICY "videos_upload_policy"
ON storage.objects
FOR INSERT
TO authenticated
WITH CHECK (
  bucket_id = 'videos' 
  AND auth.uid()::text = (storage.foldername(name))[1]
  AND (
    lower(storage.extension(name)) = 'mp4' OR
    lower(storage.extension(name)) = 'webm' OR
    lower(storage.extension(name)) = 'mov' OR
    lower(storage.extension(name)) = 'avi'
  )
);

CREATE POLICY "videos_select_policy"
ON storage.objects
FOR SELECT
TO authenticated
USING (
  bucket_id = 'videos'
  AND auth.uid()::text = (storage.foldername(name))[1]
);

CREATE POLICY "videos_delete_policy"
ON storage.objects
FOR DELETE
TO authenticated
USING (
  bucket_id = 'videos'
  AND auth.uid()::text = (storage.foldername(name))[1]
);

-- Ensure media_items table has proper RLS policies
-- Drop conflicting policies if they exist
DROP POLICY IF EXISTS "media_items_insert_policy" ON media_items;

-- Create a clear insert policy for media_items
CREATE POLICY "media_items_insert_policy"
ON media_items
FOR INSERT
TO authenticated
WITH CHECK (user_id = auth.uid());

-- Ensure the select policy allows users to see their own media
DROP POLICY IF EXISTS "media_items_select_policy" ON media_items;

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

-- Update policy allows users to update their own media
DROP POLICY IF EXISTS "media_items_update_policy" ON media_items;

CREATE POLICY "media_items_update_policy"
ON media_items
FOR UPDATE
TO authenticated
USING (user_id = auth.uid())
WITH CHECK (user_id = auth.uid());

-- Delete policy allows users to delete their own media or group admins to delete group media
DROP POLICY IF EXISTS "media_items_delete_policy" ON media_items;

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