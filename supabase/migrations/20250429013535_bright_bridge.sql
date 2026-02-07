/*
  # Fix Storage Policies and RLS

  1. Group Members Policies
    - Update group members policies to use creator_id
    - Fix recursive policy references
    - Simplify policy logic

  2. Users Table Policies
    - Replace existing policies with simpler read/update policies
    - Remove redundant policies

  3. Storage Policies
    - Add secure policies for avatars bucket
    - Add policies for media buckets (images/videos)
    - Fix filename validation logic

  4. Indexes
    - Add missing indexes for performance
*/

-- Fix group_members policies
DROP POLICY IF EXISTS "members_delete_policy" ON group_members;
DROP POLICY IF EXISTS "members_insert_policy" ON group_members;
DROP POLICY IF EXISTS "members_select_policy" ON group_members;

CREATE POLICY "members_delete_policy" ON group_members
  FOR DELETE TO authenticated
  USING (
    user_id = auth.uid() OR 
    EXISTS (
      SELECT 1 FROM groups g
      WHERE g.id = group_members.group_id 
      AND g.creator_id = auth.uid()
    )
  );

CREATE POLICY "members_insert_policy" ON group_members
  FOR INSERT TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM groups g
      WHERE g.id = group_members.group_id 
      AND g.creator_id = auth.uid()
    )
  );

CREATE POLICY "members_select_policy" ON group_members
  FOR SELECT TO authenticated
  USING (
    user_id = auth.uid() OR 
    EXISTS (
      SELECT 1 FROM groups g
      WHERE g.id = group_members.group_id 
      AND NOT g.is_private
    )
  );

-- Update users table RLS policies
DROP POLICY IF EXISTS "Public Profile Access" ON users;
DROP POLICY IF EXISTS "Own Profile Management" ON users;
DROP POLICY IF EXISTS "users_read_policy" ON users;
DROP POLICY IF EXISTS "users_update_policy" ON users;

CREATE POLICY "users_read_policy" ON users
  FOR SELECT TO authenticated
  USING (true);

CREATE POLICY "users_update_policy" ON users
  FOR UPDATE TO authenticated
  USING (id = auth.uid())
  WITH CHECK (id = auth.uid());

-- Add storage policies for avatars bucket
DROP POLICY IF EXISTS "Avatar access" ON storage.objects;
DROP POLICY IF EXISTS "Avatar upload" ON storage.objects;

CREATE POLICY "avatars_select_policy" ON storage.objects
  FOR SELECT TO authenticated
  USING (bucket_id = 'avatars');

CREATE POLICY "avatars_insert_policy" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'avatars' AND
    auth.uid()::text = substring(name from '^[^-]+')
  );

CREATE POLICY "avatars_update_policy" ON storage.objects
  FOR UPDATE TO authenticated
  USING (
    bucket_id = 'avatars' AND
    auth.uid()::text = substring(name from '^[^-]+')
  );

CREATE POLICY "avatars_delete_policy" ON storage.objects
  FOR DELETE TO authenticated
  USING (
    bucket_id = 'avatars' AND
    auth.uid()::text = substring(name from '^[^-]+')
  );

-- Add storage policies for media buckets
CREATE POLICY "media_select_policy" ON storage.objects
  FOR SELECT TO authenticated
  USING (
    bucket_id IN ('images', 'videos') AND
    EXISTS (
      SELECT 1 FROM media_items m
      WHERE m.file_path = storage.filename(name)
    )
  );

CREATE POLICY "media_insert_policy" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (bucket_id IN ('images', 'videos'));

-- Add missing indexes
CREATE INDEX IF NOT EXISTS idx_users_username ON users(username);
CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);
CREATE INDEX IF NOT EXISTS idx_media_items_group_id ON media_items(group_id);
CREATE INDEX IF NOT EXISTS idx_media_items_type ON media_items(type);