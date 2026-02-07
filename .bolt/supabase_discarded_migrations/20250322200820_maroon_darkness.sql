/*
  # Rollback Checkpoint - Current Schema State

  This migration serves as a checkpoint of the current database schema.
  It includes all tables, policies, and triggers in their current state.

  1. Tables
    - groups
    - group_members
    - users
    - media_items
    - tracks

  2. Security
    - RLS policies for all tables
    - Triggers for updated_at timestamps
*/

-- Ensure all tables exist with current schema
CREATE TABLE IF NOT EXISTS groups (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  description text,
  is_private boolean DEFAULT false,
  member_count integer DEFAULT 0,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

CREATE TABLE IF NOT EXISTS group_members (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  group_id uuid REFERENCES groups(id) ON DELETE CASCADE,
  user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE,
  is_admin boolean DEFAULT false,
  joined_at timestamptz DEFAULT now(),
  UNIQUE(group_id, user_id)
);

CREATE TABLE IF NOT EXISTS users (
  id uuid PRIMARY KEY DEFAULT auth.uid(),
  username text UNIQUE NOT NULL,
  full_name text,
  avatar_url text,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

CREATE TABLE IF NOT EXISTS media_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  type text NOT NULL CHECK (type IN ('image', 'video')),
  url text NOT NULL,
  thumbnail_url text,
  duration text,
  location text,
  user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  group_id uuid REFERENCES groups(id) ON DELETE CASCADE NOT NULL,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

CREATE TABLE IF NOT EXISTS tracks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  artist text NOT NULL,
  cover_url text,
  audio_url text NOT NULL,
  duration text NOT NULL,
  user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  group_id uuid REFERENCES groups(id) ON DELETE CASCADE NOT NULL,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Enable RLS on all tables
ALTER TABLE groups ENABLE ROW LEVEL SECURITY;
ALTER TABLE group_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE media_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE tracks ENABLE ROW LEVEL SECURITY;

-- Ensure updated_at trigger function exists
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ language 'plpgsql';

-- Create triggers for updated_at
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

  IF NOT EXISTS (
    SELECT 1 
    FROM pg_trigger 
    WHERE tgname = 'update_users_updated_at'
  ) THEN
    CREATE TRIGGER update_users_updated_at
      BEFORE UPDATE ON users
      FOR EACH ROW
      EXECUTE FUNCTION update_updated_at_column();
  END IF;

  IF NOT EXISTS (
    SELECT 1 
    FROM pg_trigger 
    WHERE tgname = 'update_media_items_updated_at'
  ) THEN
    CREATE TRIGGER update_media_items_updated_at
      BEFORE UPDATE ON media_items
      FOR EACH ROW
      EXECUTE FUNCTION update_updated_at_column();
  END IF;

  IF NOT EXISTS (
    SELECT 1 
    FROM pg_trigger 
    WHERE tgname = 'update_tracks_updated_at'
  ) THEN
    CREATE TRIGGER update_tracks_updated_at
      BEFORE UPDATE ON tracks
      FOR EACH ROW
      EXECUTE FUNCTION update_updated_at_column();
  END IF;
END $$;

-- Recreate all RLS policies

-- Groups policies
DO $$ 
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies 
    WHERE policyname = 'Users can read public groups'
  ) THEN
    CREATE POLICY "Users can read public groups"
      ON groups
      FOR SELECT
      TO authenticated
      USING (NOT is_private);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies 
    WHERE policyname = 'Members can read their private groups'
  ) THEN
    CREATE POLICY "Members can read their private groups"
      ON groups
      FOR SELECT
      TO authenticated
      USING (
        is_private AND EXISTS (
          SELECT 1 FROM group_members
          WHERE group_members.group_id = id
          AND group_members.user_id = auth.uid()
        )
      );
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies 
    WHERE policyname = 'Admins can update groups'
  ) THEN
    CREATE POLICY "Admins can update groups"
      ON groups
      FOR UPDATE
      TO authenticated
      USING (
        EXISTS (
          SELECT 1 FROM group_members
          WHERE group_members.group_id = id
          AND group_members.user_id = auth.uid()
          AND group_members.is_admin = true
        )
      )
      WITH CHECK (
        EXISTS (
          SELECT 1 FROM group_members
          WHERE group_members.group_id = id
          AND group_members.user_id = auth.uid()
          AND group_members.is_admin = true
        )
      );
  END IF;
