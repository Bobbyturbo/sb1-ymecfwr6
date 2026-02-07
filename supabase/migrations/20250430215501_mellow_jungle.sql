/*
  # Update Groups Table and Policies

  1. Changes
    - Add creator_id column to groups table
    - Update RLS policies for group creation
    - Add automatic member creation trigger
*/

-- Add creator_id column if it doesn't exist
ALTER TABLE groups
ADD COLUMN IF NOT EXISTS creator_id uuid REFERENCES auth.users(id) ON DELETE CASCADE;

-- Create index for creator_id
CREATE INDEX IF NOT EXISTS idx_groups_creator ON groups(creator_id);

-- Update group policies
DROP POLICY IF EXISTS "groups_select_policy" ON groups;
DROP POLICY IF EXISTS "groups_insert_policy" ON groups;
DROP POLICY IF EXISTS "groups_update_policy" ON groups;
DROP POLICY IF EXISTS "groups_delete_policy" ON groups;

-- Create new policies
CREATE POLICY "groups_select_policy" ON groups
  FOR SELECT TO authenticated
  USING (
    NOT is_private OR
    EXISTS (
      SELECT 1 FROM group_members
      WHERE group_id = id
      AND user_id = auth.uid()
    )
  );

CREATE POLICY "groups_insert_policy" ON groups
  FOR INSERT TO authenticated
  WITH CHECK (
    creator_id = auth.uid()
  );

CREATE POLICY "groups_update_policy" ON groups
  FOR UPDATE TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM group_members
      WHERE group_id = id
      AND user_id = auth.uid()
      AND is_admin = true
    )
  );

CREATE POLICY "groups_delete_policy" ON groups
  FOR DELETE TO authenticated
  USING (
    creator_id = auth.uid()
  );

-- Create trigger function to automatically add creator as admin member
CREATE OR REPLACE FUNCTION add_group_creator_as_admin()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO group_members (group_id, user_id, is_admin)
  VALUES (NEW.id, NEW.creator_id, true);
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create trigger
DROP TRIGGER IF EXISTS group_creator_member ON groups;
CREATE TRIGGER group_creator_member
  AFTER INSERT ON groups
  FOR EACH ROW
  EXECUTE FUNCTION add_group_creator_as_admin();