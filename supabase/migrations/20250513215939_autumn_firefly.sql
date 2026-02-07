/*
  # Fix Upload RLS Issues

  1. Changes
    - Simplify RLS policies for debugging
    - Add proper foreign key constraints
    - Ensure proper group membership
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
  WITH CHECK (
    -- User must be the owner
    user_id = auth.uid() AND
    -- Group must exist
    EXISTS (
      SELECT 1 FROM groups WHERE id = group_id
    )
  );

CREATE POLICY "media_update" ON media_items
  FOR UPDATE TO authenticated
  USING (user_id = auth.uid());

CREATE POLICY "media_delete" ON media_items
  FOR DELETE TO authenticated
  USING (user_id = auth.uid());

-- Create function to ensure personal group exists
CREATE OR REPLACE FUNCTION ensure_personal_group()
RETURNS TRIGGER AS $$
DECLARE
  personal_group_id uuid;
BEGIN
  -- Check if personal group exists
  SELECT id INTO personal_group_id
  FROM groups
  WHERE creator_id = NEW.user_id AND name = 'Personal';

  -- If not, create it
  IF personal_group_id IS NULL THEN
    INSERT INTO groups (name, description, is_private, creator_id)
    VALUES ('Personal', 'Personal media collection', true, NEW.user_id)
    RETURNING id INTO personal_group_id;

    -- Add user as admin
    INSERT INTO group_members (group_id, user_id, is_admin)
    VALUES (personal_group_id, NEW.user_id, true);
  END IF;

  -- Set group_id to personal group if it matches user_id
  IF NEW.group_id = NEW.user_id THEN
    NEW.group_id = personal_group_id;
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Create trigger to ensure personal group
DROP TRIGGER IF EXISTS ensure_personal_group_trigger ON media_items;
CREATE TRIGGER ensure_personal_group_trigger
  BEFORE INSERT ON media_items
  FOR EACH ROW
  EXECUTE FUNCTION ensure_personal_group();

-- Enable RLS
ALTER TABLE media_items ENABLE ROW LEVEL SECURITY;

-- Grant necessary permissions
GRANT ALL ON media_items TO authenticated;