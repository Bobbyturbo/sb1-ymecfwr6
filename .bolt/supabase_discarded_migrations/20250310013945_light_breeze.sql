/*
  # Create base schema

  1. Functions
    - Create updated_at trigger function if it doesn't exist

  2. New Tables
    - `groups`
      - `id` (uuid, primary key)
      - `name` (text)
      - `description` (text, nullable)
      - `is_private` (boolean)
      - `member_count` (integer)
      - `created_at` (timestamp)
      - `updated_at` (timestamp)

    - `group_members`
      - `id` (uuid, primary key)
      - `group_id` (uuid, references groups)
      - `user_id` (uuid, references auth.users)
      - `is_admin` (boolean)
      - `joined_at` (timestamp)

  3. Security
    - Enable RLS on all tables
    - Add policies for groups and group members
*/

-- Create updated_at trigger function if it doesn't exist
DO $$ 
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_proc WHERE proname = 'update_updated_at_column') THEN
    CREATE FUNCTION update_updated_at_column()
    RETURNS TRIGGER AS $$
    BEGIN
      NEW.updated_at = now();
      RETURN NEW;
    END;
    $$ language 'plpgsql';
  END IF;
END $$;

-- Create groups table
CREATE TABLE IF NOT EXISTS groups (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  description text,
  is_private boolean DEFAULT false,
  member_count integer DEFAULT 0,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Create group_members table
CREATE TABLE IF NOT EXISTS group_members (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  group_id uuid REFERENCES groups(id) ON DELETE CASCADE,
  user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE,
  is_admin boolean DEFAULT false,
  joined_at timestamptz DEFAULT now(),
  UNIQUE(group_id, user_id)
);

-- Enable RLS
ALTER TABLE groups ENABLE ROW LEVEL SECURITY;
ALTER TABLE group_members ENABLE ROW LEVEL SECURITY;

-- Create trigger for groups updated_at if it doesn't exist
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 
    FROM pg_trigger 
    WHERE tgname = 'update_groups_updated_at'
  ) THEN
    CREATE TRIGGER update_groups_updated_at
      BEFORE UPDATE ON groups
      FOR EACH ROW
      EXECUTE FUNCTION update_updated_at_column();
  END IF;
END $$;

-- Drop existing policies if they exist and recreate them
DO $$
BEGIN
  -- Groups policies
  DROP POLICY IF EXISTS "Users can read public groups" ON groups;
  DROP POLICY IF EXISTS "Members can read their private groups" ON groups;
  
  -- Group members policies
  DROP POLICY IF EXISTS "Members can read group membership" ON group_members;
  DROP POLICY IF EXISTS "Admins can manage group members" ON group_members;
END $$;

-- Create groups policies
CREATE POLICY "Users can read public groups"
  ON groups
  FOR SELECT
  TO authenticated
  USING (NOT is_private);

CREATE POLICY "Members can read their private groups"
  ON groups
  FOR SELECT
  TO authenticated
  USING (
    is_private AND (
      id IN (
        SELECT group_id 
        FROM group_members 
        WHERE user_id = auth.uid()
      )
    )
  );

-- Create group members policies
CREATE POLICY "Members can read group membership"
  ON group_members
  FOR SELECT
  TO authenticated
  USING (
    group_id IN (
      SELECT id 
      FROM groups 
      WHERE NOT is_private OR 
      id IN (
        SELECT group_id 
        FROM group_members 
        WHERE user_id = auth.uid()
      )
    )
  );

CREATE POLICY "Admins can manage group members"
  ON group_members
  FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 
      FROM group_members 
      WHERE group_id = group_members.group_id 
      AND user_id = auth.uid() 
      AND is_admin = true
    )
  );