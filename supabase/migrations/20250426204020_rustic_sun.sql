/*
  # Sync Media Storage with Database

  1. Changes
    - Create improved sync function
    - Add trigger for automatic syncing
    - Add metadata handling
    - Add error logging
*/

-- Create error log table
CREATE TABLE IF NOT EXISTS sync_errors (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  error_message text NOT NULL,
  object_name text,
  bucket_id text,
  created_at timestamptz DEFAULT now()
);

-- Improve sync function with error handling and metadata
CREATE OR REPLACE FUNCTION sync_storage_with_media_items()
RETURNS void AS $$
DECLARE
  storage_object RECORD;
  media_type text;
  thumbnail_url text;
  duration text;
  location text;
  error_details text;
BEGIN
  -- Sync media from storage
  FOR storage_object IN 
    SELECT 
      o.name,
      o.bucket_id,
      o.owner,
      o.created_at,
      o.metadata,
      o.id as storage_id,
      (
        SELECT gm.group_id 
        FROM group_members gm 
        WHERE gm.user_id = o.owner::uuid 
        ORDER BY gm.joined_at DESC
        LIMIT 1
      ) as user_group_id
    FROM storage.objects o
    WHERE o.bucket_id IN ('images', 'videos')
    AND NOT EXISTS (
      SELECT 1 FROM media_items 
      WHERE url = o.metadata->>'publicUrl'
    )
  LOOP
    BEGIN
      -- Determine media type and metadata
      CASE storage_object.bucket_id
        WHEN 'images' THEN
          media_type := 'image';
          thumbnail_url := storage_object.metadata->>'publicUrl';
          duration := NULL;
          -- Extract location from metadata if available
          location := storage_object.metadata->>'location';
          
        WHEN 'videos' THEN
          media_type := 'video';
          thumbnail_url := storage_object.metadata->>'publicUrl';
          -- Extract duration from metadata if available
          duration := storage_object.metadata->>'duration';
          location := storage_object.metadata->>'location';
        
        ELSE
          CONTINUE;
      END CASE;

      -- Only insert if we have a group for the user
      IF storage_object.user_group_id IS NOT NULL THEN
        -- Insert into media_items
        INSERT INTO media_items (
          title,
          type,
          url,
          thumbnail_url,
          duration,
          location,
          user_id,
          group_id,
          created_at,
          updated_at
        )
        VALUES (
          storage_object.name,
          media_type,
          storage_object.metadata->>'publicUrl',
          thumbnail_url,
          duration,
          location,
          storage_object.owner::uuid,
          storage_object.user_group_id,
          storage_object.created_at,
          now()
        );
      ELSE
        -- Log error for objects without a group
        INSERT INTO sync_errors (error_message, object_name, bucket_id)
        VALUES (
          'No group found for user',
          storage_object.name,
          storage_object.bucket_id
        );
      END IF;

    EXCEPTION WHEN OTHERS THEN
      -- Log any errors that occur during processing
      GET STACKED DIAGNOSTICS error_details = PG_EXCEPTION_DETAIL;
      INSERT INTO sync_errors (error_message, object_name, bucket_id)
      VALUES (
        SQLERRM || ' - ' || error_details,
        storage_object.name,
        storage_object.bucket_id
      );
    END;
  END LOOP;

  -- Update last sync timestamp
  INSERT INTO sync_log (id, last_sync)
  VALUES (1, now())
  ON CONFLICT (id) DO UPDATE
  SET last_sync = now();
END;
$$ LANGUAGE plpgsql;

-- Create trigger function for automatic syncing
CREATE OR REPLACE FUNCTION trigger_media_sync()
RETURNS trigger AS $$
BEGIN
  -- Only sync for images and videos
  IF NEW.bucket_id IN ('images', 'videos') THEN
    PERFORM sync_storage_with_media_items();
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create trigger on storage.objects
DROP TRIGGER IF EXISTS storage_media_sync ON storage.objects;
CREATE TRIGGER storage_media_sync
  AFTER INSERT ON storage.objects
  FOR EACH ROW
  EXECUTE FUNCTION trigger_media_sync();

-- Run initial sync
SELECT sync_storage_with_media_items();