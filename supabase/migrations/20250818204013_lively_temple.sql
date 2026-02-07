/*
  # Fix images table INSERT policy

  1. Security Changes
    - Drop existing restrictive INSERT policy if it exists
    - Add simple INSERT policy that allows authenticated users to insert their own images
    - Policy matches the working pattern from tracks table

  This resolves the "new row violates row-level security policy" error when uploading images.
*/

-- Drop existing INSERT policy if it exists
DROP POLICY IF EXISTS "images_insert" ON images;

-- Create new simple INSERT policy that matches the working tracks pattern
CREATE POLICY "images_insert_simple"
  ON images
  FOR INSERT
  TO authenticated
  WITH CHECK (user_id = auth.uid());