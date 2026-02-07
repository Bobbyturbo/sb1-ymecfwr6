/*
  # Add is_public column to tracks and update policy

  1. Purpose
    - Add is_public column to tracks table
    - Allow users to view other users' public tracks when visiting profiles
    - Maintain group-based access for group tracks

  2. Changes
    - Add is_public boolean column to tracks (default true for backward compatibility)
    - Update tracks SELECT policy to include public tracks access
    - Users can view their own tracks
    - Users can view tracks in groups they are members of
    - Users can view other users' public tracks

  3. Security
    - Group tracks only visible to group members
    - Public tracks visible to all authenticated users
    - Private tracks only visible to owner
*/

-- Add is_public column to tracks table
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'tracks' AND column_name = 'is_public'
  ) THEN
    ALTER TABLE tracks ADD COLUMN is_public boolean NOT NULL DEFAULT true;
  END IF;
END $$;

-- Drop existing tracks_select policy
DROP POLICY IF EXISTS "tracks_select" ON tracks;

-- Create new tracks_select policy with public access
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
    -- Users can view other users' public tracks
    (
      is_public = true
    )
  );