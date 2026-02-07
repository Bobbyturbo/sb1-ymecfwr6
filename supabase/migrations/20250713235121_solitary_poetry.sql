/*
  # Fix Video Upload RLS Policies

  1. Changes
    - Add is_public column to media_items table
    - Update RLS policies for media_items table
    - Configure storage bucket policies for videos
    - Fix authentication issues with video uploads

  2. Security
    - Ensure proper user isolation
    - Allow authenticated users to upload videos
    - Maintain group-based access control
*/

-- Add is_public column to media_items if it doesn't exist
DO $$ 
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'media_items' AND column_name = 'is_public'
  ) THEN
    ALTER TABLE media_items ADD COLUMN is_public BOOLEAN NOT NULL DEFAULT FALSE;
  END IF;
END $$;

-- Make sure group_id is nullable in media_items
ALTER TABLE media_items
ALTER COLUMN group_id DROP NOT NULL;

-- Drop all existing policies on media_items to avoid conflicts
DROP POLICY IF EXISTS "media_delete" ON media_items;
DROP POLICY IF EXISTS "media_insert" ON media_items;
DROP POLICY IF EXISTS "media_items_delete_policy" ON media_items;
DROP POLICY IF EXISTS "media_items_insert_policy" ON media_items;
DROP POLICY IF EXISTS "media_items_permissive_insert" ON media_items;
DROP POLICY IF EXISTS "media_items_select_policy" ON media_items;
DROP POLICY IF EXISTS "media_items_update_policy" ON media_items;
DROP POLICY IF EXISTS "media_select" ON media_items;
DROP POLICY IF EXISTS "media_update" ON media_items;
DROP POLICY IF EXISTS "media_items_insert_own" ON media_items;
DROP POLICY IF EXISTS "media_items_select_own_or_public" ON media_items;
DROP POLICY IF EXISTS "media_items_update_own" ON media_items;
DROP POLICY IF EXISTS "media_items_delete_own_or_admin" ON media_items;

-- Create comprehensive policies for media_items
CREATE POLICY "media_items_select_own_or_public" ON media_items
  FOR SELECT TO authenticated
  USING (
    user_id = auth.uid() OR
    is_public = true OR
    (group_id IS NOT NULL AND EXISTS (
      SELECT 1 FROM group_members
      WHERE group_id = media_items.group_id
      AND user_id = auth.uid()
    ))
  );

CREATE POLICY "media_items_insert_own" ON media_items
  FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid());

CREATE POLICY "media_items_update_own" ON media_items
  FOR UPDATE TO authenticated
  USING (user_id = auth.uid());

CREATE POLICY "media_items_delete_own_or_admin" ON media_items
  FOR DELETE TO authenticated
  USING (
    user_id = auth.uid() OR
    (group_id IS NOT NULL AND EXISTS (
      SELECT 1 FROM group_members
      WHERE group_id = media_items.group_id
      AND user_id = auth.uid()
      AND is_admin = true
    ))
  );

-- Enable RLS on media_items
ALTER TABLE media_items ENABLE ROW LEVEL SECURITY;

-- Configure storage buckets with proper settings
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
  ('videos', 'videos', true, 52428800, ARRAY['video/mp4', 'video/webm', 'video/quicktime', 'video/x-msvideo']),
  ('images', 'images', true, 10485760, ARRAY['image/jpeg', 'image/png', 'image/gif', 'image/webp']),
  ('tracks', 'tracks', true, 52428800, ARRAY['audio/mpeg', 'audio/wav']),
  ('avatars', 'avatars', true, 5242880, ARRAY['image/jpeg', 'image/png', 'image/gif', 'image/webp'])
ON CONFLICT (id) DO UPDATE
SET 
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

-- Create indexes for better performance
CREATE INDEX IF NOT EXISTS idx_media_items_user_id ON media_items(user_id);
CREATE INDEX IF NOT EXISTS idx_media_items_group_id ON media_items(group_id);
CREATE INDEX IF NOT EXISTS idx_media_items_type ON media_items(type);
CREATE INDEX IF NOT EXISTS idx_media_items_is_public ON media_items(is_public);

-- Grant necessary permissions
GRANT ALL ON media_items TO authenticated;
GRANT ALL ON storage.buckets TO authenticated;