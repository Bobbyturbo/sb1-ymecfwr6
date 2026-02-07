/*
  # Fix Media Upload Issues

  1. Changes
    - Add foreign key relationship between media_items and users
    - Update RLS policies for media uploads
    - Add proper indexes for performance
*/

-- Drop existing policies
DROP POLICY IF EXISTS "media_select" ON media_items;
DROP POLICY IF EXISTS "media_insert" ON media_items;
DROP POLICY IF EXISTS "media_update" ON media_items;
DROP POLICY IF EXISTS "media_delete" ON media_items;

-- Add foreign key relationship if it doesn't exist
DO $$ 
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.table_constraints
    WHERE constraint_name = 'media_items_user_id_fkey'
  ) THEN
    ALTER TABLE media_items
    ADD CONSTRAINT media_items_user_id_fkey
    FOREIGN KEY (user_id) REFERENCES auth.users(id)
    ON DELETE CASCADE;
  END IF;
END $$;

-- Create new media_items policies
CREATE POLICY "media_select" ON media_items
  FOR SELECT TO authenticated
  USING (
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
    EXISTS (
      SELECT 1 FROM group_members
      WHERE group_id = media_items.group_id
      AND user_id = auth.uid()
    )
  );

CREATE POLICY "media_update" ON media_items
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

CREATE POLICY "media_delete" ON media_items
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

-- Add indexes for better performance
CREATE INDEX IF NOT EXISTS idx_media_items_user_id ON media_items(user_id);
CREATE INDEX IF NOT EXISTS idx_media_items_group_id ON media_items(group_id);
CREATE INDEX IF NOT EXISTS idx_media_items_type ON media_items(type);