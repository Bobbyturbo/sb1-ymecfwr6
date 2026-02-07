-- Drop existing problematic policies
DROP POLICY IF EXISTS "Public Groups" ON groups;
DROP POLICY IF EXISTS "Private Groups" ON groups;
DROP POLICY IF EXISTS "Admin Groups" ON groups;
DROP POLICY IF EXISTS "Public Members" ON group_members;
DROP POLICY IF EXISTS "Own Membership" ON group_members;
DROP POLICY IF EXISTS "Admin Members" ON group_members;

-- Create simplified group policies
CREATE POLICY "group_select_policy"
  ON groups
  FOR SELECT
  TO authenticated
  USING (
    NOT is_private OR
    auth.uid() IN (
      SELECT user_id 
      FROM group_members 
      WHERE group_id = id
    )
  );

CREATE POLICY "group_insert_policy"
  ON groups
  FOR INSERT
  TO authenticated
  WITH CHECK (true);

CREATE POLICY "group_update_policy"
  ON groups
  FOR UPDATE
  TO authenticated
  USING (
    auth.uid() IN (
      SELECT user_id 
      FROM group_members 
      WHERE group_id = id 
      AND is_admin = true
    )
  );

CREATE POLICY "group_delete_policy"
  ON groups
  FOR DELETE
  TO authenticated
  USING (
    auth.uid() IN (
      SELECT user_id 
      FROM group_members 
      WHERE group_id = id 
      AND is_admin = true
    )
  );

-- Create simplified group members policies
CREATE POLICY "group_members_select_policy"
  ON group_members
  FOR SELECT
  TO authenticated
  USING (
    -- Allow if user is a member of the group
    auth.uid() = user_id OR
    -- Allow if group is public
    group_id IN (
      SELECT id FROM groups 
      WHERE NOT is_private
    )
  );

CREATE POLICY "group_members_insert_policy"
  ON group_members
  FOR INSERT
  TO authenticated
  WITH CHECK (
    -- Allow if user is an admin of the group
    EXISTS (
      SELECT 1 FROM group_members
      WHERE group_id = group_members.group_id
      AND user_id = auth.uid()
      AND is_admin = true
    )
  );

CREATE POLICY "group_members_delete_policy"
  ON group_members
  FOR DELETE
  TO authenticated
  USING (
    -- Allow users to remove themselves
    auth.uid() = user_id OR
    -- Allow admins to remove others
    EXISTS (
      SELECT 1 FROM group_members
      WHERE group_id = group_members.group_id
      AND user_id = auth.uid()
      AND is_admin = true
    )
  );

-- Add performance indexes
CREATE INDEX IF NOT EXISTS idx_groups_privacy ON groups(is_private);
CREATE INDEX IF NOT EXISTS idx_group_members_user ON group_members(user_id);
CREATE INDEX IF NOT EXISTS idx_group_members_group ON group_members(group_id);
CREATE INDEX IF NOT EXISTS idx_group_members_admin ON group_members(group_id, user_id, is_admin);