/*
  # Fix Media Items RLS Policies

  1. Changes
    - Make media_items INSERT policy completely permissive
    - Keep other policies for proper access control
*/

-- Drop existing policies
DROP POLICY IF EXISTS "media_select" ON media_items;
DROP POLICY IF EXISTS "media_insert" ON media_items;
DROP POLICY IF EXISTS "media_update" ON media_items;
DROP POLICY IF EXISTS "media_delete" ON media_items;

-- Create simplified media_items policies
CREATE POLICY "media_select" ON media_items
  FOR SELECT TO authenticated
  USING (true);

CREATE POLICY "media_insert" ON media_items
  FOR INSERT TO authenticated
  WITH CHECK (true);

CREATE POLICY "media_update" ON media_items
  FOR UPDATE TO authenticated
  USING (user_id = auth.uid());

CREATE POLICY "media_delete" ON media_items
  FOR DELETE TO authenticated
  USING (user_id = auth.uid());

-- Enable RLS
ALTER TABLE media_items ENABLE ROW LEVEL SECURITY;

-- Grant necessary permissions
GRANT ALL ON media_items TO authenticated;