-- Disable RLS temporarily to debug the issue
ALTER TABLE media_items DISABLE ROW LEVEL SECURITY;
ALTER TABLE storage.objects DISABLE ROW LEVEL SECURITY;
ALTER TABLE groups DISABLE ROW LEVEL SECURITY;
ALTER TABLE group_members DISABLE ROW LEVEL SECURITY;

-- Ensure proper permissions are granted
GRANT ALL ON media_items TO authenticated;
GRANT ALL ON storage.objects TO authenticated;
GRANT ALL ON groups TO authenticated;
GRANT ALL ON group_members TO authenticated;

-- Ensure storage buckets are public
UPDATE storage.buckets 
SET public = true 
WHERE id IN ('images', 'videos', 'avatars');