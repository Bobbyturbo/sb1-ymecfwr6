-- Ensure RLS is enabled on media_items (should already be enabled)
ALTER TABLE media_items ENABLE ROW LEVEL SECURITY;

-- Drop existing policies if they exist and recreate them to ensure they're correct
DROP POLICY IF EXISTS "media_items_insert_policy" ON media_items;
DROP POLICY IF EXISTS "media_items_select_policy" ON media_items;
DROP POLICY IF EXISTS "media_items_update_policy" ON media_items;
DROP POLICY IF EXISTS "media_items_delete_policy" ON media_items;

-- Create comprehensive policies for media_items
CREATE POLICY "media_items_insert_policy" ON media_items
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "media_items_select_policy" ON media_items
  FOR SELECT
  TO authenticated
  USING (
    auth.uid() = user_id OR 
    (group_id IS NOT NULL AND EXISTS (
      SELECT 1 FROM group_members 
      WHERE group_members.group_id = media_items.group_id 
      AND group_members.user_id = auth.uid()
    ))
  );

CREATE POLICY "media_items_update_policy" ON media_items
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "media_items_delete_policy" ON media_items
  FOR DELETE
  TO authenticated
  USING (
    auth.uid() = user_id OR 
    (group_id IS NOT NULL AND EXISTS (
      SELECT 1 FROM group_members 
      WHERE group_members.group_id = media_items.group_id 
      AND group_members.user_id = auth.uid() 
      AND group_members.is_admin = true
    ))
  );

-- Also ensure the videos table has proper policies (in case it's used)
ALTER TABLE videos ENABLE ROW LEVEL SECURITY;

-- Drop and recreate videos table policies to ensure they're correct
DROP POLICY IF EXISTS "videos_insert" ON videos;
DROP POLICY IF EXISTS "videos_select" ON videos;
DROP POLICY IF EXISTS "videos_update" ON videos;
DROP POLICY IF EXISTS "videos_delete" ON videos;

CREATE POLICY "videos_insert" ON videos
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "videos_select" ON videos
  FOR SELECT
  TO authenticated
  USING (
    auth.uid() = user_id OR 
    (group_id IS NOT NULL AND EXISTS (
      SELECT 1 FROM group_members 
      WHERE group_members.group_id = videos.group_id 
      AND group_members.user_id = auth.uid()
    )) OR
    is_public = true
  );

CREATE POLICY "videos_update" ON videos
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "videos_delete" ON videos
  FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);