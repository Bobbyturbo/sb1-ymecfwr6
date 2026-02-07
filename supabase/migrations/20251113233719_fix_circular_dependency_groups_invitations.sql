/*
  # Fix circular dependency between groups and group_invitations policies

  1. Problem
    - group_invitations policy checks groups table
    - groups policy checks group_invitations table
    - This creates infinite recursion

  2. Solution
    - Remove the invitation policy from groups table
    - Simplify group_invitations policy to not query groups table
    - Users access group info through direct queries, not through policy joins

  3. Security
    - Users can view groups they created or are members of
    - Users can view their own invitations without checking groups
    - Group creators can view invitations they sent (using group_id directly)
*/

-- Fix groups policies: Remove invitation-based access
DROP POLICY IF EXISTS "Users can view groups they are invited to" ON groups;

-- Keep only the main groups access policy
-- (Policy "Users can view their groups" already exists and is correct)

-- Fix group_invitations policy: Remove subquery to groups table
DROP POLICY IF EXISTS "Users can view their invitations" ON group_invitations;

CREATE POLICY "Users can view their invitations"
  ON group_invitations
  FOR SELECT
  TO authenticated
  USING (
    invitee_id = auth.uid()
    OR
    inviter_id = auth.uid()
  );
