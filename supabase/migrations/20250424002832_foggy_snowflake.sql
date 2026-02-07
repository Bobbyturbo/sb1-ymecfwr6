/*
  # Fix Storage Issues

  1. Create Storage Buckets
    - `avatars` for user profile pictures
    - `images` for image media items
    - `videos` for video media items
    - `tracks` for audio tracks

  2. Security
    - Enable public access for reading
    - Restrict write access to authenticated users
*/

-- Create storage buckets if they don't exist
INSERT INTO storage.buckets (id, name, public)
VALUES
  ('avatars', 'avatars', true),
  ('images', 'images', true),
  ('videos', 'videos', true),
  ('tracks', 'tracks', true)
ON CONFLICT (id) DO NOTHING;

-- Create policies for avatars bucket
CREATE POLICY "Avatar images are publicly accessible"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'avatars');

CREATE POLICY "Anyone can upload an avatar"
  ON storage.objects FOR INSERT
  WITH CHECK (
    bucket_id = 'avatars'
    AND auth.role() = 'authenticated'
  );

CREATE POLICY "Users can update own avatar"
  ON storage.objects FOR UPDATE
  USING (
    bucket_id = 'avatars'
    AND auth.uid() = owner
  );

CREATE POLICY "Users can delete own avatar"
  ON storage.objects FOR DELETE
  USING (
    bucket_id = 'avatars'
    AND auth.uid() = owner
  );

-- Create policies for images bucket
CREATE POLICY "Images are publicly accessible"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'images');

CREATE POLICY "Authenticated users can upload images"
  ON storage.objects FOR INSERT
  WITH CHECK (
    bucket_id = 'images'
    AND auth.role() = 'authenticated'
  );

CREATE POLICY "Users can update own images"
  ON storage.objects FOR UPDATE
  USING (
    bucket_id = 'images'
    AND auth.uid() = owner
  );

CREATE POLICY "Users can delete own images"
  ON storage.objects FOR DELETE
  USING (
    bucket_id = 'images'
    AND auth.uid() = owner
  );

-- Create policies for videos bucket
CREATE POLICY "Videos are publicly accessible"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'videos');

CREATE POLICY "Authenticated users can upload videos"
  ON storage.objects FOR INSERT
  WITH CHECK (
    bucket_id = 'videos'
    AND auth.role() = 'authenticated'
  );

CREATE POLICY "Users can update own videos"
  ON storage.objects FOR UPDATE
  USING (
    bucket_id = 'videos'
    AND auth.uid() = owner
  );

CREATE POLICY "Users can delete own videos"
  ON storage.objects FOR DELETE
  USING (
    bucket_id = 'videos'
    AND auth.uid() = owner
  );

-- Create policies for tracks bucket
CREATE POLICY "Tracks are publicly accessible"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'tracks');

CREATE POLICY "Authenticated users can upload tracks"
  ON storage.objects FOR INSERT
  WITH CHECK (
    bucket_id = 'tracks'
    AND auth.role() = 'authenticated'
  );

CREATE POLICY "Users can update own tracks"
  ON storage.objects FOR UPDATE
  USING (
    bucket_id = 'tracks'
    AND auth.uid() = owner
  );

CREATE POLICY "Users can delete own tracks"
  ON storage.objects FOR DELETE
  USING (
    bucket_id = 'tracks'
    AND auth.uid() = owner
  );