/*
  # Allow Group Admins to Cancel Pending Invitations

  1. New Policy
    - Add DELETE policy for group_invitations table
    - Allows group admins (creators and admin members) to cancel invitations they sent
    - Allows users to reject their own invitations (by deleting them)
  
  2. Use Cases
    - Group admin wants to cancel a pending invitation to resend it
    - Group admin made a mistake and invited wrong user
    - User wants to decline an invitation
  
  3. Security
    - Only the inviter (if they are still a group admin) can delete the invitation
    - Only the invitee can delete their own invitation
    - Maintains proper access control through group_members table
*/

-- Add DELETE policy for group_invitations
CREATE POLICY "Group admins and invitees can delete invitations"
  ON group_invitations
  FOR DELETE
  TO authenticated
  USING (
    -- Inviter can delete if they are still a group admin or creator
    (
      inviter_id = auth.uid()
      AND (
        -- Check if user is group creator
        group_id IN (SELECT id FROM groups WHERE creator_id = auth.uid())
        OR
        -- Check if user is group admin
        group_id IN (
          SELECT group_id FROM group_members 
          WHERE user_id = auth.uid() AND is_admin = true
        )
      )
    )
    OR
    -- Invitee can delete their own invitation (to decline it)
    invitee_id = auth.uid()
  );
