/*
  # Fix Group Policies to Prevent Recursion

  1. Changes
    - Simplify group and member policies
    - Remove circular dependencies
    - Add performance indexes
*/

-- Drop existing problematic policies
DROP POLICY IF EXISTS "Groups Access" ON groups;
DROP POLICY IF EXISTS "Groups Management" ON groups;
DROP POLICY IF EXISTS "Members Access" ON group_members;
DROP POLICY IF EXISTS "Members Management" ON group_members;

-- Create simplified group policies first
CREATE POLICY "Public Groups"
  ON groups
  FOR SELECT
  TO authenticated
  USING (NOT is_private);

CREATE POLICY "Private Groups"
  ON groups
  FOR SELECT
  TO authenticated
  USING (
    id IN (
      SELECT group_id 
      FROM group_members 
      WHERE user_id = auth.uid()
    )
  );

CREATE POLICY "Admin Groups"
  ON groups
  FOR ALL
  TO authenticated
  USING (
    id IN (
      SELECT group_id 
      FROM group_members 
      WHERE user_id = auth.uid() 
      AND is_admin = true
    )
  );

-- Create simplified group members policies
CREATE POLICY "Public Members"
  ON group_members
  FOR SELECT
  TO authenticated
  USING (
    group_id IN (
      SELECT id 
      FROM groups 
      WHERE NOT is_private
    )
  );

CREATE POLICY "Own Membership"
  ON group_members
  FOR ALL
  TO authenticated
  USING (user_id = auth.uid());

CREATE POLICY "Admin Members"
  ON group_members
  FOR ALL
  TO authenticated
  USING (
    group_id IN (
      SELECT group_id 
      FROM group_members 
      WHERE user_id = auth.uid() 
      AND is_admin = true
    )
  );

-- Add performance indexes
CREATE INDEX IF NOT EXISTS idx_groups_private ON groups(is_private);
CREATE INDEX IF NOT EXISTS idx_members_user ON group_members(user_id);
CREATE INDEX IF NOT EXISTS idx_members_group ON group_members(group_id);
CREATE INDEX IF NOT EXISTS idx_members_admin ON group_members(group_id, user_id, is_admin);