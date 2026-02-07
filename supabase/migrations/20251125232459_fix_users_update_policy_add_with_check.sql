/*
  # Fix users update policy to prevent editing other users' data

  1. Changes
    - Drop existing "Users can update own profile" policy
    - Recreate with both USING and WITH CHECK clauses
    - This ensures users can only update their own profile AND cannot change the id field to someone else's
  
  2. Security
    - USING clause: User can only update rows where they are the owner (auth.uid() = id)
    - WITH CHECK clause: Ensures the updated row still belongs to them (auth.uid() = id)
    - This prevents any attempt to modify another user's data
*/

DROP POLICY IF EXISTS "Users can update own profile" ON users;

CREATE POLICY "Users can update own profile"
  ON users
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);