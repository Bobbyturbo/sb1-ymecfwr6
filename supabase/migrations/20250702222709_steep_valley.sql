-- Ensure storage buckets exist with proper configuration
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

-- Ensure media_items table has proper RLS policies
-- Drop existing policies that might be conflicting
DO $$
DECLARE
  policy_exists BOOLEAN;
BEGIN
  -- Check if media_items_insert_policy exists
  SELECT EXISTS (
    SELECT 1 FROM pg_policies 
    WHERE tablename = 'media_items' AND policyname = 'media_items_insert_policy'
  ) INTO policy_exists;
  
  IF policy_exists THEN
    DROP POLICY "media_items_insert_policy" ON media_items;
  END IF;

  -- Check if media_select exists
  SELECT EXISTS (
    SELECT 1 FROM pg_policies 
    WHERE tablename = 'media_items' AND policyname = 'media_select'
  ) INTO policy_exists;
  
  IF policy_exists THEN
    DROP POLICY "media_select" ON media_items;
  END IF;

  -- Check if media_insert exists
  SELECT EXISTS (
    SELECT 1 FROM pg_policies 
    WHERE tablename = 'media_items' AND policyname = 'media_insert'
  ) INTO policy_exists;
  
  IF policy_exists THEN
    DROP POLICY "media_insert" ON media_items;
  END IF;

  -- Check if media_update exists
  SELECT EXISTS (
    SELECT 1 FROM pg_policies 
    WHERE tablename = 'media_items' AND policyname = 'media_update'
  ) INTO policy_exists;
  
  IF policy_exists THEN
    DROP POLICY "media_update" ON media_items;
  END IF;

  -- Check if media_delete exists
  SELECT EXISTS (
    SELECT 1 FROM pg_policies 
    WHERE tablename = 'media_items' AND policyname = 'media_delete'
  ) INTO policy_exists;
  
  IF policy_exists THEN
    DROP POLICY "media_delete" ON media_items;
  END IF;
END $$;

-- Create simplified media_items policies
CREATE POLICY "media_select" ON media_items
  FOR SELECT TO authenticated
  USING (true);

CREATE POLICY "media_insert" ON media_items
  FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid());

CREATE POLICY "media_update" ON media_items
  FOR UPDATE TO authenticated
  USING (user_id = auth.uid());

CREATE POLICY "media_delete" ON media_items
  FOR DELETE TO authenticated
  USING (user_id = auth.uid());

-- Enable RLS on media_items
ALTER TABLE media_items ENABLE ROW LEVEL SECURITY;

-- Grant necessary permissions
GRANT ALL ON media_items TO authenticated;
GRANT ALL ON storage.buckets TO authenticated;