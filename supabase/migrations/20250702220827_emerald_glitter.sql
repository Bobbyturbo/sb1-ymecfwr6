/*
  # Fix Video Upload Functionality

  1. Changes
    - Configure storage buckets with proper settings
    - Add is_public flag to videos table if not exists
    - Ensure videos table has proper RLS policies
*/

-- Configure storage buckets with proper settings
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
  ('videos', 'videos', true, 52428800, ARRAY['video/mp4', 'video/webm']),
  ('tracks', 'tracks', true, 52428800, ARRAY['audio/mpeg', 'audio/wav']),
  ('avatars', 'avatars', true, 5242880, ARRAY['image/jpeg', 'image/png', 'image/gif', 'image/webp'])
ON CONFLICT (id) DO UPDATE
SET 
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

-- Add is_public column to videos table if it doesn't exist
DO $$ 
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'videos' AND column_name = 'is_public'
  ) THEN
    ALTER TABLE videos ADD COLUMN is_public BOOLEAN NOT NULL DEFAULT FALSE;
  END IF;
END $$;

-- Drop existing video table policies
DO $$
DECLARE
  policy_exists BOOLEAN;
BEGIN
  SELECT EXISTS (
    SELECT 1 FROM pg_policies 
    WHERE tablename = 'videos' AND policyname = 'videos_select'
  ) INTO policy_exists;
  
  IF policy_exists THEN
    DROP POLICY "videos_select" ON videos;
  END IF;

  SELECT EXISTS (
    SELECT 1 FROM pg_policies 
    WHERE tablename = 'videos' AND policyname = 'videos_insert'
  ) INTO policy_exists;
  
  IF policy_exists THEN
    DROP POLICY "videos_insert" ON videos;
  END IF;

  SELECT EXISTS (
    SELECT 1 FROM pg_policies 
    WHERE tablename = 'videos' AND policyname = 'videos_update'
  ) INTO policy_exists;
  
  IF policy_exists THEN
    DROP POLICY "videos_update" ON videos;
  END IF;

  SELECT EXISTS (
    SELECT 1 FROM pg_policies 
    WHERE tablename = 'videos' AND policyname = 'videos_delete'
  ) INTO policy_exists;
  
  IF policy_exists THEN
    DROP POLICY "videos_delete" ON videos;
  END IF;
END $$;

-- Create video table policies
CREATE POLICY "videos_select" ON videos
  FOR SELECT TO authenticated
  USING (
    user_id = auth.uid() OR
    is_public = TRUE OR
    (group_id IS NOT NULL AND EXISTS (
      SELECT 1 FROM group_members
      WHERE group_id = videos.group_id
      AND user_id = auth.uid()
    ))
  );

CREATE POLICY "videos_insert" ON videos
  FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid());

CREATE POLICY "videos_update" ON videos
  FOR UPDATE TO authenticated
  USING (user_id = auth.uid());

CREATE POLICY "videos_delete" ON videos
  FOR DELETE TO authenticated
  USING (user_id = auth.uid());

-- Enable RLS on videos table
ALTER TABLE videos ENABLE ROW LEVEL SECURITY;

-- Grant necessary permissions
GRANT ALL ON videos TO authenticated;