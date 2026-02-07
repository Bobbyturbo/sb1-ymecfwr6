/*
  # Fix Infinite Recursion in Group Members Policies

  1. Changes
    - Drop existing policies that cause recursion
    - Create simplified policies for group members table
    - Add direct user access policy
*/

-- Drop existing policies that may cause recursion
DROP POLICY IF EXISTS "Users can read their own profile" ON users;
DROP POLICY IF EXISTS "Users can read all profiles" ON users;

-- Create simplified user policies
CREATE POLICY "Users can read all profiles"
  ON users
  FOR SELECT
  TO authenticated
  USING (true);

-- Drop existing group members policies
DROP POLICY IF EXISTS "Users can read public group members" ON group_members;
DROP POLICY IF EXISTS "Members can read their group members" ON group_members;
DROP POLICY IF EXISTS "Admins can manage group members" ON group_members;

-- Create new simplified group members policies
CREATE POLICY "Anyone can read public group members"
  ON group_members
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM groups
      WHERE id = group_members.group_id
      AND NOT is_private
    )
  );

CREATE POLICY "Members can read their own groups"
  ON group_members
  FOR SELECT
  TO authenticated
  USING (
    group_id IN (
      SELECT group_id 
      FROM group_members 
      WHERE user_id = auth.uid()
    )
  );

CREATE POLICY "Admins can manage members"
  ON group_members
  FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM group_members gm
      WHERE gm.group_id = group_members.group_id
      AND gm.user_id = auth.uid()
      AND gm.is_admin = true
    )
  );