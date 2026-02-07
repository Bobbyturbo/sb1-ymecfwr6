-- Drop existing group policies
DROP POLICY IF EXISTS "group_select" ON groups;
DROP POLICY IF EXISTS "group_insert" ON groups;
DROP POLICY IF EXISTS "group_update" ON groups;
DROP POLICY IF EXISTS "group_delete" ON groups;
DROP POLICY IF EXISTS "member_select" ON group_members;
DROP POLICY IF EXISTS "member_insert" ON group_members;
DROP POLICY IF EXISTS "member_delete" ON group_members;

-- Create simplified group policies
CREATE POLICY "group_select" ON groups
  FOR SELECT TO authenticated
  USING (
    NOT is_private OR
    id IN (
      SELECT group_id 
      FROM group_members 
      WHERE user_id = auth.uid()
    )
  );

CREATE POLICY "group_insert" ON groups
  FOR INSERT TO authenticated
  WITH CHECK (creator_id = auth.uid());

CREATE POLICY "group_update" ON groups
  FOR UPDATE TO authenticated
  USING (
    id IN (
      SELECT group_id 
      FROM group_members 
      WHERE user_id = auth.uid() 
      AND is_admin = true
    )
  );

CREATE POLICY "group_delete" ON groups
  FOR DELETE TO authenticated
  USING (creator_id = auth.uid());

-- Create simplified group members policies
CREATE POLICY "member_select" ON group_members
  FOR SELECT TO authenticated
  USING (
    user_id = auth.uid() OR
    group_id IN (
      SELECT id 
      FROM groups 
      WHERE NOT is_private
    )
  );

CREATE POLICY "member_insert" ON group_members
  FOR INSERT TO authenticated
  WITH CHECK (
    group_id IN (
      SELECT group_id 
      FROM group_members 
      WHERE user_id = auth.uid() 
      AND is_admin = true
    )
  );

CREATE POLICY "member_delete" ON group_members
  FOR DELETE TO authenticated
  USING (
    user_id = auth.uid() OR
    group_id IN (
      SELECT group_id 
      FROM group_members 
      WHERE user_id = auth.uid() 
      AND is_admin = true
    )
  );

-- Add indexes for better performance
CREATE INDEX IF NOT EXISTS idx_groups_creator ON groups(creator_id);
CREATE INDEX IF NOT EXISTS idx_groups_private ON groups(is_private);
CREATE INDEX IF NOT EXISTS idx_members_user ON group_members(user_id);
CREATE INDEX IF NOT EXISTS idx_members_group ON group_members(group_id);
CREATE INDEX IF NOT EXISTS idx_members_admin ON group_members(group_id, user_id, is_admin);

-- Enable RLS
ALTER TABLE groups ENABLE ROW LEVEL SECURITY;
ALTER TABLE group_members ENABLE ROW LEVEL SECURITY;