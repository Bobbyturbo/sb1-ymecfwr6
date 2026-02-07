/*
  # Fix Storage Access

  1. Changes
    - Simplify storage policies to allow basic uploads
    - Fix media_items foreign key relationship
    - Ensure buckets are properly configured
*/

-- Drop existing storage policies
DROP POLICY IF EXISTS "storage_select" ON storage.objects;
DROP POLICY IF EXISTS "storage_insert" ON storage.objects;
DROP POLICY IF EXISTS "storage_update" ON storage.objects;
DROP POLICY IF EXISTS "storage_delete" ON storage.objects;

-- Create simplified storage policies
CREATE POLICY "storage_select" ON storage.objects
  FOR SELECT TO public
  USING (bucket_id IN ('images', 'videos'));

CREATE POLICY "storage_insert" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (bucket_id IN ('images', 'videos'));

CREATE POLICY "storage_update" ON storage.objects
  FOR UPDATE TO authenticated
  USING (owner = auth.uid());

CREATE POLICY "storage_delete" ON storage.objects
  FOR DELETE TO authenticated
  USING (owner = auth.uid());

-- Fix foreign key relationship
ALTER TABLE media_items
DROP CONSTRAINT IF EXISTS media_items_user_id_fkey;

ALTER TABLE media_items
ADD CONSTRAINT media_items_user_id_fkey
FOREIGN KEY (user_id)
REFERENCES auth.users(id)
ON DELETE CASCADE;

-- Ensure storage buckets exist with proper configuration
INSERT INTO storage.buckets (id, name, public)
VALUES
  ('images', 'images', true),
  ('videos', 'videos', true)
ON CONFLICT (id) DO UPDATE
SET public = true;

-- Grant necessary permissions
GRANT ALL ON storage.objects TO postgres, anon, authenticated, service_role;
GRANT ALL ON storage.buckets TO postgres, anon, authenticated, service_role;