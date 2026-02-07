/*
  # Fix Image Upload Functionality

  1. Changes
    - Add permissive insert policy for images table
    - Configure images bucket with proper settings
    - Ensure consistent behavior with videos and tracks
*/

-- Configure images bucket with proper settings
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
  ('images', 'images', true, 10485760, ARRAY['image/jpeg', 'image/png', 'image/gif', 'image/webp'])
ON CONFLICT (id) DO UPDATE
SET 
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

-- Drop existing image policies
DROP POLICY IF EXISTS "images_select" ON images;
DROP POLICY IF EXISTS "images_insert" ON images;
DROP POLICY IF EXISTS "images_update" ON images;
DROP POLICY IF EXISTS "images_delete" ON images;

-- Create image table policies exactly matching videos
CREATE POLICY "images_select" ON images
  FOR SELECT TO authenticated
  USING (
    user_id = auth.uid() OR
    (group_id IS NOT NULL AND EXISTS (
      SELECT 1 FROM group_members
      WHERE group_id = images.group_id
      AND user_id = auth.uid()
    ))
  );

CREATE POLICY "images_insert" ON images
  FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid());

CREATE POLICY "images_update" ON images
  FOR UPDATE TO authenticated
  USING (user_id = auth.uid());

CREATE POLICY "images_delete" ON images
  FOR DELETE TO authenticated
  USING (user_id = auth.uid());

-- Make sure group_id is nullable
DO $$ 
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'images' AND column_name = 'group_id' AND is_nullable = 'NO'
  ) THEN
    ALTER TABLE images ALTER COLUMN group_id DROP NOT NULL;
  END IF;
END $$;

-- Enable RLS on images table
ALTER TABLE images ENABLE ROW LEVEL SECURITY;

-- Grant necessary permissions
GRANT ALL ON images TO authenticated;