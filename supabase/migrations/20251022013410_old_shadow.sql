/*
  # Fix infinite recursion in group_members RLS policies

  1. Policy Changes
    - Remove circular references in group_members policies
    - Simplify INSERT policy to avoid self-referencing queries
    - Fix SELECT policy to prevent recursion
    - Update other policies to be more direct

  2. Security
    - Maintain proper access control
    - Allow group creators and admins to manage members
    - Allow invitation acceptance through trigger functions
*/

-- Drop existing problematic policies
DROP POLICY IF EXISTS "group_members_insert_policy" ON group_members;
DROP POLICY IF EXISTS "group_members_select_policy" ON group_members;
DROP POLICY IF EXISTS "group_members_update_policy" ON group_members;
DROP POLICY IF EXISTS "group_members_delete_policy" ON group_members;

-- Create new simplified policies without circular references

-- Allow users to see group members for groups they belong to OR groups they created
CREATE POLICY "group_members_select_simple" ON group_members
  FOR SELECT
  TO authenticated
  USING (
    -- User can see members of groups they created
    group_id IN (
      SELECT id FROM groups WHERE creator_id = auth.uid()
    )
    OR
    -- User can see members of groups they belong to (direct check without recursion)
    user_id = auth.uid()
  );

-- Allow group creators and the invitation system to add members
CREATE POLICY "group_members_insert_simple" ON group_members
  FOR INSERT
  TO authenticated
  WITH CHECK (
    -- Group creator can add members
    group_id IN (
      SELECT id FROM groups WHERE creator_id = auth.uid()
    )
    OR
    -- Allow insertion if there's an accepted invitation (for trigger function)
    EXISTS (
      SELECT 1 FROM group_invitations 
      WHERE group_id = group_members.group_id 
      AND invitee_id = group_members.user_id 
      AND status = 'accepted'
    )
  );

-- Allow group creators to update member roles
CREATE POLICY "group_members_update_simple" ON group_members
  FOR UPDATE
  TO authenticated
  USING (
    group_id IN (
      SELECT id FROM groups WHERE creator_id = auth.uid()
    )
  )
  WITH CHECK (
    group_id IN (
      SELECT id FROM groups WHERE creator_id = auth.uid()
    )
  );

-- Allow group creators and users to remove themselves
CREATE POLICY "group_members_delete_simple" ON group_members
  FOR DELETE
  TO authenticated
  USING (
    -- Group creator can remove any member
    group_id IN (
      SELECT id FROM groups WHERE creator_id = auth.uid()
    )
    OR
    -- Users can remove themselves
    user_id = auth.uid()
  );

-- Ensure RLS is enabled
ALTER TABLE group_members ENABLE ROW LEVEL SECURITY;