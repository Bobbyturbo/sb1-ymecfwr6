/*
  # Fix infinite recursion in groups table policies

  1. Remove all existing policies that cause recursion
  2. Create simple, non-recursive policies
  3. Ensure users can only see groups they created or are members of

  This fixes the infinite recursion error by avoiding self-referential queries.
*/

-- Drop all existing policies on groups table
DROP POLICY IF EXISTS "groups_delete" ON groups;
DROP POLICY IF EXISTS "groups_insert" ON groups;
DROP POLICY IF EXISTS "groups_select_simple" ON groups;
DROP POLICY IF EXISTS "groups_update" ON groups;
DROP POLICY IF EXISTS "groups_select_policy" ON groups;

-- Create simple, non-recursive policies
CREATE POLICY "groups_select_safe" ON groups
  FOR SELECT
  TO authenticated
  USING (
    creator_id = auth.uid() OR
    id IN (
      SELECT gm.group_id 
      FROM group_members gm 
      WHERE gm.user_id = auth.uid()
    )
  );

CREATE POLICY "groups_insert_safe" ON groups
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() IS NOT NULL);

CREATE POLICY "groups_update_safe" ON groups
  FOR UPDATE
  TO authenticated
  USING (creator_id = auth.uid())
  WITH CHECK (creator_id = auth.uid());

CREATE POLICY "groups_delete_safe" ON groups
  FOR DELETE
  TO authenticated
  USING (creator_id = auth.uid());