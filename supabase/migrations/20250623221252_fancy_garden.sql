/*
  # Fix Video Upload Functionality

  1. Changes
    - Configure video bucket settings to match tracks
    - Update video table policies to match tracks
    - Add is_public flag to videos table
*/

-- Configure videos bucket with identical settings to tracks
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
  ('videos', 'videos', true, 52428800, ARRAY['video/mp4', 'video/webm'])
ON CONFLICT (id) DO UPDATE
SET 
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

-- Drop existing video table policies
DROP POLICY IF EXISTS "videos_select" ON videos;
DROP POLICY IF EXISTS "videos_insert" ON videos;
DROP POLICY IF EXISTS "videos_update" ON videos;
DROP POLICY IF EXISTS "videos_delete" ON videos;

-- Create video table policies exactly matching tracks
CREATE POLICY "videos_select" ON videos
  FOR SELECT TO authenticated
  USING (
    user_id = auth.uid() OR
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

-- Add is_public column if it doesn't exist
DO $$ 
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'videos' AND column_name = 'is_public'
  ) THEN
    ALTER TABLE videos ADD COLUMN is_public BOOLEAN NOT NULL DEFAULT FALSE;
  END IF;
END $$;

-- Enable RLS on videos table
ALTER TABLE videos ENABLE ROW LEVEL SECURITY;

-- Grant all necessary permissions
GRANT ALL ON videos TO authenticated;