/*
  # Fix UPDATE Policies to Allow Country Field Updates

  1. Changes
    - Add WITH CHECK clause to media_items UPDATE policy
    - Add WITH CHECK clause to tracks UPDATE policies
    - This allows users to update the country field on their own items
  
  2. Security
    - Maintains user ownership check (users can only update their own items)
    - WITH CHECK ensures updates are valid (user_id remains unchanged)
*/

-- Fix media_items UPDATE policy
DROP POLICY IF EXISTS "media_items_update_v2" ON media_items;
CREATE POLICY "media_items_update_v2" ON media_items
  FOR UPDATE TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

-- Fix tracks UPDATE policies
DROP POLICY IF EXISTS "Users can update own tracks" ON tracks;
DROP POLICY IF EXISTS "tracks_update" ON tracks;

CREATE POLICY "tracks_update" ON tracks
  FOR UPDATE TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());
