/*
  # Sync storage with media items table

  1. Changes
    - Add function to sync storage objects with media_items table
    - Update media items policies for better access control
    - Add indexes for performance
*/

-- Create function to sync storage objects with media_items
CREATE OR REPLACE FUNCTION sync_storage_with_media_items()
RETURNS void AS $$
DECLARE
  storage_object RECORD;
  media_type text;
  group_id uuid;
BEGIN
  -- Get the first available group for each user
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
    WHERE o.bucket_id IN ('images', 'videos')
  LOOP
    -- Determine media type
    media_type := CASE 
      WHEN storage_object.bucket_id = 'images' THEN 'image'
      WHEN storage_object.bucket_id = 'videos' THEN 'video'
    END;

    -- Only insert if we have a group for the user
    IF storage_object.user_group_id IS NOT NULL THEN
      -- Insert into media_items if not exists
      INSERT INTO media_items (
        title,
        type,
        url,
        user_id,
        group_id,
        created_at
      )
      SELECT
        storage_object.name as title,
        media_type as type,
        storage_object.metadata->>'publicUrl' as url,
        storage_object.owner::uuid as user_id,
        storage_object.user_group_id as group_id,
        storage_object.created_at
      WHERE NOT EXISTS (
        SELECT 1 FROM media_items 
        WHERE url = storage_object.metadata->>'publicUrl'
      );
    END IF;
  END LOOP;
END;
$$ LANGUAGE plpgsql;

-- Drop existing problematic policies
DROP POLICY IF EXISTS "Group Members Access" ON group_members;
DROP POLICY IF EXISTS "Group Members Management" ON group_members;
DROP POLICY IF EXISTS "Media Items Access" ON media_items;
DROP POLICY IF EXISTS "Media Items Insert" ON media_items;
DROP POLICY IF EXISTS "Media Items Update" ON media_items;
DROP POLICY IF EXISTS "Media Items Delete" ON media_items;

-- Create simplified group members policies
CREATE POLICY "Group Members Access"
  ON group_members
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM groups
      WHERE id = group_members.group_id
      AND (
        NOT is_private OR
        EXISTS (
          SELECT 1 FROM group_members gm
          WHERE gm.group_id = groups.id
          AND gm.user_id = auth.uid()
        )
      )
    )
  );

CREATE POLICY "Group Members Management"
  ON group_members
  FOR ALL
  TO authenticated
  USING (
    user_id = auth.uid() OR
    EXISTS (
      SELECT 1 FROM group_members gm
      WHERE gm.group_id = group_members.group_id
      AND gm.user_id = auth.uid()
      AND gm.is_admin = true
    )
  );

-- Update media items policies
CREATE POLICY "Media Items Access"
  ON media_items
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM groups
      WHERE id = media_items.group_id
      AND (
        NOT is_private OR
        EXISTS (
          SELECT 1 FROM group_members
          WHERE group_id = groups.id
          AND user_id = auth.uid()
        )
      )
    )
  );

CREATE POLICY "Media Items Insert"
  ON media_items
  FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM group_members
      WHERE group_id = media_items.group_id
      AND user_id = auth.uid()
    )
  );

CREATE POLICY "Media Items Update"
  ON media_items
  FOR UPDATE
  TO authenticated
  USING (
    user_id = auth.uid() OR
    EXISTS (
      SELECT 1 FROM group_members
      WHERE group_id = media_items.group_id
      AND user_id = auth.uid()
      AND is_admin = true
    )
  );

CREATE POLICY "Media Items Delete"
  ON media_items
  FOR DELETE
  TO authenticated
  USING (
    user_id = auth.uid() OR
    EXISTS (
      SELECT 1 FROM group_members
      WHERE group_id = media_items.group_id
      AND user_id = auth.uid()
      AND is_admin = true
    )
  );

-- Create indexes for better performance
CREATE INDEX IF NOT EXISTS idx_media_items_user_id ON media_items(user_id);
CREATE INDEX IF NOT EXISTS idx_media_items_group_id ON media_items(group_id);
CREATE INDEX IF NOT EXISTS idx_media_items_type ON media_items(type);

-- Run the sync function
SELECT sync_storage_with_media_items();