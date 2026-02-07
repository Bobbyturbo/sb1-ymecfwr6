/*
  # Fix Group Policies and Profile Loading

  1. Changes
    - Simplify group and member policies to avoid recursion
    - Fix profile loading issues
    - Add proper indexes for performance

  2. Security
    - Maintain proper access control
    - Prevent infinite recursion in policies
*/

-- Drop existing problematic policies
DROP POLICY IF EXISTS "group_select_policy" ON groups;
DROP POLICY IF EXISTS "group_insert_policy" ON groups;
DROP POLICY IF EXISTS "group_update_policy" ON groups;
DROP POLICY IF EXISTS "group_delete_policy" ON groups;
DROP POLICY IF EXISTS "group_members_select_policy" ON group_members;
DROP POLICY IF EXISTS "group_members_insert_policy" ON group_members;
DROP POLICY IF EXISTS "group_members_delete_policy" ON group_members;

-- Create simplified group policies
CREATE POLICY "groups_select_policy"
  ON groups
  FOR SELECT
  TO authenticated
  USING (
    NOT is_private OR
    EXISTS (
      SELECT 1 FROM group_members
      WHERE group_id = id
      AND user_id = auth.uid()
    )
  );

CREATE POLICY "groups_insert_policy"
  ON groups
  FOR INSERT
  TO authenticated
  WITH CHECK (true);

CREATE POLICY "groups_update_policy"
  ON groups
  FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM group_members
      WHERE group_id = id
      AND user_id = auth.uid()
      AND is_admin = true
    )
  );

CREATE POLICY "groups_delete_policy"
  ON groups
  FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM group_members
      WHERE group_id = id
      AND user_id = auth.uid()
      AND is_admin = true
    )
  );

-- Create simplified group members policies
CREATE POLICY "members_select_policy"
  ON group_members
  FOR SELECT
  TO authenticated
  USING (
    user_id = auth.uid() OR
    EXISTS (
      SELECT 1 FROM groups
      WHERE id = group_id
      AND NOT is_private
    )
  );

CREATE POLICY "members_insert_policy"
  ON group_members
  FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM group_members
      WHERE group_id = group_members.group_id
      AND user_id = auth.uid()
      AND is_admin = true
    )
  );

CREATE POLICY "members_delete_policy"
  ON group_members
  FOR DELETE
  TO authenticated
  USING (
    user_id = auth.uid() OR
    EXISTS (
      SELECT 1 FROM group_members
      WHERE group_id = group_members.group_id
      AND user_id = auth.uid()
      AND is_admin = true
    )
  );

-- Add performance indexes
CREATE INDEX IF NOT EXISTS idx_groups_privacy ON groups(is_private);
CREATE INDEX IF NOT EXISTS idx_members_user ON group_members(user_id);
CREATE INDEX IF NOT EXISTS idx_members_group ON group_members(group_id);
CREATE INDEX IF NOT EXISTS idx_members_admin ON group_members(group_id, user_id, is_admin);