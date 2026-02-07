/*
  # Allow viewing personal tracks from shared group members

  1. Purpose
    - Update tracks SELECT policy to match media behavior
    - Public personal tracks (group_id IS NULL) should only be visible to users who share a group
    - Group tracks remain visible to all group members
    
  2. Changes
    - Drop existing tracks_select policy
    - Create new policy with shared group check for personal tracks
    
  3. Security
    - Own tracks: Always visible to owner
    - Group tracks: Visible to all group members
    - Personal public tracks: Only visible to users who share at least one group
    - Personal private tracks: Only visible to owner
*/

-- Drop existing tracks_select policy
DROP POLICY IF EXISTS "tracks_select" ON tracks;

-- Create new tracks_select policy with shared group check
CREATE POLICY "tracks_select" ON tracks
  FOR SELECT TO authenticated
  USING (
    -- Users can see their own tracks
    user_id = auth.uid()
    OR
    -- Users can see tracks in groups they are members of
    (
      group_id IS NOT NULL 
      AND is_group_member(group_id, auth.uid())
    )
    OR
    -- Users can view personal public tracks from users they share a group with
    (
      group_id IS NULL
      AND is_public = true
      AND share_group_with_user(user_id)
    )
  );