END $$;

-- Group members policies
DO $$ 
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies 
    WHERE policyname = 'Members can read group membership'
  ) THEN
    CREATE POLICY "Members can read group membership"
      ON group_members
      FOR SELECT
      TO authenticated
      USING (
        group_id IN (
          SELECT id FROM groups
          WHERE NOT is_private
          OR id IN (
            SELECT group_id FROM group_members
            WHERE user_id = auth.uid()
          )
        )
      );
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies 
    WHERE policyname = 'Admins can manage group members'
  ) THEN
    CREATE POLICY "Admins can manage group members"
      ON group_members
      FOR ALL
      TO authenticated
      USING (
        EXISTS (
          SELECT 1 FROM group_members
          WHERE group_members.group_id = group_id
          AND group_members.user_id = auth.uid()
          AND group_members.is_admin = true
        )
      );
  END IF;
END $$;

-- Users policies
DO $$ 
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies 
    WHERE policyname = 'Users can read all profiles'
  ) THEN
    CREATE POLICY "Users can read all profiles"
      ON users
      FOR SELECT
      TO authenticated
      USING (true);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies 
    WHERE policyname = 'Users can update own profile'
  ) THEN
    CREATE POLICY "Users can update own profile"
      ON users
      FOR UPDATE
      TO authenticated
      USING (auth.uid() = id);
  END IF;
END $$;

-- Media items policies
DO $$ 
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies 
    WHERE policyname = 'Users can read media in their groups'
  ) THEN
    CREATE POLICY "Users can read media in their groups"
      ON media_items
      FOR SELECT
      TO authenticated
      USING (
        group_id IN (
          SELECT group_id 
          FROM group_members 
          WHERE user_id = auth.uid()
        )
      );
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies 
    WHERE policyname = 'Users can insert media in their groups'
  ) THEN
    CREATE POLICY "Users can insert media in their groups"
      ON media_items
      FOR INSERT
      TO authenticated
      WITH CHECK (
        group_id IN (
          SELECT group_id 
          FROM group_members 
          WHERE user_id = auth.uid()
        )
      );
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies 
    WHERE policyname = 'Users can update own media'
  ) THEN
    CREATE POLICY "Users can update own media"
      ON media_items
      FOR UPDATE
      TO authenticated
      USING (user_id = auth.uid());
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies 
    WHERE policyname = 'Users can delete own media'
  ) THEN
    CREATE POLICY "Users can delete own media"
      ON media_items
      FOR DELETE
      TO authenticated
      USING (user_id = auth.uid());
  END IF;
END $$;

-- Tracks policies
DO $$ 
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies 
    WHERE policyname = 'Users can read tracks in their groups'
  ) THEN
    CREATE POLICY "Users can read tracks in their groups"
      ON tracks
      FOR SELECT
      TO authenticated
      USING (
        group_id IN (
          SELECT group_id 
          FROM group_members 
          WHERE user_id = auth.uid()
        )
      );
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies 
    WHERE policyname = 'Users can insert tracks in their groups'
  ) THEN
    CREATE POLICY "Users can insert tracks in their groups"
      ON tracks
      FOR INSERT
      TO authenticated
      WITH CHECK (
        group_id IN (
          SELECT group_id 
          FROM group_members 
          WHERE user_id = auth.uid()
        )
      );
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies 
    WHERE policyname = 'Users can update own tracks'
  ) THEN
    CREATE POLICY "Users can update own tracks"
      ON tracks
      FOR UPDATE
      TO authenticated
      USING (user_id = auth.uid());
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies 
    WHERE policyname = 'Users can delete own tracks'
  ) THEN
    CREATE POLICY "Users can delete own tracks"
      ON tracks
      FOR DELETE
      TO authenticated
      USING (user_id = auth.uid());
  END IF;
END $$;