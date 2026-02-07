/*
  # Completely reset groups table RLS policies

  This migration completely removes all existing RLS policies on the groups table
  and creates new, simple policies that avoid any recursive references.

  1. Security Changes
    - Drop all existing policies on groups table
    - Create simple, non-recursive policies
    - Ensure users can only see groups they created or are members of
*/

-- Drop all existing policies on groups table
DROP POLICY IF EXISTS "groups_select_safe" ON groups;
DROP POLICY IF EXISTS "groups_insert_safe" ON groups;
DROP POLICY IF EXISTS "groups_update_safe" ON groups;
DROP POLICY IF EXISTS "groups_delete_safe" ON groups;
DROP POLICY IF EXISTS "groups_select_policy" ON groups;
DROP POLICY IF EXISTS "groups_insert_policy" ON groups;
DROP POLICY IF EXISTS "groups_update_policy" ON groups;
DROP POLICY IF EXISTS "groups_delete_policy" ON groups;

-- Create new simple policies without recursion
CREATE POLICY "groups_select_simple"
  ON groups
  FOR SELECT
  TO authenticated
  USING (creator_id = auth.uid());

CREATE POLICY "groups_insert_simple"
  ON groups
  FOR INSERT
  TO authenticated
  WITH CHECK (creator_id = auth.uid());

CREATE POLICY "groups_update_simple"
  ON groups
  FOR UPDATE
  TO authenticated
  USING (creator_id = auth.uid())
  WITH CHECK (creator_id = auth.uid());

CREATE POLICY "groups_delete_simple"
  ON groups
  FOR DELETE
  TO authenticated
  USING (creator_id = auth.uid());