/*
  # Clean up duplicate media policies

  1. Purpose
    - Remove old/duplicate media_items policies
    - Keep only the new policy that allows group member access

  2. Changes
    - Drop old media_items_select_v2 policy
    - Keep the new media_select policy with group access and journal exclusion
*/

-- Drop old duplicate SELECT policies
DROP POLICY IF EXISTS "media_items_select_v2" ON media_items;