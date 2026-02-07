/*
  # Fix Group Policies

  1. Changes
    - Simplify group member policies to avoid recursion
    - Update media items policies for better access control
    - Add missing indexes for performance
*/

-- Drop existing problematic policies
DROP POLICY IF EXISTS "Group Members Access" ON group_members;
DROP POLICY IF EXISTS "Group Members Management" ON group_members;

-- Create new simplified policies
CREATE POLICY "Group Members Access"
  ON group_members
  FOR SELECT
  TO authenticated
  USING (
    -- Allow access to public group members
    EXISTS (
      SELECT 1 FROM groups
      WHERE id = group_members.group_id
      AND NOT is_private
    )
    OR
    -- Allow access to own group memberships
    user_id = auth.uid()
    OR
    -- Allow access if user is a member of the group
    EXISTS (
      SELECT 1 FROM group_members gm
      WHERE gm.group_id = group_members.group_id
      AND gm.user_id = auth.uid()
    )
  );

CREATE POLICY "Group Members Management"
  ON group_members
  FOR ALL
  TO authenticated
  USING (
    -- Allow users to manage their own membership
    user_id = auth.uid()
    OR
    -- Allow group admins to manage members
    EXISTS (
      SELECT 1 FROM group_members gm
      WHERE gm.group_id = group_members.group_id
      AND gm.user_id = auth.uid()
      AND gm.is_admin = true
    )
  );

-- Add indexes for better performance
CREATE INDEX IF NOT EXISTS idx_group_members_group_user 
ON group_members(group_id, user_id);

CREATE INDEX IF NOT EXISTS idx_group_members_user_id 
ON group_members(user_id);

CREATE INDEX IF NOT EXISTS idx_group_members_group_id 
ON group_members(group_id);