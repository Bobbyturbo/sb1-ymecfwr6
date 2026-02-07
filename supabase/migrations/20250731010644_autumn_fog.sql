/*
  # Fix media_items INSERT policy for image uploads

  1. Security Changes
    - Drop existing restrictive INSERT policy on `media_items` table
    - Add new simplified INSERT policy that allows authenticated users to insert their own media
    - Policy ensures user_id matches authenticated user's ID (auth.uid())

  2. Changes Made
    - Remove complex policy: `media_items_insert_comprehensive`
    - Add simple policy: `media_items_insert_simple` 
    - Allow authenticated users to insert records where user_id = auth.uid()
*/

-- Drop the existing complex INSERT policy that's causing issues
DROP POLICY IF EXISTS "media_items_insert_comprehensive" ON media_items;

-- Create a simple INSERT policy that matches the working music pattern
CREATE POLICY "media_items_insert_simple"
  ON media_items
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);