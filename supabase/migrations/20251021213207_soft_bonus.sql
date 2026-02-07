/*
  # Fix infinite recursion in groups RLS policy

  1. Policy Changes
    - Remove the problematic groups_select_restricted policy that causes recursion
    - Create a simple policy that directly checks creator_id or group membership
    - Avoid complex subqueries that reference the same table

  2. Security
    - Users can only see groups they created or are members of
    - No circular references in policy logic
*/

-- Drop the problematic policy that causes recursion
DROP POLICY IF EXISTS "groups_select_restricted" ON groups;

-- Create a simple, non-recursive policy
CREATE POLICY "groups_select_simple" ON groups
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