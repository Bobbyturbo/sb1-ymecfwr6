/*
  # Fix groups SELECT policy to prevent recursion and ensure proper access

  1. Changes
    - Drop the problematic "groups_select_no_recursion" policy
    - Create a new policy with explicit EXISTS check that avoids recursion
    - Keep the invitation policy for users viewing groups they're invited to

  2. Security
    - Users can view groups they created
    - Users can view groups where they are members (using EXISTS with direct table check)
    - Users can view groups they are invited to (existing policy)
*/

-- Drop the problematic policy
DROP POLICY IF EXISTS "groups_select_no_recursion" ON groups;

-- Create a new, optimized policy without subquery in IN clause
CREATE POLICY "Users can view their groups"
  ON groups
  FOR SELECT
  TO authenticated
  USING (
    creator_id = auth.uid() 
    OR 
    EXISTS (
      SELECT 1 
      FROM group_members 
      WHERE group_members.group_id = groups.id 
        AND group_members.user_id = auth.uid()
    )
  );
