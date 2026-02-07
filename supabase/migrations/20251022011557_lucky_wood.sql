/*
  # Fix Group Invitations System

  1. Database Functions
    - Create handle_invitation_acceptance function to add users to groups when they accept invitations
    - Create add_group_creator_as_admin function to automatically add group creators as admins

  2. Triggers
    - Add trigger to automatically add accepted users to group_members table
    - Add trigger to automatically add group creators as admins when groups are created

  3. Security
    - Update RLS policies to allow proper invitation flow
    - Ensure functions run with proper security context
*/

-- Create function to handle invitation acceptance
CREATE OR REPLACE FUNCTION handle_invitation_acceptance()
RETURNS TRIGGER
SECURITY DEFINER
SET search_path = public
LANGUAGE plpgsql
AS $$
BEGIN
  -- Add the user to the group_members table when invitation is accepted
  INSERT INTO group_members (group_id, user_id, is_admin)
  VALUES (NEW.group_id, NEW.invitee_id, false);
  
  -- Update group member count
  UPDATE groups 
  SET member_count = member_count + 1 
  WHERE id = NEW.group_id;
  
  RETURN NEW;
END;
$$;

-- Create function to add group creator as admin
CREATE OR REPLACE FUNCTION add_group_creator_as_admin()
RETURNS TRIGGER
SECURITY DEFINER
SET search_path = public
LANGUAGE plpgsql
AS $$
BEGIN
  -- Add the group creator as an admin member
  INSERT INTO group_members (group_id, user_id, is_admin)
  VALUES (NEW.id, NEW.creator_id, true);
  
  RETURN NEW;
END;
$$;

-- Drop existing triggers if they exist
DROP TRIGGER IF EXISTS on_invitation_accepted ON group_invitations;
DROP TRIGGER IF EXISTS group_creator_member ON groups;

-- Create trigger for invitation acceptance
CREATE TRIGGER on_invitation_accepted
  AFTER UPDATE ON group_invitations
  FOR EACH ROW
  WHEN (NEW.status = 'accepted' AND OLD.status = 'pending')
  EXECUTE FUNCTION handle_invitation_acceptance();

-- Create trigger to add group creator as admin
CREATE TRIGGER group_creator_member
  AFTER INSERT ON groups
  FOR EACH ROW
  EXECUTE FUNCTION add_group_creator_as_admin();

-- Update RLS policies for group_members to allow the trigger function to work
DROP POLICY IF EXISTS "group_members_insert_policy" ON group_members;

CREATE POLICY "group_members_insert_policy" ON group_members
  FOR INSERT
  TO authenticated
  WITH CHECK (
    -- Allow group creators/admins to add members
    group_id IN (
      SELECT groups.id 
      FROM groups 
      WHERE groups.creator_id = auth.uid()
    )
    OR
    -- Allow adding yourself if you have an accepted invitation
    (
      user_id = auth.uid() 
      AND EXISTS (
        SELECT 1 
        FROM group_invitations 
        WHERE group_id = group_members.group_id 
        AND invitee_id = auth.uid() 
        AND status = 'accepted'
      )
    )
  );

-- Ensure group_invitations policies allow proper flow
DROP POLICY IF EXISTS "invitations_update_policy" ON group_invitations;

CREATE POLICY "invitations_update_policy" ON group_invitations
  FOR UPDATE
  TO authenticated
  USING (invitee_id = auth.uid())
  WITH CHECK (invitee_id = auth.uid());

-- Grant necessary permissions
GRANT USAGE ON SCHEMA public TO authenticated;
GRANT ALL ON group_invitations TO authenticated;
GRANT ALL ON group_members TO authenticated;
GRANT ALL ON groups TO authenticated;