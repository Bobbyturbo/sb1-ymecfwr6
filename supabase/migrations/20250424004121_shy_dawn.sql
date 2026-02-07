/*
  # Fix Group Members Policies

  1. Changes
    - Simplify group members policies to avoid recursion
    - Create cleaner access patterns for group membership
*/

-- Drop existing policies that may cause recursion
DROP POLICY IF EXISTS "Public Group Access" ON group_members;
DROP POLICY IF EXISTS "Member Management" ON group_members;

-- Create new simplified policies
CREATE POLICY "Group Access"
  ON group_members
  FOR SELECT
  TO authenticated
  USING (
    -- Allow access if the group is public
    EXISTS (
      SELECT 1 FROM groups
      WHERE id = group_members.group_id
      AND NOT is_private
    )
    OR
    -- Allow access if user is a member of the group
    group_id IN (
      SELECT gm.group_id
      FROM group_members gm
      WHERE gm.user_id = auth.uid()
    )
  );

CREATE POLICY "Member Management"
  ON group_members
  FOR ALL
  TO authenticated
  USING (
    -- Allow if user is an admin of the group
    EXISTS (
      SELECT 1
      FROM group_members gm
      WHERE gm.group_id = group_members.group_id
      AND gm.user_id = auth.uid()
      AND gm.is_admin = true
    )
    OR
    -- Allow users to manage their own membership
    user_id = auth.uid()
  );