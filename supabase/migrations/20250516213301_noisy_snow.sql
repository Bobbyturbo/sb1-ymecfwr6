-- Modify media_items table to allow null group_id
ALTER TABLE media_items
ALTER COLUMN group_id DROP NOT NULL;

-- Drop existing policies
DROP POLICY IF EXISTS "media_select" ON media_items;
DROP POLICY IF EXISTS "media_insert" ON media_items;
DROP POLICY IF EXISTS "media_update" ON media_items;
DROP POLICY IF EXISTS "media_delete" ON media_items;

-- Create media_items policies
CREATE POLICY "media_select" ON media_items
  FOR SELECT TO authenticated
  USING (
    user_id = auth.uid() OR
    (group_id IS NOT NULL AND EXISTS (
      SELECT 1 FROM group_members
      WHERE group_id = media_items.group_id
      AND user_id = auth.uid()
    ))
  );

CREATE POLICY "media_insert" ON media_items
  FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid());

CREATE POLICY "media_update" ON media_items
  FOR UPDATE TO authenticated
  USING (user_id = auth.uid());

CREATE POLICY "media_delete" ON media_items
  FOR DELETE TO authenticated
  USING (user_id = auth.uid());

-- Enable RLS
ALTER TABLE media_items ENABLE ROW LEVEL SECURITY;