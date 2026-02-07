-- Drop existing group policies
DROP POLICY IF EXISTS "group_access_policy" ON groups;
DROP POLICY IF EXISTS "groups_select" ON groups;
DROP POLICY IF EXISTS "groups_insert" ON groups;
DROP POLICY IF EXISTS "groups_update" ON groups;
DROP POLICY IF EXISTS "groups_delete" ON groups;

-- Create simplified group policies
CREATE POLICY "groups_select" ON groups
  FOR SELECT TO authenticated
  USING (true);

CREATE POLICY "groups_insert" ON groups
  FOR INSERT TO authenticated
  WITH CHECK (true);

CREATE POLICY "groups_update" ON groups
  FOR UPDATE TO authenticated
  USING (creator_id = auth.uid());

CREATE POLICY "groups_delete" ON groups
  FOR DELETE TO authenticated
  USING (creator_id = auth.uid());

-- Enable RLS
ALTER TABLE groups ENABLE ROW LEVEL SECURITY;

-- Grant necessary permissions
GRANT ALL ON groups TO authenticated;