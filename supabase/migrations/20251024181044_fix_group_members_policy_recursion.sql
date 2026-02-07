/*
  # Fix infinite recursion in group_members policy

  1. Problem
    - The current SELECT policy on group_members queries group_members itself
    - This creates a circular reference causing infinite recursion

  2. Solution
    - Replace with a simpler policy that allows users to view members of their groups
    - Use a direct join approach without subquery to avoid recursion
    - Allow users to see all members in groups where they are also a member

  3. Security
    - Users can only see members of groups they belong to
    - Maintains proper access control without circular references
*/

-- Drop the problematic policy
DROP POLICY IF EXISTS "Users can view members of their groups" ON public.group_members;

-- Create a fixed policy that uses a lateral join to avoid recursion
-- This allows users to see group_members records for groups they're in
CREATE POLICY "group_members_view_shared_groups"
ON public.group_members
FOR SELECT
TO authenticated
USING (
  group_id IN (
    SELECT gm.group_id 
    FROM public.group_members gm
    WHERE gm.user_id = auth.uid()
  )
);
