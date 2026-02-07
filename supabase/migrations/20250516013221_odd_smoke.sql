-- Drop existing policies
DROP POLICY IF EXISTS "tracks_select" ON tracks;
DROP POLICY IF EXISTS "tracks_insert" ON tracks;
DROP POLICY IF EXISTS "tracks_update" ON tracks;
DROP POLICY IF EXISTS "tracks_delete" ON tracks;
DROP POLICY IF EXISTS "storage_select" ON storage.objects;
DROP POLICY IF EXISTS "storage_insert" ON storage.objects;
DROP POLICY IF EXISTS "storage_update" ON storage.objects;
DROP POLICY IF EXISTS "storage_delete" ON storage.objects;

-- Create tracks policies
CREATE POLICY "tracks_select" ON tracks
  FOR SELECT TO authenticated
  USING (true);

CREATE POLICY "tracks_insert" ON tracks
  FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid());

CREATE POLICY "tracks_update" ON tracks
  FOR UPDATE TO authenticated
  USING (user_id = auth.uid());

CREATE POLICY "tracks_delete" ON tracks
  FOR DELETE TO authenticated
  USING (user_id = auth.uid());

-- Create storage policies
CREATE POLICY "storage_select" ON storage.objects
  FOR SELECT TO public
  USING (true);

CREATE POLICY "storage_insert" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (bucket_id IN ('tracks', 'images', 'videos', 'avatars'));

CREATE POLICY "storage_update" ON storage.objects
  FOR UPDATE TO authenticated
  USING (owner = auth.uid());

CREATE POLICY "storage_delete" ON storage.objects
  FOR DELETE TO authenticated
  USING (owner = auth.uid());

-- Enable RLS
ALTER TABLE tracks ENABLE ROW LEVEL SECURITY;
ALTER TABLE storage.objects ENABLE ROW LEVEL SECURITY;

-- Grant necessary permissions
GRANT ALL ON tracks TO authenticated;
GRANT ALL ON storage.objects TO authenticated;
GRANT ALL ON storage.buckets TO authenticated;