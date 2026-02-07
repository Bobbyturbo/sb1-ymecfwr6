/*
  # Allow group admins to promote members to admin

  1. Changes
    - Add UPDATE policy for group_members table
    - Allow group admins to update is_admin status of other members
    - Group creator (admin) can promote any member
    - Promoted admins can also promote other members

  2. Security
    - Only existing group admins can promote members
    - Members can only be promoted within their own group
    - User must be authenticated
*/

-- Allow admins to update member admin status
CREATE POLICY "group_members_update_admin_status" ON group_members
  FOR UPDATE TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM group_members admin_check
      WHERE admin_check.group_id = group_members.group_id
        AND admin_check.user_id = auth.uid()
        AND admin_check.is_admin = true
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM group_members admin_check
      WHERE admin_check.group_id = group_members.group_id
        AND admin_check.user_id = auth.uid()
        AND admin_check.is_admin = true
    )
  );