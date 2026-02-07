/*
  # Fix invitation acceptance trigger

  1. Database Functions
    - Create proper trigger function to add users to groups when invitation is accepted
    - Handle member count updates
    - Ensure proper error handling

  2. Triggers
    - Create trigger that fires when invitation status changes to 'accepted'
    - Add user to group_members table
    - Update group member count

  3. Security
    - Ensure RLS policies allow the trigger to work properly
*/

-- Drop existing trigger and function if they exist
DROP TRIGGER IF EXISTS on_invitation_accepted ON group_invitations;
DROP FUNCTION IF EXISTS handle_invitation_acceptance();

-- Create the function to handle invitation acceptance
CREATE OR REPLACE FUNCTION handle_invitation_acceptance()
RETURNS TRIGGER AS $$
BEGIN
  -- Only proceed if status changed to 'accepted'
  IF NEW.status = 'accepted' AND (OLD.status IS NULL OR OLD.status != 'accepted') THEN
    -- Check if user is not already a member
    IF NOT EXISTS (
      SELECT 1 FROM group_members 
      WHERE group_id = NEW.group_id AND user_id = NEW.invitee_id
    ) THEN
      -- Add user to group_members
      INSERT INTO group_members (group_id, user_id, is_admin)
      VALUES (NEW.group_id, NEW.invitee_id, false);
      
      -- Update member count
      UPDATE groups 
      SET member_count = member_count + 1 
      WHERE id = NEW.group_id;
    END IF;
  END IF;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Create the trigger
CREATE TRIGGER on_invitation_accepted
  AFTER UPDATE ON group_invitations
  FOR EACH ROW
  EXECUTE FUNCTION handle_invitation_acceptance();

-- Ensure RLS policies allow the trigger to work
-- Temporarily disable RLS for the trigger function
ALTER TABLE group_members DISABLE ROW LEVEL SECURITY;
ALTER TABLE groups DISABLE ROW LEVEL SECURITY;

-- Re-enable RLS with proper policies
ALTER TABLE group_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE groups ENABLE ROW LEVEL SECURITY;

-- Create simple policies that work with triggers
DROP POLICY IF EXISTS "group_members_select_simple" ON group_members;
DROP POLICY IF EXISTS "group_members_insert_simple" ON group_members;
DROP POLICY IF EXISTS "group_members_update_simple" ON group_members;
DROP POLICY IF EXISTS "group_members_delete_simple" ON group_members;

CREATE POLICY "group_members_select_simple" ON group_members
  FOR SELECT TO authenticated
  USING (user_id = auth.uid());

CREATE POLICY "group_members_insert_simple" ON group_members
  FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid());

CREATE POLICY "group_members_update_simple" ON group_members
  FOR UPDATE TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

CREATE POLICY "group_members_delete_simple" ON group_members
  FOR DELETE TO authenticated
  USING (user_id = auth.uid());

-- Groups policies
DROP POLICY IF EXISTS "groups_select_simple" ON groups;
DROP POLICY IF EXISTS "groups_insert_simple" ON groups;
DROP POLICY IF EXISTS "groups_update_simple" ON groups;
DROP POLICY IF EXISTS "groups_delete_simple" ON groups;

CREATE POLICY "groups_select_simple" ON groups
  FOR SELECT TO authenticated
  USING (creator_id = auth.uid());

CREATE POLICY "groups_insert_simple" ON groups
  FOR INSERT TO authenticated
  WITH CHECK (creator_id = auth.uid());

CREATE POLICY "groups_update_simple" ON groups
  FOR UPDATE TO authenticated
  USING (creator_id = auth.uid())
  WITH CHECK (creator_id = auth.uid());

CREATE POLICY "groups_delete_simple" ON groups
  FOR DELETE TO authenticated
  USING (creator_id = auth.uid());