-- Drop existing problematic policies
DROP POLICY IF EXISTS "groups_select_policy" ON groups;
DROP POLICY IF EXISTS "groups_insert_policy" ON groups;
DROP POLICY IF EXISTS "groups_update_policy" ON groups;
DROP POLICY IF EXISTS "groups_delete_policy" ON groups;
DROP POLICY IF EXISTS "members_select_policy" ON group_members;
DROP POLICY IF EXISTS "members_insert_policy" ON group_members;
DROP POLICY IF EXISTS "members_delete_policy" ON group_members;

-- Create simplified group policies
CREATE POLICY "group_access_policy" ON groups
  FOR ALL TO authenticated
  USING (
    creator_id = auth.uid() OR
    NOT is_private OR
    id IN (
      SELECT group_id FROM group_members WHERE user_id = auth.uid()
    )
  );

-- Create simplified group members policy
CREATE POLICY "member_access_policy" ON group_members
  FOR SELECT TO authenticated
  USING (
    user_id = auth.uid() OR
    group_id IN (
      SELECT id FROM groups WHERE NOT is_private
    )
  );

CREATE POLICY "member_modify_policy" ON group_members
  FOR ALL TO authenticated
  USING (
    user_id = auth.uid() OR
    group_id IN (
      SELECT id FROM groups WHERE creator_id = auth.uid()
    )
  );

-- Create storage policies based on group membership
CREATE POLICY "storage_access_policy" ON storage.objects
  FOR SELECT TO authenticated
  USING (
    bucket_id IN ('images', 'videos') AND
    SPLIT_PART(name, '/', 1) IN (
      SELECT id::text FROM groups WHERE creator_id = auth.uid()
      UNION
      SELECT group_id::text FROM group_members WHERE user_id = auth.uid()
    )
  );

CREATE POLICY "storage_modify_policy" ON storage.objects
  FOR ALL TO authenticated
  USING (
    bucket_id IN ('images', 'videos') AND
    owner = auth.uid()
  );

-- Add helpful indexes
CREATE INDEX IF NOT EXISTS idx_groups_creator ON groups(creator_id);
CREATE INDEX IF NOT EXISTS idx_groups_private ON groups(is_private);
CREATE INDEX IF NOT EXISTS idx_members_user ON group_members(user_id);
CREATE INDEX IF NOT EXISTS idx_members_group ON group_members(group_id);

-- Enable RLS
ALTER TABLE groups ENABLE ROW LEVEL SECURITY;
ALTER TABLE group_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE storage.objects ENABLE ROW LEVEL SECURITY;

-- Grant necessary permissions
GRANT ALL ON groups TO authenticated;
GRANT ALL ON group_members TO authenticated;
GRANT ALL ON storage.objects TO authenticated;