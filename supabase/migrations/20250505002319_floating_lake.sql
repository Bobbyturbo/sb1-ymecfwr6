-- Drop existing group policies
DROP POLICY IF EXISTS "groups_select" ON groups;
DROP POLICY IF EXISTS "groups_insert" ON groups;
DROP POLICY IF EXISTS "groups_update" ON groups;
DROP POLICY IF EXISTS "groups_delete" ON groups;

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

-- Ensure group creator is added as admin member
CREATE OR REPLACE FUNCTION add_group_creator_as_admin()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO group_members (
    group_id,
    user_id,
    is_admin
  ) VALUES (
    NEW.id,
    NEW.creator_id,
    true
  );
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Recreate trigger
DROP TRIGGER IF EXISTS group_creator_member ON groups;
CREATE TRIGGER group_creator_member
  AFTER INSERT ON groups
  FOR EACH ROW
  EXECUTE FUNCTION add_group_creator_as_admin();

-- Enable RLS
ALTER TABLE groups ENABLE ROW LEVEL SECURITY;

-- Grant necessary permissions
GRANT ALL ON groups TO authenticated;