/*
  # Allow group admins to remove members

  1. Changes
    - Add new DELETE policy for group_members table
    - Allow admins to remove other group members
    - Keep existing policy for users to remove themselves
    - Add trigger to update member_count when member is removed

  2. Security
    - Only group admins can remove other members
    - Users can still remove themselves
    - Cannot remove yourself as admin (enforced in app logic)
*/

-- Drop existing simple delete policy
DROP POLICY IF EXISTS "group_members_delete_simple" ON group_members;

-- Allow users to remove themselves
CREATE POLICY "group_members_delete_self" ON group_members
  FOR DELETE TO authenticated
  USING (user_id = auth.uid());

-- Allow admins to remove other members
CREATE POLICY "group_members_delete_by_admin" ON group_members
  FOR DELETE TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM group_members admin_check
      WHERE admin_check.group_id = group_members.group_id
        AND admin_check.user_id = auth.uid()
        AND admin_check.is_admin = true
    )
  );

-- Create trigger to update member count when member is removed
CREATE OR REPLACE FUNCTION handle_member_removal()
RETURNS TRIGGER AS $$
BEGIN
  -- Decrement member count
  UPDATE groups 
  SET member_count = GREATEST(0, member_count - 1)
  WHERE id = OLD.group_id;
  
  RETURN OLD;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Drop trigger if exists
DROP TRIGGER IF EXISTS on_member_removed ON group_members;

-- Create trigger
CREATE TRIGGER on_member_removed
  AFTER DELETE ON group_members
  FOR EACH ROW
  EXECUTE FUNCTION handle_member_removal();