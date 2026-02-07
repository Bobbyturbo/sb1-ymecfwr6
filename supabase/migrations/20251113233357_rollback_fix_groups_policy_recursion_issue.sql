/*
  # Rollback: Fix infinite recursion in groups policies

  1. Changes
    - Drop the "Users can view their groups" policy
    - Restore the previous "groups_select_no_recursion" policy

  2. Security
    - Restores previous policy behavior
*/

-- Drop the policy created in the migration we're rolling back
DROP POLICY IF EXISTS "Users can view their groups" ON groups;

-- Restore the previous policy
CREATE POLICY "groups_select_no_recursion"
  ON groups
  FOR SELECT
  TO authenticated
  USING (
    creator_id = auth.uid() 
    OR 
    id IN (
      SELECT group_id 
      FROM group_members 
      WHERE user_id = auth.uid()
    )
  );
