/*
  # Fix user insert policy for signup

  1. Changes
    - Drop the existing restrictive insert policy
    - Create a new policy that allows inserting user records during signup
    - The policy allows inserts where the id matches the authenticated user's id

  2. Security
    - Users can only insert records with their own user ID
    - This allows the signup process to work while maintaining security
*/

-- Drop the existing insert policy
DROP POLICY IF EXISTS "Enable insert for authenticated users only" ON public.users;

-- Create a new policy that allows users to insert their own profile during signup
CREATE POLICY "users_insert_own_profile" 
  ON public.users 
  FOR INSERT 
  TO authenticated 
  WITH CHECK (id = auth.uid());