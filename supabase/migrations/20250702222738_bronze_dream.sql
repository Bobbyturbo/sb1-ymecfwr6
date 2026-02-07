-- This migration focuses on resetting the videos table RLS policies
-- to make them as permissive as possible for debugging purposes

-- Configure videos bucket with comprehensive MIME types
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'videos',
  'videos',
  true,
  52428800, -- 50MB
  ARRAY[
    'video/mp4',
    'video/mpeg',
    'video/quicktime',
    'video/webm',
    'video/ogg',
    'video/x-msvideo', -- .avi
    'video/3gpp'       -- .3gp
  ]
)
ON CONFLICT (id) DO UPDATE
SET 
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

-- Drop existing video table policies
DO $$
DECLARE
  policy_exists BOOLEAN;
BEGIN
  -- Check if videos_select exists
  SELECT EXISTS (
    SELECT 1 FROM pg_policies 
    WHERE tablename = 'videos' AND policyname = 'videos_select'
  ) INTO policy_exists;
  
  IF policy_exists THEN
    DROP POLICY "videos_select" ON videos;
  END IF;

  -- Check if videos_insert exists
  SELECT EXISTS (
    SELECT 1 FROM pg_policies 
    WHERE tablename = 'videos' AND policyname = 'videos_insert'
  ) INTO policy_exists;
  
  IF policy_exists THEN
    DROP POLICY "videos_insert" ON videos;
  END IF;

  -- Check if videos_update exists
  SELECT EXISTS (
    SELECT 1 FROM pg_policies 
    WHERE tablename = 'videos' AND policyname = 'videos_update'
  ) INTO policy_exists;
  
  IF policy_exists THEN
    DROP POLICY "videos_update" ON videos;
  END IF;

  -- Check if videos_delete exists
  SELECT EXISTS (
    SELECT 1 FROM pg_policies 
    WHERE tablename = 'videos' AND policyname = 'videos_delete'
  ) INTO policy_exists;
  
  IF policy_exists THEN
    DROP POLICY "videos_delete" ON videos;
  END IF;
END $$;

-- Create extremely permissive video table policies for debugging
CREATE POLICY "videos_select" ON videos
  FOR SELECT TO authenticated
  USING (true);

CREATE POLICY "videos_insert" ON videos
  FOR INSERT TO authenticated
  WITH CHECK (true);

CREATE POLICY "videos_update" ON videos
  FOR UPDATE TO authenticated
  USING (true);

CREATE POLICY "videos_delete" ON videos
  FOR DELETE TO authenticated
  USING (true);

-- Make sure is_public column exists
DO $$ 
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'videos' AND column_name = 'is_public'
  ) THEN
    ALTER TABLE videos ADD COLUMN is_public BOOLEAN NOT NULL DEFAULT FALSE;
  END IF;
END $$;

-- Make sure group_id is nullable
DO $$ 
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'videos' AND column_name = 'group_id' AND is_nullable = 'NO'
  ) THEN
    ALTER TABLE videos ALTER COLUMN group_id DROP NOT NULL;
  END IF;
END $$;

-- Enable RLS on videos table
ALTER TABLE videos ENABLE ROW LEVEL SECURITY;

-- Grant all necessary permissions
GRANT ALL ON videos TO authenticated;