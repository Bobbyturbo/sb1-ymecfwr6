/*
  # Fix Storage Buckets and RLS Policies

  1. Create Storage Buckets
    - Ensure buckets exist with proper public access
    - Set up RLS policies for each bucket
  
  2. Fix RLS Policies
    - Update policies to handle group access properly
    - Ensure proper owner-based access
*/

-- Create storage buckets if they don't exist
DO $$
BEGIN
  INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
  VALUES
    ('avatars', 'avatars', true, 5242880, ARRAY['image/jpeg', 'image/png', 'image/gif']),
    ('images', 'images', true, 10485760, ARRAY['image/jpeg', 'image/png', 'image/gif']),
    ('videos', 'videos', true, 52428800, ARRAY['video/mp4', 'video/webm']),
    ('tracks', 'tracks', true, 52428800, ARRAY['audio/mpeg', 'audio/wav'])
  ON CONFLICT (id) DO UPDATE
  SET 
    public = EXCLUDED.public,
    file_size_limit = EXCLUDED.file_size_limit,
    allowed_mime_types = EXCLUDED.allowed_mime_types;
END $$;

-- Drop existing storage policies to avoid conflicts
DROP POLICY IF EXISTS "Avatar images are publicly accessible" ON storage.objects;
DROP POLICY IF EXISTS "Anyone can upload an avatar" ON storage.objects;
DROP POLICY IF EXISTS "Users can update own avatar" ON storage.objects;
DROP POLICY IF EXISTS "Users can delete own avatar" ON storage.objects;
DROP POLICY IF EXISTS "Images are publicly accessible" ON storage.objects;
DROP POLICY IF EXISTS "Authenticated users can upload images" ON storage.objects;
DROP POLICY IF EXISTS "Users can update own images" ON storage.objects;
DROP POLICY IF EXISTS "Users can delete own images" ON storage.objects;
DROP POLICY IF EXISTS "Videos are publicly accessible" ON storage.objects;
DROP POLICY IF EXISTS "Authenticated users can upload videos" ON storage.objects;
DROP POLICY IF EXISTS "Users can update own videos" ON storage.objects;
DROP POLICY IF EXISTS "Users can delete own videos" ON storage.objects;
DROP POLICY IF EXISTS "Tracks are publicly accessible" ON storage.objects;
DROP POLICY IF EXISTS "Authenticated users can upload tracks" ON storage.objects;
DROP POLICY IF EXISTS "Users can update own tracks" ON storage.objects;
DROP POLICY IF EXISTS "Users can delete own tracks" ON storage.objects;

-- Create new storage policies
CREATE POLICY "Public Access"
  ON storage.objects FOR SELECT
  USING (bucket_id IN ('avatars', 'images', 'videos', 'tracks'));

CREATE POLICY "Authenticated Upload"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id IN ('avatars', 'images', 'videos', 'tracks')
    AND (auth.uid() = owner)
  );

CREATE POLICY "Owner Access"
  ON storage.objects FOR UPDATE
  TO authenticated
  USING (auth.uid() = owner)
  WITH CHECK (auth.uid() = owner);

CREATE POLICY "Owner Delete"
  ON storage.objects FOR DELETE
  TO authenticated
  USING (auth.uid() = owner);

-- Update group members policies
DROP POLICY IF EXISTS "Anyone can read public group members" ON group_members;
DROP POLICY IF EXISTS "Members can read their own groups" ON group_members;
DROP POLICY IF EXISTS "Admins can manage members" ON group_members;

CREATE POLICY "Public Group Access"
  ON group_members
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM groups
      WHERE id = group_members.group_id
      AND (NOT is_private OR EXISTS (
        SELECT 1 FROM group_members gm
        WHERE gm.group_id = groups.id
        AND gm.user_id = auth.uid()
      ))
    )
  );

CREATE POLICY "Member Management"
  ON group_members
  FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM group_members gm
      WHERE gm.group_id = group_members.group_id
      AND gm.user_id = auth.uid()
      AND (gm.is_admin OR group_members.user_id = auth.uid())
    )
  );