-- Drop existing problematic policies
DROP POLICY IF EXISTS "Users can view groups they belong to" ON groups;
DROP POLICY IF EXISTS "Any user can create groups" ON groups;
DROP POLICY IF EXISTS "Only admins can update groups" ON groups;
DROP POLICY IF EXISTS "Users can see members in their groups" ON group_members;
DROP POLICY IF EXISTS "Admins can add members" ON group_members;
DROP POLICY IF EXISTS "Members can leave or admins can remove members" ON group_members;

-- GROUPS TABLE POLICIES
CREATE POLICY "groups_select_policy" ON groups
  FOR SELECT TO authenticated
  USING (
    creator_id = auth.uid() OR
    NOT is_private OR
    id IN (
      SELECT group_id FROM group_members
      WHERE user_id = auth.uid()
    )
  );

CREATE POLICY "groups_insert_policy" ON groups
  FOR INSERT TO authenticated
  WITH CHECK (creator_id = auth.uid());

CREATE POLICY "groups_update_policy" ON groups
  FOR UPDATE TO authenticated
  USING (creator_id = auth.uid());

CREATE POLICY "groups_delete_policy" ON groups
  FOR DELETE TO authenticated
  USING (creator_id = auth.uid());

-- GROUP MEMBERS TABLE POLICIES
CREATE POLICY "members_select_policy" ON group_members
  FOR SELECT TO authenticated
  USING (
    -- User can see their own memberships
    user_id = auth.uid() OR
    -- User can see members of groups they belong to
    group_id IN (
      SELECT group_id FROM group_members
      WHERE user_id = auth.uid()
    )
  );

CREATE POLICY "members_insert_policy" ON group_members
  FOR INSERT TO authenticated
  WITH CHECK (
    -- User can only add themselves
    user_id = auth.uid() OR
    -- Group creator can add members
    group_id IN (
      SELECT id FROM groups
      WHERE creator_id = auth.uid()
    )
  );

CREATE POLICY "members_delete_policy" ON group_members
  FOR DELETE TO authenticated
  USING (
    -- User can remove themselves
    user_id = auth.uid() OR
    -- Group creator can remove members
    group_id IN (
      SELECT id FROM groups
      WHERE creator_id = auth.uid()
    )
  );

-- Add helpful indexes
CREATE INDEX IF NOT EXISTS idx_groups_creator ON groups(creator_id);
CREATE INDEX IF NOT EXISTS idx_groups_private ON groups(is_private);
CREATE INDEX IF NOT EXISTS idx_members_user ON group_members(user_id);
CREATE INDEX IF NOT EXISTS idx_members_group ON group_members(group_id);

-- Enable RLS
ALTER TABLE groups ENABLE ROW LEVEL SECURITY;
ALTER TABLE group_members ENABLE ROW LEVEL SECURITY;

-- Grant necessary permissions
GRANT ALL ON groups TO authenticated;
GRANT ALL ON group_members TO authenticated;