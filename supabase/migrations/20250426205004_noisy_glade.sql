-- Add new columns to media_items
ALTER TABLE media_items
ADD COLUMN IF NOT EXISTS file_path text,
ADD COLUMN IF NOT EXISTS content_type text,
ADD COLUMN IF NOT EXISTS file_name text,
ADD COLUMN IF NOT EXISTS bucket_name text;

-- Create sync_errors table if it doesn't exist
CREATE TABLE IF NOT EXISTS sync_errors (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  error_message text NOT NULL,
  object_name text,
  bucket_id text,
  created_at timestamptz DEFAULT now()
);

-- Create sync_log table if it doesn't exist
CREATE TABLE IF NOT EXISTS sync_log (
  id int PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  last_sync timestamptz NOT NULL
);

-- Improve sync function with better metadata handling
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
      o.name as file_path,
      COALESCE(o.metadata->>'mimetype', o.metadata->>'content-type') as content_type,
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
      WHERE file_name = o.name 
      AND bucket_name = o.bucket_id
    )
  LOOP
    BEGIN
      -- Validate content type
      IF storage_object.content_type NOT IN (
        'image/jpeg', 'image/png', 'image/gif', 'image/webp',
        'video/mp4', 'video/webm'
      ) THEN
        INSERT INTO sync_errors (error_message, object_name, bucket_id)
        VALUES (
          'Invalid content type: ' || storage_object.content_type,
          storage_object.name,
          storage_object.bucket_id
        );
        CONTINUE;
      END IF;

      -- Determine media type and metadata
      CASE storage_object.bucket_id
        WHEN 'images' THEN
          media_type := 'image';
          thumbnail_url := storage_object.metadata->>'publicUrl';
          duration := NULL;
          location := storage_object.metadata->>'location';
          
        WHEN 'videos' THEN
          media_type := 'video';
          thumbnail_url := storage_object.metadata->>'publicUrl';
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
          updated_at,
          file_path,
          content_type,
          file_name,
          bucket_name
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
          now(),
          storage_object.file_path,
          storage_object.content_type,
          storage_object.name,
          storage_object.bucket_id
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

-- Run sync to import existing media
SELECT sync_storage_with_media_items();