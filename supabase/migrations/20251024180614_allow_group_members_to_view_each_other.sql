/*
  # Allow group members to view each other

  1. Security Updates
    - Update group_members SELECT policy to allow users to view all members of groups they belong to
    - This enables member lists and member counts to display correctly in the UI
    - Maintains privacy by only showing members within shared groups

  2. Policy Changes
    - Drop existing restrictive SELECT policy
    - Create new policy that allows viewing members if user is in the same group
    - Keeps journals private (no changes to journal_entries policies)
*/

-- Drop the existing restrictive SELECT policy
DROP POLICY IF EXISTS "group_members_select_simple" ON public.group_members;

-- Create a new policy that allows users to see members of groups they belong to
CREATE POLICY "Users can view members of their groups"
ON public.group_members
FOR SELECT
TO authenticated
USING (
  EXISTS (
    SELECT 1
    FROM public.group_members AS user_membership
    WHERE user_membership.group_id = group_members.group_id
    AND user_membership.user_id = auth.uid()
  )
);
