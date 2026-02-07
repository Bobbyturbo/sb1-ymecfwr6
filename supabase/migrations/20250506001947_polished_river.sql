-- Drop existing storage policies
DROP POLICY IF EXISTS "storage_select" ON storage.objects;
DROP POLICY IF EXISTS "storage_insert" ON storage.objects;
DROP POLICY IF EXISTS "storage_update" ON storage.objects;
DROP POLICY IF EXISTS "storage_delete" ON storage.objects;

-- IMAGES BUCKET POLICIES

-- READ: Group members can view images in their groups
CREATE POLICY "Group members can view images" 
ON storage.objects
FOR SELECT 
TO authenticated
USING (
  bucket_id = 'images'
  AND (
    EXISTS (
      SELECT 1 FROM group_members
      WHERE user_id = auth.uid()
      AND group_id = CAST(SPLIT_PART(name, '/', 1) AS UUID)
    )
  )
);

-- INSERT: Group members can upload images to their groups
CREATE POLICY "Group members can upload images" 
ON storage.objects
FOR INSERT 
TO authenticated
WITH CHECK (
  bucket_id = 'images'
  AND (
    EXISTS (
      SELECT 1 FROM group_members
      WHERE user_id = auth.uid()
      AND group_id = CAST(SPLIT_PART(name, '/', 1) AS UUID)
    )
  )
);

-- UPDATE: Users can update their own images
CREATE POLICY "Users can update their own images" 
ON storage.objects
FOR UPDATE
TO authenticated
USING (
  bucket_id = 'images'
  AND owner = auth.uid()
)
WITH CHECK (
  bucket_id = 'images'
  AND owner = auth.uid()
);

-- DELETE: Image owner or group admin can delete
CREATE POLICY "Users can delete their own images or admin can" 
ON storage.objects
FOR DELETE
TO authenticated
USING (
  bucket_id = 'images'
  AND (
    owner = auth.uid()
    OR
    EXISTS (
      SELECT 1 FROM group_members
      WHERE user_id = auth.uid()
      AND group_id = CAST(SPLIT_PART(name, '/', 1) AS UUID)
      AND is_admin = true
    )
  )
);

-- VIDEOS BUCKET POLICIES

-- READ: Group members can view videos in their groups
CREATE POLICY "Group members can view videos" 
ON storage.objects
FOR SELECT 
TO authenticated
USING (
  bucket_id = 'videos'
  AND (
    EXISTS (
      SELECT 1 FROM group_members
      WHERE user_id = auth.uid()
      AND group_id = CAST(SPLIT_PART(name, '/', 1) AS UUID)
    )
  )
);

-- INSERT: Group members can upload videos to their groups
CREATE POLICY "Group members can upload videos" 
ON storage.objects
FOR INSERT 
TO authenticated
WITH CHECK (
  bucket_id = 'videos'
  AND (
    EXISTS (
      SELECT 1 FROM group_members
      WHERE user_id = auth.uid()
      AND group_id = CAST(SPLIT_PART(name, '/', 1) AS UUID)
    )
  )
);

-- UPDATE: Users can update their own videos
CREATE POLICY "Users can update their own videos" 
ON storage.objects
FOR UPDATE
TO authenticated
USING (
  bucket_id = 'videos'
  AND owner = auth.uid()
)
WITH CHECK (
  bucket_id = 'videos'
  AND owner = auth.uid()
);

-- DELETE: Video owner or group admin can delete
CREATE POLICY "Users can delete their own videos or admin can" 
ON storage.objects
FOR DELETE
TO authenticated
USING (
  bucket_id = 'videos'
  AND (
    owner = auth.uid()
    OR
    EXISTS (
      SELECT 1 FROM group_members
      WHERE user_id = auth.uid()
      AND group_id = CAST(SPLIT_PART(name, '/', 1) AS UUID)
      AND is_admin = true
    )
  )
);

-- TRACKS BUCKET POLICIES

-- READ: Group members can view tracks in their groups
CREATE POLICY "Group members can view tracks" 
ON storage.objects
FOR SELECT 
TO authenticated
USING (
  bucket_id = 'tracks'
  AND (
    EXISTS (
      SELECT 1 FROM group_members
      WHERE user_id = auth.uid()
      AND group_id = CAST(SPLIT_PART(name, '/', 1) AS UUID)
    )
  )
);

-- INSERT: Group members can upload tracks to their groups
CREATE POLICY "Group members can upload tracks" 
ON storage.objects
FOR INSERT 
TO authenticated
WITH CHECK (
  bucket_id = 'tracks'
  AND (
    EXISTS (
      SELECT 1 FROM group_members
      WHERE user_id = auth.uid()
      AND group_id = CAST(SPLIT_PART(name, '/', 1) AS UUID)
    )
  )
);

-- UPDATE: Users can update their own tracks
CREATE POLICY "Users can update their own tracks" 
ON storage.objects
FOR UPDATE
TO authenticated
USING (
  bucket_id = 'tracks'
  AND owner = auth.uid()
)
WITH CHECK (
  bucket_id = 'tracks'
  AND owner = auth.uid()
);

-- DELETE: Track owner or group admin can delete
CREATE POLICY "Users can delete their own tracks or admin can" 
ON storage.objects
FOR DELETE
TO authenticated
USING (
  bucket_id = 'tracks'
  AND (
    owner = auth.uid()
    OR
    EXISTS (
      SELECT 1 FROM group_members
      WHERE user_id = auth.uid()
      AND group_id = CAST(SPLIT_PART(name, '/', 1) AS UUID)
      AND is_admin = true
    )
  )
);

-- AVATARS BUCKET POLICIES

-- READ: Anyone can view avatars
CREATE POLICY "Anyone can view avatars" 
ON storage.objects
FOR SELECT 
USING (bucket_id = 'avatars');

-- INSERT: Users can only upload their own avatars
CREATE POLICY "Users can upload their own avatars" 
ON storage.objects
FOR INSERT 
TO authenticated
WITH CHECK (
  bucket_id = 'avatars'
  AND name LIKE concat(auth.uid(), '/%')
);

-- UPDATE: Users can only update their own avatars
CREATE POLICY "Users can update their own avatars" 
ON storage.objects
FOR UPDATE
TO authenticated
USING (
  bucket_id = 'avatars'
  AND name LIKE concat(auth.uid(), '/%')
)
WITH CHECK (
  bucket_id = 'avatars'
  AND name LIKE concat(auth.uid(), '/%')
);

-- DELETE: Users can only delete their own avatars
CREATE POLICY "Users can delete their own avatars" 
ON storage.objects
FOR DELETE
TO authenticated
USING (
  bucket_id = 'avatars'
  AND name LIKE concat(auth.uid(), '/%')
);

-- Enable RLS
ALTER TABLE storage.objects ENABLE ROW LEVEL SECURITY;

-- Ensure storage buckets exist with proper configuration
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
  ('images', 'images', true, 10485760, ARRAY['image/jpeg', 'image/png', 'image/gif', 'image/webp']),
  ('videos', 'videos', true, 52428800, ARRAY['video/mp4', 'video/webm']),
  ('tracks', 'tracks', true, 52428800, ARRAY['audio/mpeg', 'audio/wav']),
  ('avatars', 'avatars', true, 5242880, ARRAY['image/jpeg', 'image/png', 'image/gif', 'image/webp'])
ON CONFLICT (id) DO UPDATE
SET 
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

-- Grant necessary permissions
GRANT ALL ON storage.objects TO authenticated;
GRANT ALL ON storage.buckets TO authenticated;