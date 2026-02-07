/*
  # Allow viewing other users' public media (excluding journals)

  1. Purpose
    - Allow users to view other users' public media when visiting their profiles
    - Maintain privacy for journals (always private)
    - Maintain group-based access for group media

  2. Changes
    - Update media_items SELECT policy to include public media access
    - Users can view their own media (all types)
    - Users can view media in groups they are members of (excluding journals)
    - Users can view other users' public media (excluding journals)

  3. Security
    - Journals remain private to the owner only
    - Group media only visible to group members
    - Public media visible to all authenticated users
*/

-- Drop existing media_select policy
DROP POLICY IF EXISTS "media_select" ON media_items;

-- Create new media_select policy with public access
CREATE POLICY "media_select" ON media_items
  FOR SELECT TO authenticated
  USING (
    -- Users can see their own media (including journals)
    user_id = auth.uid()
    OR
    -- Users can see media in groups they are members of (excluding journals)
    (
      type != 'journal' 
      AND group_id IS NOT NULL 
      AND is_group_member(group_id, auth.uid())
    )
    OR
    -- Users can view other users' public media (excluding journals)
    (
      type != 'journal'
      AND is_public = true
    )
  );