-- Modify tracks table to allow null group_id
ALTER TABLE tracks
ALTER COLUMN group_id DROP NOT NULL;

-- Drop existing policies
DROP POLICY IF EXISTS "tracks_select" ON tracks;
DROP POLICY IF EXISTS "tracks_insert" ON tracks;
DROP POLICY IF EXISTS "tracks_update" ON tracks;
DROP POLICY IF EXISTS "tracks_delete" ON tracks;

-- Create tracks policies
CREATE POLICY "tracks_select" ON tracks
  FOR SELECT TO authenticated
  USING (
    user_id = auth.uid() OR
    (group_id IS NOT NULL AND EXISTS (
      SELECT 1 FROM group_members
      WHERE group_id = tracks.group_id
      AND user_id = auth.uid()
    ))
  );

CREATE POLICY "tracks_insert" ON tracks
  FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid());

CREATE POLICY "tracks_update" ON tracks
  FOR UPDATE TO authenticated
  USING (user_id = auth.uid());

CREATE POLICY "tracks_delete" ON tracks
  FOR DELETE TO authenticated
  USING (user_id = auth.uid());