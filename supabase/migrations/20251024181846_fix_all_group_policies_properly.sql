/*
  # Properly fix group and group_members policies to avoid recursion

  1. Problem
    - Circular dependency between groups and group_members table policies
    - groups policy checks group_members, group_members policy checks groups
    - This creates infinite recursion

  2. Solution
    - Use a security definer function to break the recursion cycle
    - Create a function that checks group membership without triggering RLS
    - Update both policies to use this function

  3. Security
    - Users can see groups where they are creator OR member
    - Users can see group_members records for groups they belong to
    - Maintains proper access control without recursion
*/

-- Create a security definer function to check group membership
-- This bypasses RLS and prevents recursion
CREATE OR REPLACE FUNCTION is_group_member(group_uuid uuid, user_uuid uuid)
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
STABLE
AS $$
  SELECT EXISTS (
    SELECT 1 
    FROM group_members 
    WHERE group_id = group_uuid 
    AND user_id = user_uuid
  );
$$;

-- Drop existing policies
DROP POLICY IF EXISTS "groups_select_simple" ON public.groups;
DROP POLICY IF EXISTS "group_members_view_shared_groups" ON public.group_members;

-- Create new groups SELECT policy using the helper function
CREATE POLICY "groups_select_no_recursion"
ON public.groups
FOR SELECT
TO authenticated
USING (
  creator_id = auth.uid() 
  OR is_group_member(id, auth.uid())
);

-- Create new group_members SELECT policy using the helper function
CREATE POLICY "group_members_select_no_recursion"
ON public.group_members
FOR SELECT
TO authenticated
USING (
  is_group_member(group_id, auth.uid())
);
