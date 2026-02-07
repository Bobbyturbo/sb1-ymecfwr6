-- Add is_public column to media_items if it doesn't exist
DO $$ 
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'media_items' AND column_name = 'is_public'
  ) THEN
    ALTER TABLE media_items ADD COLUMN is_public BOOLEAN NOT NULL DEFAULT false;
  END IF;
END $$;

-- Add storage path and bucket reference columns if they don't exist
DO $$ 
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'media_items' AND column_name = 'storage_path'
  ) THEN
    ALTER TABLE media_items ADD COLUMN storage_path TEXT;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'media_items' AND column_name = 'bucket_id'
  ) THEN
    ALTER TABLE media_items ADD COLUMN bucket_id TEXT REFERENCES storage.buckets(id);
  END IF;
END $$;

-- Create index for better performance if it doesn't exist
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_indexes 
    WHERE indexname = 'idx_media_items_is_public'
  ) THEN
    CREATE INDEX idx_media_items_is_public ON media_items(is_public);
  END IF;
END $$;

-- Drop existing media_items policies to avoid conflicts
DO $$ 
BEGIN
  IF EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'media_items_insert_policy' AND tablename = 'media_items') THEN
    DROP POLICY "media_items_insert_policy" ON media_items;
  END IF;
  
  IF EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'media_items_select_policy' AND tablename = 'media_items') THEN
    DROP POLICY "media_items_select_policy" ON media_items;
  END IF;
  
  IF EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'media_items_update_policy' AND tablename = 'media_items') THEN
    DROP POLICY "media_items_update_policy" ON media_items;
  END IF;
  
  IF EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'media_items_delete_policy' AND tablename = 'media_items') THEN
    DROP POLICY "media_items_delete_policy" ON media_items;
  END IF;
  
  IF EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'media_items_permissive_insert' AND tablename = 'media_items') THEN
    DROP POLICY "media_items_permissive_insert" ON media_items;
  END IF;
  
  IF EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'media_select' AND tablename = 'media_items') THEN
    DROP POLICY "media_select" ON media_items;
  END IF;
  
  IF EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'media_insert' AND tablename = 'media_items') THEN
    DROP POLICY "media_insert" ON media_items;
  END IF;
  
  IF EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'media_update' AND tablename = 'media_items') THEN
    DROP POLICY "media_update" ON media_items;
  END IF;
  
  IF EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'media_delete' AND tablename = 'media_items') THEN
    DROP POLICY "media_delete" ON media_items;
  END IF;
  
  IF EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'media_items_select_own_or_public' AND tablename = 'media_items') THEN
    DROP POLICY "media_items_select_own_or_public" ON media_items;
  END IF;
  
  IF EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'media_items_select_v2' AND tablename = 'media_items') THEN
    DROP POLICY "media_items_select_v2" ON media_items;
  END IF;
  
  IF EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'media_items_insert_v2' AND tablename = 'media_items') THEN
    DROP POLICY "media_items_insert_v2" ON media_items;
  END IF;
  
  IF EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'media_items_update_v2' AND tablename = 'media_items') THEN
    DROP POLICY "media_items_update_v2" ON media_items;
  END IF;
  
  IF EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'media_items_delete_v2' AND tablename = 'media_items') THEN
    DROP POLICY "media_items_delete_v2" ON media_items;
  END IF;
END $$;

-- Create new media_items policies with unique names
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'media_items_select_v2' AND tablename = 'media_items') THEN
    CREATE POLICY "media_items_select_v2"
      ON media_items
      FOR SELECT
      TO authenticated
      USING (
        user_id = auth.uid() OR
        is_public = true OR
        (group_id IS NOT NULL AND EXISTS (
          SELECT 1 FROM group_members
          WHERE group_id = media_items.group_id
          AND user_id = auth.uid()
        ))
      );
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'media_items_insert_v2' AND tablename = 'media_items') THEN
    CREATE POLICY "media_items_insert_v2"
      ON media_items
      FOR INSERT
      TO authenticated
      WITH CHECK (user_id = auth.uid());
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'media_items_update_v2' AND tablename = 'media_items') THEN
    CREATE POLICY "media_items_update_v2"
      ON media_items
      FOR UPDATE
      TO authenticated
      USING (user_id = auth.uid());
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'media_items_delete_v2' AND tablename = 'media_items') THEN
    CREATE POLICY "media_items_delete_v2"
      ON media_items
      FOR DELETE
      TO authenticated
      USING (
        user_id = auth.uid() OR
        (group_id IS NOT NULL AND EXISTS (
          SELECT 1 FROM group_members
          WHERE group_id = media_items.group_id
          AND user_id = auth.uid()
          AND is_admin = true
        ))
      );
  END IF;
END $$;

-- Configure storage buckets with proper settings
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
  ('videos', 'videos', true, 52428800, ARRAY[
    'video/mp4',
    'video/webm',
    'video/quicktime',
    'video/x-msvideo',
    'video/mpeg',
    'video/ogg',
    'video/3gpp'
  ])
ON CONFLICT (id) DO UPDATE
SET 
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

-- Enable RLS on media_items
ALTER TABLE media_items ENABLE ROW LEVEL SECURITY;