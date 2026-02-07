-- Drop existing video policies
DROP POLICY IF EXISTS "videos_select" ON videos;
DROP POLICY IF EXISTS "videos_insert" ON videos;
DROP POLICY IF EXISTS "videos_update" ON videos;
DROP POLICY IF EXISTS "videos_delete" ON videos;

-- Create simplified video policies
CREATE POLICY "videos_select" ON videos
  FOR SELECT TO authenticated
  USING (user_id = auth.uid());

CREATE POLICY "videos_insert" ON videos
  FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid());

CREATE POLICY "videos_update" ON videos
  FOR UPDATE TO authenticated
  USING (user_id = auth.uid());

CREATE POLICY "videos_delete" ON videos
  FOR DELETE TO authenticated
  USING (user_id = auth.uid());

-- Make group_id nullable
ALTER TABLE videos
ALTER COLUMN group_id DROP NOT NULL;