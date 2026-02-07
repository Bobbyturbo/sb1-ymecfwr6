-- Drop ALL existing storage policies
DROP POLICY IF EXISTS "storage_select" ON storage.objects;
DROP POLICY IF EXISTS "storage_insert" ON storage.objects;
DROP POLICY IF EXISTS "storage_update" ON storage.objects;
DROP POLICY IF EXISTS "storage_delete" ON storage.objects;
DROP POLICY IF EXISTS "images_select" ON storage.objects;
DROP POLICY IF EXISTS "images_insert" ON storage.objects;
DROP POLICY IF EXISTS "images_update" ON storage.objects;
DROP POLICY IF EXISTS "images_delete" ON storage.objects;
DROP POLICY IF EXISTS "Group members can view images" ON storage.objects;
DROP POLICY IF EXISTS "Group members can upload images" ON storage.objects;
DROP POLICY IF EXISTS "Users can update their own images" ON storage.objects;
DROP POLICY IF EXISTS "Users can delete their own images" ON storage.objects;
DROP POLICY IF EXISTS "Media Storage Access" ON storage.objects;
DROP POLICY IF EXISTS "Media Storage Upload" ON storage.objects;
DROP POLICY IF EXISTS "Media Storage Update" ON storage.objects;
DROP POLICY IF EXISTS "Media Storage Delete" ON storage.objects;

-- Create new, focused policies for images bucket
CREATE POLICY "images_select" ON storage.objects
  FOR SELECT TO public
  USING (bucket_id = 'images');

CREATE POLICY "images_insert" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'images');

CREATE POLICY "images_update" ON storage.objects
  FOR UPDATE TO authenticated
  USING (
    bucket_id = 'images' AND
    owner = auth.uid()
  );

CREATE POLICY "images_delete" ON storage.objects
  FOR DELETE TO authenticated
  USING (
    bucket_id = 'images' AND
    owner = auth.uid()
  );

-- Configure images bucket
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'images',
  'images',
  true,
  10485760, -- 10MB
  ARRAY['image/jpeg', 'image/png', 'image/gif', 'image/webp']
)
ON CONFLICT (id) DO UPDATE
SET 
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

-- Enable RLS
ALTER TABLE storage.objects ENABLE ROW LEVEL SECURITY;

-- Grant necessary permissions
GRANT ALL ON storage.objects TO authenticated;
GRANT ALL ON storage.buckets TO authenticated;