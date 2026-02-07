/*
  # Fix group members insert policy

  1. Security Changes
    - Update RLS policy to allow group creators and admins to add members
    - Ensure proper permission checking for member management

  2. Policy Updates
    - Drop existing restrictive insert policy
    - Create new policy that allows creators and admins to add members
*/

-- Drop the existing restrictive insert policy
DROP POLICY IF EXISTS "members_insert" ON group_members;

-- Create a new policy that allows group creators and admins to add members
CREATE POLICY "members_insert_by_admin" ON group_members
  FOR INSERT
  TO authenticated
  WITH CHECK (
    -- Allow if user is the group creator
    group_id IN (
      SELECT id FROM groups WHERE creator_id = auth.uid()
    )
    OR
    -- Allow if user is an admin of the group
    EXISTS (
      SELECT 1 FROM group_members gm
      WHERE gm.group_id = group_members.group_id
      AND gm.user_id = auth.uid()
      AND gm.is_admin = true
    )
  );