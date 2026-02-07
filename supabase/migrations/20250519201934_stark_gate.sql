/*
  # Separate Media Tables

  1. New Tables
    - `images`
      - `id` (uuid, primary key)
      - `title` (text)
      - `url` (text)
      - `thumbnail_url` (text)
      - `location` (text)
      - `user_id` (uuid, foreign key)
      - `group_id` (uuid, foreign key)
      - `created_at` (timestamptz)
      - `updated_at` (timestamptz)
      - `storage_path` (text)
      - `file_name` (text)
      - `bucket_id` (text)

    - `videos` (same structure as images)

  2. Security
    - Enable RLS on both tables
    - Add policies for proper access control
*/

-- Create images table
CREATE TABLE IF NOT EXISTS images (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  url text NOT NULL,
  thumbnail_url text,
  location text,
  user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  group_id uuid REFERENCES groups(id) ON DELETE CASCADE,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  storage_path text,
  file_name text,
  bucket_id text REFERENCES storage.buckets(id)
);

-- Create videos table
CREATE TABLE IF NOT EXISTS videos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  url text NOT NULL,
  thumbnail_url text,
  duration text,
  location text,
  user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  group_id uuid REFERENCES groups(id) ON DELETE CASCADE,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  storage_path text,
  file_name text,
  bucket_id text REFERENCES storage.buckets(id)
);

-- Enable RLS
ALTER TABLE images ENABLE ROW LEVEL SECURITY;
ALTER TABLE videos ENABLE ROW LEVEL SECURITY;

-- Create policies for images
CREATE POLICY "images_select" ON images
  FOR SELECT TO authenticated
  USING (
    user_id = auth.uid() OR
    (group_id IS NOT NULL AND EXISTS (
      SELECT 1 FROM group_members
      WHERE group_id = images.group_id
      AND user_id = auth.uid()
    ))
  );

CREATE POLICY "images_insert" ON images
  FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid());

CREATE POLICY "images_update" ON images
  FOR UPDATE TO authenticated
  USING (user_id = auth.uid());

CREATE POLICY "images_delete" ON images
  FOR DELETE TO authenticated
  USING (user_id = auth.uid());

-- Create policies for videos
CREATE POLICY "videos_select" ON videos
  FOR SELECT TO authenticated
  USING (
    user_id = auth.uid() OR
    (group_id IS NOT NULL AND EXISTS (
      SELECT 1 FROM group_members
      WHERE group_id = videos.group_id
      AND user_id = auth.uid()
    ))
  );

CREATE POLICY "videos_insert" ON videos
  FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid());

CREATE POLICY "videos_update" ON videos
  FOR UPDATE TO authenticated
  USING (user_id = auth.uid());

CREATE POLICY "videos_delete" ON videos
  FOR DELETE TO authenticated
  USING (user_id = auth.uid());

-- Add indexes
CREATE INDEX IF NOT EXISTS idx_images_user_id ON images(user_id);
CREATE INDEX IF NOT EXISTS idx_images_group_id ON images(group_id);
CREATE INDEX IF NOT EXISTS idx_videos_user_id ON videos(user_id);
CREATE INDEX IF NOT EXISTS idx_videos_group_id ON videos(group_id);

-- Add updated_at triggers
CREATE TRIGGER update_images_updated_at
  BEFORE UPDATE ON images
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_videos_updated_at
  BEFORE UPDATE ON videos
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

-- Grant permissions
GRANT ALL ON images TO authenticated;
GRANT ALL ON videos TO authenticated;