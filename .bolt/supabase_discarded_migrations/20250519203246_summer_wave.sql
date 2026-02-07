-- Drop ALL existing storage policies
DROP POLICY IF EXISTS "storage_select" ON storage.objects;
DROP POLICY IF EXISTS "storage_insert" ON storage.objects;
DROP POLICY IF EXISTS "storage_update" ON storage.objects;
DROP POLICY IF EXISTS "storage_delete" ON storage.objects;

-- Create maximally permissive policies for testing
CREATE POLICY "storage_select" ON storage.objects
  FOR SELECT TO public
  USING (true);

CREATE POLICY "storage_insert" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (true);

CREATE POLICY "storage_update" ON storage.objects
  FOR UPDATE TO authenticated
  USING (owner = auth.uid());

CREATE POLICY "storage_delete" ON storage.objects
  FOR DELETE TO authenticated
  USING (owner = auth.uid());

-- Configure storage buckets with minimal restrictions
INSERT INTO storage.buckets (id, name, public)
VALUES
  ('images', 'images', true),
  ('videos', 'videos', true),
  ('tracks', 'tracks', true),
  ('avatars', 'avatars', true)
ON CONFLICT (id) DO UPDATE
SET public = true;

-- Ensure RLS is enabled
ALTER TABLE storage.objects ENABLE ROW LEVEL SECURITY;

-- Grant necessary permissions
GRANT ALL ON storage.objects TO authenticated;
GRANT ALL ON storage.buckets TO authenticated;