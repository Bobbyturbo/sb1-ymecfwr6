/*
  # Allow all authenticated users to search and view all user profiles

  1. Changes
    - Drop restrictive "Users can read own profile" policy
    - Keep the permissive "users_read_policy" that allows all authenticated users to read all user profiles
    - This enables user search functionality in group invitations

  2. Security
    - All authenticated users can search for any user on the platform
    - Users can still only update their own profiles
    - Full profile content access is controlled at the application level
*/

-- Drop the restrictive SELECT policy that only allows reading own profile
DROP POLICY IF EXISTS "Users can read own profile" ON public.users;

-- Ensure the permissive read policy exists and allows all authenticated users to read all profiles
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies 
    WHERE tablename = 'users' 
    AND policyname = 'users_read_policy'
  ) THEN
    CREATE POLICY "users_read_policy" ON users
      FOR SELECT TO authenticated
      USING (true);
  END IF;
END $$;