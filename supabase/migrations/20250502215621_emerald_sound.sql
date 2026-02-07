/*
  # Fix RLS Policies for Media Upload

  1. Changes
    - Update storage policies to allow uploads
    - Fix media_items policies
    - Add proper bucket configuration
*/

-- Drop existing storage policies
DROP POLICY IF EXISTS "storage_select_policy" ON storage.objects;
DROP POLICY IF EXISTS "storage_insert_policy" ON storage.objects;
DROP POLICY IF EXISTS "storage_update_policy" ON storage.objects;
DROP POLICY IF EXISTS "storage_delete_policy" ON storage.objects;

-- Create new storage policies with simplified access
CREATE POLICY "storage_select_policy" ON storage.objects
  FOR SELECT TO public
  USING (true);

CREATE POLICY "storage_insert_policy" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (true);

CREATE POLICY "storage_update_policy" ON storage.objects
  FOR UPDATE TO authenticated
  USING (auth.uid() = owner);

CREATE POLICY "storage_delete_policy" ON storage.objects
  FOR DELETE TO authenticated
  USING (auth.uid() = owner);

-- Drop existing media_items policies
DROP POLICY IF EXISTS "media_items_select_policy" ON media_items;
DROP POLICY IF EXISTS "media_items_insert_policy" ON media_items;
DROP POLICY IF EXISTS "media_items_update_policy" ON media_items;
DROP POLICY IF EXISTS "media_items_delete_policy" ON media_items;

-- Create new media_items policies
CREATE POLICY "media_items_select_policy" ON media_items
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM group_members
      WHERE group_id = media_items.group_id
      AND user_id = auth.uid()
    )
  );

CREATE POLICY "media_items_insert_policy" ON media_items
  FOR INSERT TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM group_members
      WHERE group_id = media_items.group_id
      AND user_id = auth.uid()
    )
  );

CREATE POLICY "media_items_update_policy" ON media_items
  FOR UPDATE TO authenticated
  USING (
    user_id = auth.uid() OR
    EXISTS (
      SELECT 1 FROM group_members
      WHERE group_id = media_items.group_id
      AND user_id = auth.uid()
      AND is_admin = true
    )
  );

CREATE POLICY "media_items_delete_policy" ON media_items
  FOR DELETE TO authenticated
  USING (
    user_id = auth.uid() OR
    EXISTS (
      SELECT 1 FROM group_members
      WHERE group_id = media_items.group_id
      AND user_id = auth.uid()
      AND is_admin = true
    )
  );

-- Ensure storage buckets exist with proper configuration
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
  ('images', 'images', true, 10485760, ARRAY['image/jpeg', 'image/png', 'image/gif', 'image/webp']),
  ('videos', 'videos', true, 52428800, ARRAY['video/mp4', 'video/webm'])
ON CONFLICT (id) DO UPDATE
SET 
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

-- Grant necessary permissions
GRANT ALL ON storage.objects TO postgres, anon, authenticated, service_role;
GRANT ALL ON storage.buckets TO postgres, anon, authenticated, service_role;