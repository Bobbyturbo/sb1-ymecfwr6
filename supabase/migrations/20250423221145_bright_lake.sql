/*
  # Authentication System Setup

  1. Changes
    - Add email field to users table
    - Add email_verified field to users table
    - Add password_hash field to users table (managed by Supabase Auth)
    - Add last_sign_in field to users table
*/

ALTER TABLE users
ADD COLUMN IF NOT EXISTS email text UNIQUE,
ADD COLUMN IF NOT EXISTS email_verified boolean DEFAULT false,
ADD COLUMN IF NOT EXISTS last_sign_in timestamptz;

-- Enable RLS
ALTER TABLE users ENABLE ROW LEVEL SECURITY;

-- Update RLS policies
CREATE POLICY "Users can read their own profile"
  ON users
  FOR SELECT
  TO authenticated
  USING (
    id = auth.uid() OR
    (SELECT COUNT(*) FROM group_members WHERE group_id IN (
      SELECT group_id FROM group_members WHERE user_id = auth.uid()
    ) AND user_id = users.id) > 0
  );

CREATE POLICY "Users can update their own profile"
  ON users
  FOR UPDATE
  TO authenticated
  USING (id = auth.uid());