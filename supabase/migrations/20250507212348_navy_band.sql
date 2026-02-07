-- Drop existing policies
DROP POLICY IF EXISTS "media_select" ON media_items;
DROP POLICY IF EXISTS "media_insert" ON media_items;
DROP POLICY IF EXISTS "media_update" ON media_items;
DROP POLICY IF EXISTS "media_delete" ON media_items;

-- Create media_items policies
CREATE POLICY "media_select" ON media_items
  FOR SELECT TO authenticated
  USING (true);

CREATE POLICY "Users can insert their own media"
  ON media_items
  FOR INSERT 
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "media_update" ON media_items
  FOR UPDATE TO authenticated
  USING (user_id = auth.uid());

CREATE POLICY "media_delete" ON media_items
  FOR DELETE TO authenticated
  USING (user_id = auth.uid());

-- Ensure RLS is enabled
ALTER TABLE media_items ENABLE ROW LEVEL SECURITY;