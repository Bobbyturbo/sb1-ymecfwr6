/*
  # Fix Group Policies

  1. Changes
    - Simplify group policies to avoid recursion
    - Fix group member access control
    - Add proper indexes
*/

-- Drop existing problematic policies
DROP POLICY IF EXISTS "groups_select" ON groups;
DROP POLICY IF EXISTS "groups_insert" ON groups;
DROP POLICY IF EXISTS "groups_update" ON groups;
DROP POLICY IF EXISTS "groups_delete" ON groups;
DROP POLICY IF EXISTS "members_select" ON group_members;
DROP POLICY IF EXISTS "members_insert" ON group_members;
DROP POLICY IF EXISTS "members_delete" ON group_members;

-- Create simplified group policies
CREATE POLICY "groups_select" ON groups
  FOR SELECT TO authenticated
  USING (
    creator_id = auth.uid() OR
    NOT is_private OR
    id IN (
      SELECT group_id FROM group_members
      WHERE user_id = auth.uid()
    )
  );

CREATE POLICY "groups_insert" ON groups
  FOR INSERT TO authenticated
  WITH CHECK (creator_id = auth.uid());

CREATE POLICY "groups_update" ON groups
  FOR UPDATE TO authenticated
  USING (creator_id = auth.uid());

CREATE POLICY "groups_delete" ON groups
  FOR DELETE TO authenticated
  USING (creator_id = auth.uid());

-- Create simplified group members policies
CREATE POLICY "members_select" ON group_members
  FOR SELECT TO authenticated
  USING (
    user_id = auth.uid() OR
    group_id IN (
      SELECT id FROM groups
      WHERE NOT is_private OR creator_id = auth.uid()
    )
  );

CREATE POLICY "members_insert" ON group_members
  FOR INSERT TO authenticated
  WITH CHECK (
    group_id IN (
      SELECT id FROM groups
      WHERE creator_id = auth.uid()
    )
  );

CREATE POLICY "members_delete" ON group_members
  FOR DELETE TO authenticated
  USING (
    user_id = auth.uid() OR
    group_id IN (
      SELECT id FROM groups
      WHERE creator_id = auth.uid()
    )
  );

-- Add indexes for better performance
CREATE INDEX IF NOT EXISTS idx_groups_creator ON groups(creator_id);
CREATE INDEX IF NOT EXISTS idx_groups_private ON groups(is_private);
CREATE INDEX IF NOT EXISTS idx_members_user ON group_members(user_id);
CREATE INDEX IF NOT EXISTS idx_members_group ON group_members(group_id);

-- Enable RLS
ALTER TABLE groups ENABLE ROW LEVEL SECURITY;
ALTER TABLE group_members ENABLE ROW LEVEL SECURITY;