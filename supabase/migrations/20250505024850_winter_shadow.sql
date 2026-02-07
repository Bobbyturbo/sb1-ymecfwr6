/*
  # Fix Media Items and Users Relationship

  1. Changes
    - Fix foreign key relationship between media_items and users
    - Add proper indexes for performance
    - Update RLS policies for media items
*/

-- Drop existing foreign key if it exists
ALTER TABLE media_items
DROP CONSTRAINT IF EXISTS media_items_user_id_fkey;

-- Add foreign key relationship to auth.users
ALTER TABLE media_items
ADD CONSTRAINT media_items_user_id_fkey
FOREIGN KEY (user_id)
REFERENCES auth.users(id)
ON DELETE CASCADE;

-- Enable RLS
ALTER TABLE media_items ENABLE ROW LEVEL SECURITY;

-- Drop existing policies
DROP POLICY IF EXISTS "media_select" ON media_items;
DROP POLICY IF EXISTS "media_insert" ON media_items;
DROP POLICY IF EXISTS "media_update" ON media_items;
DROP POLICY IF EXISTS "media_delete" ON media_items;

-- Create simplified policies
CREATE POLICY "media_select" ON media_items
  FOR SELECT TO authenticated
  USING (
    user_id = auth.uid() OR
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
  USING (user_id = auth.uid());

CREATE POLICY "media_delete" ON media_items
  FOR DELETE TO authenticated
  USING (user_id = auth.uid());

-- Add helpful indexes
CREATE INDEX IF NOT EXISTS idx_media_items_user_id ON media_items(user_id);
CREATE INDEX IF NOT EXISTS idx_media_items_group_id ON media_items(group_id);
CREATE INDEX IF NOT EXISTS idx_media_items_type ON media_items(type);

-- Grant necessary permissions
GRANT ALL ON media_items TO authenticated;