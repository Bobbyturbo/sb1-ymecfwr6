-- Configure the videos storage bucket (this we can do)
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'videos',
  'videos',
  true,
  52428800, -- 50MB limit
  ARRAY['video/mp4', 'video/webm', 'video/quicktime', 'video/x-msvideo']
)
ON CONFLICT (id) DO UPDATE SET
  public = true,
  file_size_limit = 52428800,
  allowed_mime_types = ARRAY['video/mp4', 'video/webm', 'video/quicktime', 'video/x-msvideo'];

-- Clean up any conflicting media_items policies
DROP POLICY IF EXISTS "Enable insert for authenticated users only" ON media_items;
DROP POLICY IF EXISTS "Users can upload to their groups" ON media_items;
DROP POLICY IF EXISTS "Users can view media in their groups" ON media_items;
DROP POLICY IF EXISTS "Users can update their own media" ON media_items;
DROP POLICY IF EXISTS "Owner or admin can delete media" ON media_items;
DROP POLICY IF EXISTS "media_select" ON media_items;
DROP POLICY IF EXISTS "media_insert" ON media_items;
DROP POLICY IF EXISTS "media_update" ON media_items;
DROP POLICY IF EXISTS "media_delete" ON media_items;
DROP POLICY IF EXISTS "media_items_authenticated_insert" ON media_items;
DROP POLICY IF EXISTS "media_items_authenticated_select" ON media_items;
DROP POLICY IF EXISTS "media_items_authenticated_update" ON media_items;
DROP POLICY IF EXISTS "media_items_authenticated_delete" ON media_items;

-- Create comprehensive media_items policies
CREATE POLICY "media_items_insert_policy"
ON media_items
FOR INSERT
TO authenticated
WITH CHECK (
  user_id = auth.uid() AND
  (group_id IS NULL OR EXISTS (
    SELECT 1 FROM group_members 
    WHERE group_members.group_id = media_items.group_id 
    AND group_members.user_id = auth.uid()
  ))
);

CREATE POLICY "media_items_select_policy"
ON media_items
FOR SELECT
TO authenticated
USING (
  user_id = auth.uid() OR
  (group_id IS NOT NULL AND EXISTS (
    SELECT 1 FROM group_members 
    WHERE group_members.group_id = media_items.group_id 
    AND group_members.user_id = auth.uid()
  ))
);

CREATE POLICY "media_items_update_policy"
ON media_items
FOR UPDATE
TO authenticated
USING (user_id = auth.uid())
WITH CHECK (user_id = auth.uid());

CREATE POLICY "media_items_delete_policy"
ON media_items
FOR DELETE
TO authenticated
USING (
  user_id = auth.uid() OR
  (group_id IS NOT NULL AND EXISTS (
    SELECT 1 FROM group_members 
    WHERE group_members.group_id = media_items.group_id 
    AND group_members.user_id = auth.uid() 
    AND group_members.is_admin = true
  ))
);

-- Ensure RLS is enabled on media_items
ALTER TABLE media_items ENABLE ROW LEVEL SECURITY;

-- Grant necessary permissions
GRANT ALL ON media_items TO authenticated;
GRANT ALL ON storage.buckets TO authenticated;