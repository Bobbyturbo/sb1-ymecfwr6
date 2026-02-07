/*
  # Fix Media Storage and Tracking

  1. Changes
    - Add file tracking columns to media_items
    - Update storage policies
    - Add proper indexes
*/

-- Add file tracking columns to media_items
ALTER TABLE media_items
ADD COLUMN IF NOT EXISTS file_path text,
ADD COLUMN IF NOT EXISTS content_type text,
ADD COLUMN IF NOT EXISTS file_name text,
ADD COLUMN IF NOT EXISTS bucket_name text;

-- Create storage buckets with proper configuration
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
  ('images', 'images', true, 10485760, ARRAY['image/jpeg', 'image/png', 'image/gif', 'image/webp']),
  ('videos', 'videos', true, 52428800, ARRAY['video/mp4', 'video/webm'])
ON CONFLICT (id) DO UPDATE
SET 
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

-- Drop existing storage policies
DROP POLICY IF EXISTS "Media Storage Access" ON storage.objects;
DROP POLICY IF EXISTS "Media Storage Upload" ON storage.objects;
DROP POLICY IF EXISTS "Media Storage Update" ON storage.objects;
DROP POLICY IF EXISTS "Media Storage Delete" ON storage.objects;

-- Create new storage policies
CREATE POLICY "storage_select_policy" ON storage.objects
  FOR SELECT TO authenticated
  USING (bucket_id IN ('images', 'videos'));

CREATE POLICY "storage_insert_policy" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (bucket_id IN ('images', 'videos'));

CREATE POLICY "storage_update_policy" ON storage.objects
  FOR UPDATE TO authenticated
  USING (owner = auth.uid());

CREATE POLICY "storage_delete_policy" ON storage.objects
  FOR DELETE TO authenticated
  USING (owner = auth.uid());

-- Add indexes for better performance
CREATE INDEX IF NOT EXISTS idx_media_items_file_path ON media_items(file_path);
CREATE INDEX IF NOT EXISTS idx_media_items_bucket_name ON media_items(bucket_name);