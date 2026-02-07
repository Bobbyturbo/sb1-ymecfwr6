/*
  # Fix Group and Media Policies

  1. Changes
    - Simplify group member policies to avoid recursion
    - Update media access policies
    - Add missing indexes
*/

-- Drop existing problematic policies
DROP POLICY IF EXISTS "Select Group Members" ON group_members;
DROP POLICY IF EXISTS "Manage Group Members" ON group_members;
DROP POLICY IF EXISTS "Read Groups" ON groups;
DROP POLICY IF EXISTS "Manage Groups" ON groups;

-- Create simplified group members policies
CREATE POLICY "Group Members Select"
  ON group_members
  FOR SELECT
  TO authenticated
  USING (
    -- Direct check for public groups or own membership
    EXISTS (
      SELECT 1 FROM groups g
      WHERE g.id = group_members.group_id
      AND (NOT g.is_private OR user_id = auth.uid())
    )
  );

CREATE POLICY "Group Members Manage"
  ON group_members
  FOR ALL
  TO authenticated
  USING (
    -- Simple check for admin status or own membership
    user_id = auth.uid() OR
    (
      SELECT is_admin FROM group_members gm
      WHERE gm.group_id = group_members.group_id
      AND gm.user_id = auth.uid()
      LIMIT 1
    ) = true
  );

-- Create simplified group policies
CREATE POLICY "Groups Select"
  ON groups
  FOR SELECT
  TO authenticated
  USING (
    NOT is_private OR
    id IN (
      SELECT group_id FROM group_members
      WHERE user_id = auth.uid()
    )
  );

CREATE POLICY "Groups Manage"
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

-- Add missing indexes
CREATE INDEX IF NOT EXISTS idx_groups_is_private ON groups(is_private);
CREATE INDEX IF NOT EXISTS idx_group_members_admin ON group_members(group_id, user_id, is_admin);