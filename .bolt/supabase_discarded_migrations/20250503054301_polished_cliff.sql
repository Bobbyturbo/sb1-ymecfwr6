/*
  # Fix Storage Permissions

  1. Changes
    - Simplify storage policies to bare minimum
    - Ensure proper bucket configuration
    - Grant all necessary permissions
*/

-- Drop existing storage policies
DROP POLICY IF EXISTS "storage_select" ON storage.objects;
DROP POLICY IF EXISTS "storage_insert" ON storage.objects;
DROP POLICY IF EXISTS "storage_update" ON storage.objects;
DROP POLICY IF EXISTS "storage_delete" ON storage.objects;

-- Create bare minimum storage policies
CREATE POLICY "storage_select" ON storage.objects
  FOR SELECT TO public
  USING (true);

CREATE POLICY "storage_insert" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (true);

CREATE POLICY "storage_update" ON storage.objects
  FOR UPDATE TO authenticated
  USING (true);

CREATE POLICY "storage_delete" ON storage.objects
  FOR DELETE TO authenticated
  USING (true);

-- Ensure storage buckets exist with proper configuration
INSERT INTO storage.buckets (id, name, public)
VALUES
  ('images', 'images', true),
  ('videos', 'videos', true)
ON CONFLICT (id) DO UPDATE
SET public = EXCLUDED.public;

-- Grant ALL permissions
GRANT ALL ON storage.objects TO postgres, anon, authenticated, service_role;
GRANT ALL ON storage.buckets TO postgres, anon, authenticated, service_role;

-- Enable RLS
ALTER TABLE storage.objects ENABLE ROW LEVEL SECURITY;