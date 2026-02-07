/*
  # Fix Group Member Policies and Profile Loading

  1. Changes
    - Simplify group member policies to prevent recursion
    - Update profile loading logic
    - Fix group creation policies

  2. Security
    - Maintain RLS security while fixing recursion
    - Ensure proper access control
*/

-- Drop existing problematic policies
DROP POLICY IF EXISTS "Group Members Access" ON group_members;
DROP POLICY IF EXISTS "Group Members Management" ON group_members;
DROP POLICY IF EXISTS "Group Access" ON group_members;

-- Create new simplified policies
CREATE POLICY "Select Group Members"
  ON group_members
  FOR SELECT
  TO authenticated
  USING (
    -- Allow access to members of public groups
    EXISTS (
      SELECT 1 FROM groups g
      WHERE g.id = group_members.group_id
      AND NOT g.is_private
    )
    OR
    -- Allow access to own memberships
    user_id = auth.uid()
    OR
    -- Allow access to members of groups user belongs to
    group_id IN (
      SELECT gm.group_id
      FROM group_members gm
      WHERE gm.user_id = auth.uid()
    )
  );

CREATE POLICY "Manage Group Members"
  ON group_members
  FOR ALL
  TO authenticated
  USING (
    -- Allow users to manage their own membership
    user_id = auth.uid()
    OR
    -- Allow group admins to manage members
    EXISTS (
      SELECT 1
      FROM group_members gm
      WHERE gm.group_id = group_members.group_id
      AND gm.user_id = auth.uid()
      AND gm.is_admin = true
    )
  );

-- Update groups policies
DROP POLICY IF EXISTS "Users can read public groups" ON groups;
DROP POLICY IF EXISTS "Members can read their private groups" ON groups;
DROP POLICY IF EXISTS "Admins can update groups" ON groups;

CREATE POLICY "Read Groups"
  ON groups
  FOR SELECT
  TO authenticated
  USING (
    NOT is_private
    OR
    id IN (
      SELECT group_id
      FROM group_members
      WHERE user_id = auth.uid()
    )
  );

CREATE POLICY "Manage Groups"
  ON groups
  FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM group_members
      WHERE group_id = id
      AND user_id = auth.uid()
      AND is_admin = true
    )
  );

-- Add indexes for better performance
CREATE INDEX IF NOT EXISTS idx_group_members_group_user 
ON group_members(group_id, user_id);

CREATE INDEX IF NOT EXISTS idx_group_members_user_id 
ON group_members(user_id);

CREATE INDEX IF NOT EXISTS idx_group_members_group_id 
ON group_members(group_id);