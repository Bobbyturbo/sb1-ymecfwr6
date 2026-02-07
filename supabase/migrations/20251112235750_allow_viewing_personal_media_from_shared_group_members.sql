/*
  # Allow viewing personal media from shared group members

  1. Changes
    - Add policy to allow viewing personal media (where group_id IS NULL) from users you share a group with
    
  2. Security
    - Users can only see personal media from other users if they share at least one group
    - Uses a function to check for shared group membership
*/

-- Create function to check if two users share any groups
CREATE OR REPLACE FUNCTION share_group_with_user(target_user_id uuid)
RETURNS boolean AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1
    FROM group_members gm1
    INNER JOIN group_members gm2 ON gm1.group_id = gm2.group_id
    WHERE gm1.user_id = auth.uid()
      AND gm2.user_id = target_user_id
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Add new policy for viewing personal media from shared group members
CREATE POLICY "Users can view personal media from shared group members"
  ON media_items FOR SELECT
  TO authenticated
  USING (
    type <> 'journal' 
    AND group_id IS NULL 
    AND is_public = true
    AND share_group_with_user(user_id)
  );
