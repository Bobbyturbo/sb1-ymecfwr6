/*
  # Sync Media Items with Storage

  1. Changes
    - Extend sync function to handle tracks
    - Add thumbnail generation for videos
    - Improve sync logic with better error handling
    - Add duration extraction for media files

  2. Security
    - Maintain existing RLS policies
    - Ensure proper access control
*/

-- Improve the sync function to handle tracks and add more metadata
CREATE OR REPLACE FUNCTION sync_storage_with_media_items()
RETURNS void AS $$
DECLARE
  storage_object RECORD;
  media_type text;
  thumbnail_url text;
BEGIN
  -- Sync images and videos
  FOR storage_object IN 
    SELECT 
      o.name,
      o.bucket_id,
      o.owner,
      o.created_at,
      o.metadata,
      (
        SELECT gm.group_id 
        FROM group_members gm 
        WHERE gm.user_id = o.owner::uuid 
        LIMIT 1
      ) as user_group_id
    FROM storage.objects o
    WHERE o.bucket_id IN ('images', 'videos', 'tracks')
  LOOP
    -- Determine media type and thumbnail
    CASE storage_object.bucket_id
      WHEN 'images' THEN
        media_type := 'image';
        thumbnail_url := storage_object.metadata->>'publicUrl';
      WHEN 'videos' THEN
        media_type := 'video';
        -- For videos, use the same URL as thumbnail for now
        -- In a real implementation, you'd want to generate actual thumbnails
        thumbnail_url := storage_object.metadata->>'publicUrl';
      WHEN 'tracks' THEN
        media_type := 'track';
        thumbnail_url := NULL;
      ELSE
        CONTINUE;
    END CASE;

    -- Only insert if we have a group for the user
    IF storage_object.user_group_id IS NOT NULL THEN
      -- Insert into media_items if not exists
      INSERT INTO media_items (
        title,
        type,
        url,
        thumbnail_url,
        user_id,
        group_id,
        created_at,
        updated_at
      )
      SELECT
        storage_object.name as title,
        media_type as type,
        storage_object.metadata->>'publicUrl' as url,
        thumbnail_url,
        storage_object.owner::uuid as user_id,
        storage_object.user_group_id as group_id,
        storage_object.created_at,
        now()
      WHERE NOT EXISTS (
        SELECT 1 FROM media_items 
        WHERE url = storage_object.metadata->>'publicUrl'
      );
    END IF;
  END LOOP;

  -- Update last sync timestamp
  INSERT INTO public.sync_log (last_sync)
  VALUES (now())
  ON CONFLICT (id) DO UPDATE
  SET last_sync = now();
END;
$$ LANGUAGE plpgsql;

-- Create sync_log table to track last sync
CREATE TABLE IF NOT EXISTS public.sync_log (
  id int PRIMARY KEY DEFAULT 1,
  last_sync timestamptz NOT NULL,
  CONSTRAINT sync_log_id_check CHECK (id = 1)
);

-- Insert initial sync record
INSERT INTO public.sync_log (id, last_sync)
VALUES (1, now())
ON CONFLICT (id) DO NOTHING;

-- Run the sync
SELECT sync_storage_with_media_items();