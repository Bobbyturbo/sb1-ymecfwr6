/*
  # Allow invited users to view group details

  1. Changes
    - Add new RLS policy to allow users with pending invitations to view group details
    - This enables invited users to see the group name and description in their invitation notifications

  2. Security
    - Policy only grants SELECT access
    - Only allows viewing groups where the user has a pending invitation
    - Does not grant any other permissions
*/

-- Create policy to allow invited users to view group details
CREATE POLICY "Users can view groups they are invited to"
  ON groups
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 
      FROM group_invitations 
      WHERE group_invitations.group_id = groups.id 
        AND group_invitations.invitee_id = auth.uid()
        AND group_invitations.status = 'pending'
    )
  );
