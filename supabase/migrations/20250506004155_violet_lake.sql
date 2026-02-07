-- Make sure RLS is enabled on all tables
ALTER TABLE groups ENABLE ROW LEVEL SECURITY;
ALTER TABLE group_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE media_items ENABLE ROW LEVEL SECURITY;

-- Drop existing policies to avoid conflicts
DROP POLICY IF EXISTS "Users can view groups they belong to" ON groups;
DROP POLICY IF EXISTS "Any user can create groups" ON groups;
DROP POLICY IF EXISTS "Only admins can update groups" ON groups;
DROP POLICY IF EXISTS "Users can see members in their groups" ON group_members;
DROP POLICY IF EXISTS "Admins can add members" ON group_members;
DROP POLICY IF EXISTS "Members can leave or admins can remove members" ON group_members;
DROP POLICY IF EXISTS "Users can view media in their groups" ON media_items;
DROP POLICY IF EXISTS "Users can upload to their groups" ON media_items;
DROP POLICY IF EXISTS "Users can update their own media" ON media_items;
DROP POLICY IF EXISTS "Owner or admin can delete media" ON media_items;

-- GROUPS TABLE POLICIES

-- Users can view groups they belong to
CREATE POLICY "Users can view groups they belong to"
ON groups
FOR SELECT
USING (
  EXISTS (
    SELECT 1 FROM group_members
    WHERE group_id = groups.id
    AND user_id = auth.uid()
  )
);

-- Any authenticated user can create groups
CREATE POLICY "Any user can create groups"
ON groups
FOR INSERT
TO authenticated
WITH CHECK (
  creator_id = auth.uid()
);

-- Only group admins can update group details
CREATE POLICY "Only admins can update groups"
ON groups
FOR UPDATE
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM group_members
    WHERE group_id = groups.id
    AND user_id = auth.uid()
    AND is_admin = true
  )
);

-- GROUP MEMBERS TABLE POLICIES

-- Users can see who is in their groups
CREATE POLICY "Users can see members in their groups"
ON group_members
FOR SELECT
USING (
  EXISTS (
    SELECT 1 FROM group_members AS gm
    WHERE gm.group_id = group_members.group_id
    AND gm.user_id = auth.uid()
  )
);

-- Group admins can add members
CREATE POLICY "Admins can add members"
ON group_members
FOR INSERT
TO authenticated
WITH CHECK (
  EXISTS (
    SELECT 1 FROM group_members
    WHERE group_id = group_members.group_id
    AND user_id = auth.uid()
    AND is_admin = true
  )
  OR 
  -- Self joining (user_id must match auth.uid)
  (user_id = auth.uid())
);

-- Members can leave groups or admins can remove members
CREATE POLICY "Members can leave or admins can remove members"
ON group_members
FOR DELETE
TO authenticated
USING (
  -- Self removal
  user_id = auth.uid()
  OR
  -- Admin removal
  EXISTS (
    SELECT 1 FROM group_members
    WHERE group_id = group_members.group_id
    AND user_id = auth.uid()
    AND is_admin = true
  )
);

-- MEDIA ITEMS TABLE POLICIES

-- Users can view media in their groups
CREATE POLICY "Users can view media in their groups"
ON media_items
FOR SELECT
USING (
  EXISTS (
    SELECT 1 FROM group_members
    WHERE group_id = media_items.group_id
    AND user_id = auth.uid()
  )
);

-- Users can upload media to groups they belong to
CREATE POLICY "Users can upload to their groups"
ON media_items
FOR INSERT
TO authenticated
WITH CHECK (
  -- User must be group member
  EXISTS (
    SELECT 1 FROM group_members
    WHERE group_id = media_items.group_id
    AND user_id = auth.uid()
  )
  -- And they must be the uploader
  AND uploaded_by = auth.uid()
);

-- Users can update their own media metadata
CREATE POLICY "Users can update their own media"
ON media_items
FOR UPDATE
TO authenticated
USING (
  uploaded_by = auth.uid()
);

-- Media owner or admin can delete
CREATE POLICY "Owner or admin can delete media"
ON media_items
FOR DELETE
TO authenticated
USING (
  -- Owner can delete
  uploaded_by = auth.uid()
  OR
  -- Admin can delete
  EXISTS (
    SELECT 1 FROM group_members
    WHERE group_id = media_items.group_id
    AND user_id = auth.uid()
    AND is_admin = true
  )
);

-- Add helpful indexes for better performance
CREATE INDEX IF NOT EXISTS idx_groups_creator ON groups(creator_id);
CREATE INDEX IF NOT EXISTS idx_groups_private ON groups(is_private);
CREATE INDEX IF NOT EXISTS idx_members_user ON group_members(user_id);
CREATE INDEX IF NOT EXISTS idx_members_group ON group_members(group_id);
CREATE INDEX IF NOT EXISTS idx_members_admin ON group_members(group_id, user_id, is_admin);
CREATE INDEX IF NOT EXISTS idx_media_items_user ON media_items(user_id);
CREATE INDEX IF NOT EXISTS idx_media_items_group ON media_items(group_id);
CREATE INDEX IF NOT EXISTS idx_media_items_uploader ON media_items(uploaded_by);

-- Grant necessary permissions
GRANT ALL ON groups TO authenticated;
GRANT ALL ON group_members TO authenticated;
GRANT ALL ON media_items TO authenticated;