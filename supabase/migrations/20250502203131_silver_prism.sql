/*
  # Configure Storage Buckets

  1. Changes
    - Create storage buckets for images and videos
    - Set proper file size limits and MIME types
    - Add storage policies for secure access

  2. Security
    - Enable public access for reading
    - Restrict write access to authenticated users
*/

-- Create storage buckets if they don't exist
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
  ('images', 'images', true, 10485760, ARRAY['image/jpeg', 'image/png', 'image/gif', 'image/webp']),
  ('videos', 'videos', true, 52428800, ARRAY['video/mp4', 'video/webm'])
ON CONFLICT (id) DO UPDATE
SET 
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

-- Drop existing storage policies to avoid conflicts
DROP POLICY IF EXISTS "Media Storage Access" ON storage.objects;
DROP POLICY IF EXISTS "Media Storage Upload" ON storage.objects;
DROP POLICY IF EXISTS "Media Storage Update" ON storage.objects;
DROP POLICY IF EXISTS "Media Storage Delete" ON storage.objects;

-- Create storage policies
CREATE POLICY "Media Storage Access"
  ON storage.objects FOR SELECT
  TO authenticated
  USING (bucket_id IN ('images', 'videos'));

CREATE POLICY "Media Storage Upload"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id IN ('images', 'videos') AND
    (auth.uid() IS NOT NULL)
  );

CREATE POLICY "Media Storage Update"
  ON storage.objects FOR UPDATE
  TO authenticated
  USING (
    bucket_id IN ('images', 'videos') AND
    owner = auth.uid()
  );

CREATE POLICY "Media Storage Delete"
  ON storage.objects FOR DELETE
  TO authenticated
  USING (
    bucket_id IN ('images', 'videos') AND
    owner = auth.uid()
  );