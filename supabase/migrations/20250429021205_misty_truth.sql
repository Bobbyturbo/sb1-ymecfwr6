/*
  # Fix user profile updates

  1. Changes
    - Add missing RLS policies for user profile updates
    - Ensure proper column access control
    - Add trigger for updated_at timestamp

  2. Security
    - Users can only update their own profiles
    - All users can read basic profile information
*/

-- Drop existing policies
DROP POLICY IF EXISTS "users_read_policy" ON users;
DROP POLICY IF EXISTS "users_update_policy" ON users;

-- Create new policies with proper access control
CREATE POLICY "users_read_policy" ON users
  FOR SELECT TO authenticated
  USING (true);

CREATE POLICY "users_update_policy" ON users
  FOR UPDATE TO authenticated
  USING (id = auth.uid())
  WITH CHECK (id = auth.uid());

-- Ensure RLS is enabled
ALTER TABLE users ENABLE ROW LEVEL SECURITY;

-- Add updated_at trigger if not exists
DO $$ 
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger 
    WHERE tgname = 'update_users_updated_at'
  ) THEN
    CREATE TRIGGER update_users_updated_at
      BEFORE UPDATE ON users
      FOR EACH ROW
      EXECUTE FUNCTION update_updated_at_column();
  END IF;
END $$;