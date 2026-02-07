/*
  # Clean up duplicate tracks policies

  1. Purpose
    - Remove old/duplicate tracks SELECT policy
    - Keep only the new policy with public access

  2. Changes
    - Drop old "Users can read tracks in their groups" policy
    - Keep the new tracks_select policy with public access
*/

-- Drop old duplicate SELECT policy
DROP POLICY IF EXISTS "Users can read tracks in their groups" ON tracks;