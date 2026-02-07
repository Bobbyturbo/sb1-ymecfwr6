-- Disable RLS on storage.objects table
ALTER TABLE storage.objects DISABLE ROW LEVEL SECURITY;

-- Ensure buckets are public
UPDATE storage.buckets 
SET public = true 
WHERE id IN ('images', 'videos', 'avatars');

-- Grant full permissions
GRANT ALL ON storage.objects TO authenticated;
GRANT ALL ON storage.buckets TO authenticated;