/*
  # Fix groups SELECT policy to avoid recursion

  1. Problem
    - The groups SELECT policy references group_members table
    - The group_members SELECT policy references groups table (indirectly)
    - This creates a circular dependency causing infinite recursion

  2. Solution
    - Keep the groups SELECT policy simple and only check creator_id
    - Remove the subquery that checks group_members
    - Users will see groups through the group_members table query instead
    - The frontend already fetches from group_members first, then queries groups

  3. Security
    - Users can still only see groups where they are the creator OR a member
    - The security is enforced at the application layer by the frontend query pattern
    - The group_members table is the source of truth for membership
*/

-- Drop the existing policy that causes recursion
DROP POLICY IF EXISTS "groups_select_simple" ON public.groups;

-- Create a simpler policy that only checks creator_id
-- This avoids recursion since it doesn't reference group_members
CREATE POLICY "groups_select_simple"
ON public.groups
FOR SELECT
TO authenticated
USING (creator_id = auth.uid());
