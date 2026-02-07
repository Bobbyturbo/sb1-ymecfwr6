/*
  # Allow group members to view each other's media

  1. Purpose
    - Allow group members to view media from other members in their shared groups
    - Maintain privacy: users can only see media that belongs to groups they're in
    - Exclude journals from group visibility (journals remain private)

  2. Changes
    - Update media_items SELECT policy to check group membership
    - Users can see their own media
    - Users can see media from groups they are members of
    - Journals are excluded from group access

  3. Security
    - Users can view their own media
    - Users can view media in groups where they are members
    - Journals (type = 'journal') remain private to the owner only
*/

-- Drop existing media_select policy
DROP POLICY IF EXISTS "media_select" ON media_items;

-- Create new media_select policy with group member access
CREATE POLICY "media_select" ON media_items
  FOR SELECT TO authenticated
  USING (
    -- Users can see their own media
    user_id = auth.uid()
    OR
    -- Users can see media in groups they are members of (excluding journals)
    (
      type != 'journal' 
      AND group_id IS NOT NULL 
      AND is_group_member(group_id, auth.uid())
    )
  );