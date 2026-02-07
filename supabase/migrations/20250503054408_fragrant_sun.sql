/*
  # Fix Storage Permissions

  1. Changes
    - Remove all RLS policies and recreate with minimal restrictions
    - Grant full permissions to all roles
    - Enable public access to buckets
*/

-- Drop all existing storage policies
DROP POLICY IF EXISTS "storage_select" ON storage.objects;
DROP POLICY IF EXISTS "storage_insert" ON storage.objects;
DROP POLICY IF EXISTS "storage_update" ON storage.objects;
DROP POLICY IF EXISTS "storage_delete" ON storage.objects;

-- Create minimal storage policies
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

-- Ensure storage buckets exist and are public
INSERT INTO storage.buckets (id, name, public)
VALUES
  ('images', 'images', true),
  ('videos', 'videos', true)
ON CONFLICT (id) DO UPDATE
SET public = true;

-- Grant all permissions
GRANT ALL ON storage.objects TO postgres, anon, authenticated, service_role;
GRANT ALL ON storage.buckets TO postgres, anon, authenticated, service_role;

-- Enable RLS but with permissive policies
ALTER TABLE storage.objects ENABLE ROW LEVEL SECURITY;