/*
  # Fix Group Policies Recursion

  1. Changes
    - Remove circular references in policies
    - Simplify access control logic
    - Add proper indexes for performance
*/

-- Drop existing problematic policies
DROP POLICY IF EXISTS "group_select" ON groups;
DROP POLICY IF EXISTS "group_insert" ON groups;
DROP POLICY IF EXISTS "group_update" ON groups;
DROP POLICY IF EXISTS "group_delete" ON groups;
DROP POLICY IF EXISTS "member_select" ON group_members;
DROP POLICY IF EXISTS "member_insert" ON group_members;
DROP POLICY IF EXISTS "member_delete" ON group_members;

-- Create simplified group policies that avoid recursion
CREATE POLICY "groups_access" ON groups
  FOR ALL TO authenticated
  USING (
    -- User is the creator
    creator_id = auth.uid()
    OR
    -- Group is public
    NOT is_private
    OR
    -- User is a direct member
    EXISTS (
      SELECT 1 FROM group_members
      WHERE group_id = id
      AND user_id = auth.uid()
    )
  );

-- Create simplified group members policies
CREATE POLICY "members_access" ON group_members
  FOR ALL TO authenticated
  USING (
    -- User is the member
    user_id = auth.uid()
    OR
    -- User is the group creator
    EXISTS (
      SELECT 1 FROM groups
      WHERE id = group_id
      AND creator_id = auth.uid()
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