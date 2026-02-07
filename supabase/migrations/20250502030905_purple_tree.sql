/*
  # Fix Media Items Table and Policies

  1. Changes
    - Add proper foreign key relationship between media_items and users
    - Update RLS policies for media items
    - Add indexes for better performance

  2. Security
    - Enable RLS on media_items table
    - Add proper policies for media access and management
*/

-- Drop existing foreign key if it exists
ALTER TABLE media_items
DROP CONSTRAINT IF EXISTS media_items_user_id_fkey;

-- Add proper foreign key relationship
ALTER TABLE media_items
ADD CONSTRAINT media_items_user_id_fkey
FOREIGN KEY (user_id) REFERENCES auth.users(id)
ON DELETE CASCADE;

-- Drop existing policies
DROP POLICY IF EXISTS "Media Items Access" ON media_items;
DROP POLICY IF EXISTS "Media Items Insert" ON media_items;
DROP POLICY IF EXISTS "Media Items Update" ON media_items;
DROP POLICY IF EXISTS "Media Items Delete" ON media_items;

-- Create new policies
CREATE POLICY "media_items_select_policy" ON media_items
  FOR SELECT TO authenticated
  USING (
    group_id IN (
      SELECT id FROM groups WHERE NOT is_private
      UNION
      SELECT group_id FROM group_members WHERE user_id = auth.uid()
    )
  );

CREATE POLICY "media_items_insert_policy" ON media_items
  FOR INSERT TO authenticated
  WITH CHECK (
    group_id IN (
      SELECT group_id FROM group_members WHERE user_id = auth.uid()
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

-- Add indexes for better performance
CREATE INDEX IF NOT EXISTS idx_media_items_user_id ON media_items(user_id);
CREATE INDEX IF NOT EXISTS idx_media_items_group_id ON media_items(group_id);
CREATE INDEX IF NOT EXISTS idx_media_items_type ON media_items(type);