-- This migration focuses only on configuring storage buckets properly
-- We can't directly modify storage.objects policies as we don't have ownership

-- Configure storage buckets with proper settings
-- This operation is allowed as we have permissions to insert/update buckets
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
  ('videos', 'videos', true, 52428800, ARRAY['video/mp4', 'video/webm']),
  ('images', 'images', true, 10485760, ARRAY['image/jpeg', 'image/png', 'image/gif', 'image/webp']),
  ('tracks', 'tracks', true, 52428800, ARRAY['audio/mpeg', 'audio/wav']),
  ('avatars', 'avatars', true, 5242880, ARRAY['image/jpeg', 'image/png', 'image/gif', 'image/webp'])
ON CONFLICT (id) DO UPDATE
SET 
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

-- Note: We cannot directly modify storage.objects RLS policies
-- These policies must be configured through the Supabase Dashboard
-- or by a user with ownership privileges on the storage.objects table

-- We can still create a function to help with media item access checks
CREATE OR REPLACE FUNCTION public.check_media_access(media_user_id uuid)
RETURNS boolean AS $$
BEGIN
  RETURN auth.uid() = media_user_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Update our own tables' policies which we do have permission to modify
-- Drop existing media_items policies if they exist
DROP POLICY IF EXISTS "media_items_insert_policy" ON media_items;
DROP POLICY IF EXISTS "media_items_select_policy" ON media_items;
DROP POLICY IF EXISTS "media_items_update_policy" ON media_items;
DROP POLICY IF EXISTS "media_items_delete_policy" ON media_items;

-- Create permissive policies for media_items
CREATE POLICY "media_items_insert_policy" ON media_items
  FOR INSERT
  TO authenticated
  WITH CHECK (true);

CREATE POLICY "media_items_select_policy" ON media_items
  FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "media_items_update_policy" ON media_items
  FOR UPDATE
  TO authenticated
  USING (user_id = auth.uid());

CREATE POLICY "media_items_delete_policy" ON media_items
  FOR DELETE
  TO authenticated
  USING (user_id = auth.uid());

-- Ensure RLS is enabled on media_items
ALTER TABLE media_items ENABLE ROW LEVEL SECURITY;