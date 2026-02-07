/*
  # Fix Storage Policies for Image Uploads

  1. Changes
    - Add proper storage policies for images bucket
    - Update existing policies for better access control
*/

-- Drop existing storage policies
DROP POLICY IF EXISTS "storage_select" ON storage.objects;
DROP POLICY IF EXISTS "storage_insert" ON storage.objects;
DROP POLICY IF EXISTS "storage_update" ON storage.objects;
DROP POLICY IF EXISTS "storage_delete" ON storage.objects;

-- Create storage policies with proper access control
CREATE POLICY "storage_select" ON storage.objects
  FOR SELECT TO public
  USING (bucket_id IN ('images', 'videos', 'avatars'));

CREATE POLICY "storage_insert" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (bucket_id IN ('images', 'videos', 'avatars'));

CREATE POLICY "storage_update" ON storage.objects
  FOR UPDATE TO authenticated
  USING (
    CASE
      WHEN bucket_id = 'avatars' THEN
        auth.uid()::text = (regexp_match(name, '^([^-]+)'))[1]
      WHEN bucket_id IN ('images', 'videos') THEN
        owner = auth.uid()
      ELSE false
    END
  );

CREATE POLICY "storage_delete" ON storage.objects
  FOR DELETE TO authenticated
  USING (
    CASE
      WHEN bucket_id = 'avatars' THEN
        auth.uid()::text = (regexp_match(name, '^([^-]+)'))[1]
      WHEN bucket_id IN ('images', 'videos') THEN
        owner = auth.uid()
      ELSE false
    END
  );

-- Ensure storage buckets exist with proper configuration
INSERT INTO storage.buckets (id, name, public)
VALUES
  ('images', 'images', true),
  ('videos', 'videos', true),
  ('avatars', 'avatars', true)
ON CONFLICT (id) DO UPDATE
SET public = true;

-- Grant necessary permissions
GRANT ALL ON storage.objects TO authenticated;
GRANT ALL ON storage.buckets TO authenticated;