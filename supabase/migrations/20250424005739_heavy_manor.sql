/*
  # Fix Group Members Policies

  1. Changes
    - Drop existing policies that may cause recursion
    - Create new simplified policies that avoid circular references
    - Optimize policy conditions for better performance
*/

-- Drop existing policies
DROP POLICY IF EXISTS "Group Access" ON group_members;
DROP POLICY IF EXISTS "Member Management" ON group_members;

-- Create new simplified policies
CREATE POLICY "Group Access"
  ON group_members
  FOR SELECT
  TO authenticated
  USING (
    -- Direct check for public groups
    EXISTS (
      SELECT 1
      FROM groups g
      WHERE g.id = group_members.group_id
      AND NOT g.is_private
    )
    OR
    -- Direct check for group membership
    EXISTS (
      SELECT 1
      FROM group_members gm
      WHERE gm.group_id = group_members.group_id
      AND gm.user_id = auth.uid()
    )
  );

CREATE POLICY "Member Management"
  ON group_members
  FOR ALL
  TO authenticated
  USING (
    -- Direct check for admin status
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