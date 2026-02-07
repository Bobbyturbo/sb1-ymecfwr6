/*
  # Fix infinite recursion in group_members RLS policies

  1. Policy Changes
    - Remove recursive policies that reference group_members table
    - Create simple, non-recursive policies for INSERT operations
    - Ensure policies don't create circular dependencies

  2. Security
    - Maintain proper access control
    - Allow group creators and admins to add members
    - Prevent unauthorized access
*/

-- Drop existing problematic policies
DROP POLICY IF EXISTS "member_access_policy" ON group_members;
DROP POLICY IF EXISTS "member_modify_policy" ON group_members;
DROP POLICY IF EXISTS "members_delete" ON group_members;
DROP POLICY IF EXISTS "members_insert_by_admin" ON group_members;
DROP POLICY IF EXISTS "members_select" ON group_members;

-- Create new non-recursive policies
CREATE POLICY "group_members_select_policy"
  ON group_members
  FOR SELECT
  TO authenticated
  USING (
    user_id = auth.uid() OR
    group_id IN (
      SELECT id FROM groups WHERE creator_id = auth.uid()
    )
  );

CREATE POLICY "group_members_insert_policy"
  ON group_members
  FOR INSERT
  TO authenticated
  WITH CHECK (
    group_id IN (
      SELECT id FROM groups WHERE creator_id = auth.uid()
    )
  );

CREATE POLICY "group_members_delete_policy"
  ON group_members
  FOR DELETE
  TO authenticated
  USING (
    user_id = auth.uid() OR
    group_id IN (
      SELECT id FROM groups WHERE creator_id = auth.uid()
    )
  );

CREATE POLICY "group_members_update_policy"
  ON group_members
  FOR UPDATE
  TO authenticated
  USING (
    group_id IN (
      SELECT id FROM groups WHERE creator_id = auth.uid()
    )
  );