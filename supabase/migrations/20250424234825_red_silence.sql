/*
  # Fix Database Relationships and Policies

  1. Changes
    - Add foreign key relationship between media_items and users
    - Update RLS policies for better access control
    - Add indexes for performance
*/

-- Add foreign key relationship between media_items and users
ALTER TABLE media_items
DROP CONSTRAINT IF EXISTS media_items_user_id_fkey,
ADD CONSTRAINT media_items_user_id_fkey 
  FOREIGN KEY (user_id) 
  REFERENCES auth.users(id) 
  ON DELETE CASCADE;

-- Add index for user_id on media_items
CREATE INDEX IF NOT EXISTS idx_media_items_user_id 
ON media_items(user_id);

-- Update media items policies
DROP POLICY IF EXISTS "Users can read media in their groups" ON media_items;
DROP POLICY IF EXISTS "Users can insert media in their groups" ON media_items;
DROP POLICY IF EXISTS "Users can update own media" ON media_items;
DROP POLICY IF EXISTS "Users can delete own media" ON media_items;

CREATE POLICY "Media Access"
  ON media_items
  FOR SELECT
  TO authenticated
  USING (
    group_id IN (
      SELECT id FROM groups WHERE NOT is_private
      UNION
      SELECT group_id FROM group_members WHERE user_id = auth.uid()
    )
  );

CREATE POLICY "Media Management"
  ON media_items
  FOR ALL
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