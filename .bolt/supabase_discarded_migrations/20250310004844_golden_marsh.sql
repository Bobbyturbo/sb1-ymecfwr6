/*
  # Create group members table and policies

  1. New Tables
    - `group_members`
      - `id` (uuid, primary key)
      - `group_id` (uuid, foreign key)
      - `user_id` (uuid, foreign key)
      - `is_admin` (boolean)
      - `joined_at` (timestamp)

  2. Security
    - Enable RLS
    - Add policies for reading and managing group members
*/

-- Create group_members table
DO $$ 
BEGIN
  -- Check if the groups table exists, if not create it first
  IF NOT EXISTS (SELECT 1 FROM pg_tables WHERE tablename = 'groups') THEN
    CREATE TABLE groups (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      name text NOT NULL,
      description text,
      is_private boolean DEFAULT false,
      member_count integer DEFAULT 0,
      created_at timestamptz DEFAULT now(),
      updated_at timestamptz DEFAULT now()
    );

    ALTER TABLE groups ENABLE ROW LEVEL SECURITY;
  END IF;

  -- Now create the group_members table
  CREATE TABLE IF NOT EXISTS group_members (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    group_id uuid REFERENCES groups(id) ON DELETE CASCADE,
    user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE,
    is_admin boolean DEFAULT false,
    joined_at timestamptz DEFAULT now(),
    UNIQUE(group_id, user_id)
  );
END $$;

-- Enable RLS
ALTER TABLE group_members ENABLE ROW LEVEL SECURITY;

-- Policy to allow members to read group membership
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

-- Policy to allow group admins to manage members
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