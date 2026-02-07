/*
  # Update Group Members and User Policies

  1. Changes
    - Drop and recreate group member policies to fix recursion
    - Add index for better performance
    - Update user profile columns and policies

  2. Security
    - Simplified RLS policies to prevent recursion
    - Added proper group access controls
*/

-- Drop existing policies that may cause recursion
DROP POLICY IF EXISTS "Group Access" ON group_members;
DROP POLICY IF EXISTS "Member Management" ON group_members;

-- Create new simplified policies
CREATE POLICY "Group Members Access"
  ON group_members
  FOR SELECT
  TO authenticated
  USING (
    group_id IN (
      SELECT id FROM groups WHERE NOT is_private
      UNION
      SELECT group_id FROM group_members WHERE user_id = auth.uid()
    )
  );

CREATE POLICY "Group Members Management"
  ON group_members
  FOR ALL
  TO authenticated
  USING (
    (EXISTS (
      SELECT 1
      FROM group_members gm
      WHERE gm.group_id = group_members.group_id
      AND gm.user_id = auth.uid()
      AND gm.is_admin = true
    ))
    OR user_id = auth.uid()
  );

-- Add index for better performance
CREATE INDEX IF NOT EXISTS idx_group_members_group_user 
ON group_members(group_id, user_id);

-- Update user profile handling
ALTER TABLE users
ADD COLUMN IF NOT EXISTS email text UNIQUE,
ADD COLUMN IF NOT EXISTS email_verified boolean DEFAULT false,
ADD COLUMN IF NOT EXISTS last_sign_in timestamptz;

-- Drop existing user policies
DROP POLICY IF EXISTS "Users can read all profiles" ON users;
DROP POLICY IF EXISTS "Users can update own profile" ON users;
DROP POLICY IF EXISTS "Users can update their own profile" ON users;

-- Create new user policies with unique names
CREATE POLICY "Public Profile Access"
  ON users
  FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Own Profile Management"
  ON users
  FOR UPDATE
  TO authenticated
  USING (id = auth.uid());