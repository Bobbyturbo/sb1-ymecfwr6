/*
  # Create Albums Table (Fixed)

  1. New Tables
    - `albums`
      - `id` (uuid, primary key)
      - `title` (text) - Album title
      - `description` (text, optional) - Album description
      - `user_id` (uuid) - Owner of the album
      - `group_id` (uuid, optional) - Associated group if any
      - `cover_image_url` (text, optional) - First image or selected cover
      - `created_at` (timestamptz) - Creation timestamp
      - `updated_at` (timestamptz) - Update timestamp
      - `is_public` (boolean) - Whether album is public
      - `location` (text, optional) - Location for the album

  2. Security
    - Enable RLS on `albums` table
    - Add policies for CRUD operations

  3. Migration Strategy
    - Clear existing orphaned album_id references
    - Create albums table
    - Add foreign key constraint
*/

-- Clear orphaned album_id references in media_items
UPDATE media_items SET album_id = NULL WHERE album_id IS NOT NULL;

-- Create albums table
CREATE TABLE IF NOT EXISTS albums (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  description text,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  group_id uuid REFERENCES groups(id) ON DELETE CASCADE,
  cover_image_url text,
  location text,
  is_public boolean NOT NULL DEFAULT true,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Enable RLS
ALTER TABLE albums ENABLE ROW LEVEL SECURITY;

-- Create indexes
CREATE INDEX IF NOT EXISTS idx_albums_user_id ON albums(user_id);
CREATE INDEX IF NOT EXISTS idx_albums_group_id ON albums(group_id);
CREATE INDEX IF NOT EXISTS idx_albums_created_at ON albums(created_at DESC);

-- RLS Policies for albums

-- Users can view their own albums
CREATE POLICY "Users can view own albums"
  ON albums FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

-- Users can create their own albums
CREATE POLICY "Users can create own albums"
  ON albums FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

-- Users can update their own albums
CREATE POLICY "Users can update own albums"
  ON albums FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- Users can delete their own albums
CREATE POLICY "Users can delete own albums"
  ON albums FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);

-- Group members can view group albums
CREATE POLICY "Group members can view group albums"
  ON albums FOR SELECT
  TO authenticated
  USING (
    group_id IS NOT NULL
    AND EXISTS (
      SELECT 1 FROM group_members
      WHERE group_members.group_id = albums.group_id
      AND group_members.user_id = auth.uid()
    )
  );

-- Users can view public albums
CREATE POLICY "Anyone can view public albums"
  ON albums FOR SELECT
  TO authenticated
  USING (is_public = true);

-- Add foreign key constraint to media_items.album_id
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.table_constraints
    WHERE constraint_name = 'media_items_album_id_fkey'
    AND table_name = 'media_items'
  ) THEN
    ALTER TABLE media_items
    ADD CONSTRAINT media_items_album_id_fkey
    FOREIGN KEY (album_id) REFERENCES albums(id) ON DELETE CASCADE;
  END IF;
END $$;