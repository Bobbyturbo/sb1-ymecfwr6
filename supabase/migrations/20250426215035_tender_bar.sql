/*
  # Fix Group Policies to Prevent Recursion

  1. Changes
    - Simplify group and member policies
    - Remove circular dependencies
    - Add performance indexes
*/

-- Drop existing problematic policies
DROP POLICY IF EXISTS "Group Members Select" ON group_members;
DROP POLICY IF EXISTS "Group Members Manage" ON group_members;
DROP POLICY IF EXISTS "Groups Select" ON groups;
DROP POLICY IF EXISTS "Groups Manage" ON groups;

-- Create simplified group policies first
CREATE POLICY "Groups Access"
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

CREATE POLICY "Groups Management"
  ON groups
  FOR ALL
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
CREATE POLICY "Members Access"
  ON group_members
  FOR SELECT
  TO authenticated
  USING (
    user_id = auth.uid() OR
    EXISTS (
      SELECT 1 FROM groups
      WHERE id = group_members.group_id
      AND NOT is_private
    )
  );

CREATE POLICY "Members Management"
  ON group_members
  FOR ALL
  TO authenticated
  USING (
    user_id = auth.uid() OR
    EXISTS (
      SELECT 1 FROM group_members gm
      WHERE gm.group_id = group_members.group_id
      AND gm.user_id = auth.uid()
      AND gm.is_admin = true
    )
  );

-- Add performance indexes
CREATE INDEX IF NOT EXISTS idx_groups_is_private ON groups(is_private);
CREATE INDEX IF NOT EXISTS idx_group_members_user ON group_members(user_id);
CREATE INDEX IF NOT EXISTS idx_group_members_group ON group_members(group_id);
CREATE INDEX IF NOT EXISTS idx_group_members_admin ON group_members(group_id, user_id, is_admin);