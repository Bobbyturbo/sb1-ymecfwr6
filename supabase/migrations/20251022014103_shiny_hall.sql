/*
  # Fix infinite recursion in group_members RLS policies

  1. Problem
    - RLS policies on group_members were creating circular references
    - Policies were querying group_members while evaluating access to group_members
    - This caused infinite recursion when fetching media items that check group membership

  2. Solution
    - Drop all existing problematic policies on group_members
    - Create simple, direct policies that don't create circular references
    - Use direct user_id checks instead of complex subqueries
*/

-- Drop all existing policies on group_members to start fresh
DROP POLICY IF EXISTS "Group creators can add members" ON group_members;
DROP POLICY IF EXISTS "Group creators can remove members" ON group_members;
DROP POLICY IF EXISTS "Members can view group members" ON group_members;
DROP POLICY IF EXISTS "group_members_select_policy" ON group_members;
DROP POLICY IF EXISTS "group_members_insert_policy" ON group_members;
DROP POLICY IF EXISTS "group_members_update_policy" ON group_members;
DROP POLICY IF EXISTS "group_members_delete_policy" ON group_members;

-- Create simple, non-recursive policies for group_members
CREATE POLICY "group_members_select_simple" ON group_members
  FOR SELECT TO authenticated
  USING (user_id = auth.uid());

CREATE POLICY "group_members_insert_simple" ON group_members
  FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid());

CREATE POLICY "group_members_update_simple" ON group_members
  FOR UPDATE TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

CREATE POLICY "group_members_delete_simple" ON group_members
  FOR DELETE TO authenticated
  USING (user_id = auth.uid());