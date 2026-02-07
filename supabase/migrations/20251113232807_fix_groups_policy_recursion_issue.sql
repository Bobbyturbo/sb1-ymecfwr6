/*
  # Fix infinite recursion in groups policies

  1. Changes
    - Drop the problematic groups_select_no_recursion policy that causes infinite recursion
    - Create a simpler policy that checks group_members directly without function calls
    - Keep the invitation policy separate for invited users

  2. Security
    - Users can view groups they created
    - Users can view groups they are members of (direct query, no function)
    - Users can view groups they are invited to (from previous migration)
*/

-- Drop the problematic policy
DROP POLICY IF EXISTS "groups_select_no_recursion" ON groups;

-- Create a new, simpler policy that doesn't cause recursion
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
