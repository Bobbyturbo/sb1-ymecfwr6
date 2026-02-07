/*
  # Fix Media Upload Policies

  1. Changes
    - Add policies for personal group media uploads
    - Fix storage policies for user uploads
    - Ensure proper group access control
*/

-- Drop existing problematic policies
DROP POLICY IF EXISTS "media_select" ON media_items;
DROP POLICY IF EXISTS "media_insert" ON media_items;
DROP POLICY IF EXISTS "media_update" ON media_items;
DROP POLICY IF EXISTS "media_delete" ON media_items;
DROP POLICY IF EXISTS "storage_select" ON storage.objects;
DROP POLICY IF EXISTS "storage_insert" ON storage.objects;
DROP POLICY IF EXISTS "storage_update" ON storage.objects;
DROP POLICY IF EXISTS "storage_delete" ON storage.objects;

-- Create simplified media_items policies
CREATE POLICY "media_select" ON media_items
  FOR SELECT TO authenticated
  USING (
    user_id = auth.uid() OR
    EXISTS (
      SELECT 1 FROM group_members
      WHERE group_id = media_items.group_id
      AND user_id = auth.uid()
    )
  );

CREATE POLICY "media_insert" ON media_items
  FOR INSERT TO authenticated
  WITH CHECK (
    user_id = auth.uid() AND
    (
      -- Allow insert into personal group (where group_id = user_id)
      group_id = auth.uid() OR
      -- Allow insert into groups user is member of
      EXISTS (
        SELECT 1 FROM group_members
        WHERE group_id = media_items.group_id
        AND user_id = auth.uid()
      )
    )
  );

CREATE POLICY "media_update" ON media_items
  FOR UPDATE TO authenticated
  USING (user_id = auth.uid());

CREATE POLICY "media_delete" ON media_items
  FOR DELETE TO authenticated
  USING (user_id = auth.uid());

-- Create simplified storage policies
CREATE POLICY "storage_select" ON storage.objects
  FOR SELECT TO public
  USING (bucket_id IN ('images', 'videos', 'avatars'));

CREATE POLICY "storage_insert" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (bucket_id IN ('images', 'videos', 'avatars'));

CREATE POLICY "storage_update" ON storage.objects
  FOR UPDATE TO authenticated
  USING (owner = auth.uid());

CREATE POLICY "storage_delete" ON storage.objects
  FOR DELETE TO authenticated
  USING (owner = auth.uid());

-- Ensure storage buckets exist and are public
INSERT INTO storage.buckets (id, name, public)
VALUES
  ('images', 'images', true),
  ('videos', 'videos', true),
  ('avatars', 'avatars', true)
ON CONFLICT (id) DO UPDATE
SET public = true;

-- Enable RLS
ALTER TABLE media_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE storage.objects ENABLE ROW LEVEL SECURITY;

-- Grant necessary permissions
GRANT ALL ON media_items TO authenticated;
GRANT ALL ON storage.objects TO authenticated;
GRANT ALL ON storage.buckets TO authenticated;