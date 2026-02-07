/*
  # Fix policy to allow viewing personal media from shared group members

  1. Changes
    - Drop old restrictive policy
    - Create new policy that allows viewing personal media from users you share groups with
    - Remove is_public requirement for shared group members
    
  2. Security
    - Users can view personal media (group_id IS NULL) from other users only if they share at least one group
    - Still excludes journal entries
*/

-- Drop the old policy if it exists
DROP POLICY IF EXISTS "Users can view personal media from shared group members" ON media_items;

-- Create updated policy without is_public requirement
CREATE POLICY "Users can view personal media from shared group members"
  ON media_items FOR SELECT
  TO authenticated
  USING (
    type <> 'journal' 
    AND group_id IS NULL 
    AND share_group_with_user(user_id)
  );
