/*
  # Fix group access permissions

  1. Security Changes
    - Update groups select policy to only show groups user created or is a member of
    - Ensure users can only see groups they have legitimate access to

  2. Policy Updates
    - Replace overly permissive "true" policy with proper access control
    - Check if user is creator OR is a member of the group
*/

-- Drop the overly permissive policy
DROP POLICY IF EXISTS "groups_select" ON groups;

-- Create a proper restrictive policy
CREATE POLICY "groups_select_restricted" ON groups
  FOR SELECT
  TO authenticated
  USING (
    creator_id = auth.uid() OR 
    id IN (
      SELECT group_id 
      FROM group_members 
      WHERE user_id = auth.uid()
    )
  );