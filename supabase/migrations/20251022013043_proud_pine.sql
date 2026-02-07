/*
  # Fix invitation notification flow

  1. Database Functions
    - Remove auto-accept trigger that adds users immediately
    - Create proper manual acceptance trigger
    - Ensure invitations stay pending until user action

  2. Security
    - Update RLS policies to support invitation flow
    - Allow invited users to see their invitations
    - Allow manual acceptance to add group members

  3. Triggers
    - Only add users to groups when they manually accept
    - Remove any automatic membership creation
*/

-- Drop existing problematic triggers
DROP TRIGGER IF EXISTS on_invitation_created ON group_invitations;
DROP TRIGGER IF EXISTS on_invitation_accepted ON group_invitations;
DROP TRIGGER IF EXISTS on_manual_invitation_accepted ON group_invitations;

-- Drop existing functions
DROP FUNCTION IF EXISTS handle_invitation_acceptance();
DROP FUNCTION IF EXISTS handle_manual_invitation_acceptance();

-- Create function to handle manual invitation acceptance
CREATE OR REPLACE FUNCTION handle_manual_invitation_acceptance()
RETURNS TRIGGER
SECURITY DEFINER
SET search_path = public
LANGUAGE plpgsql
AS $$
BEGIN
  -- Only proceed if invitation was accepted (status changed from pending to accepted)
  IF OLD.status = 'pending' AND NEW.status = 'accepted' THEN
    -- Add user to group members
    INSERT INTO group_members (group_id, user_id, is_admin)
    VALUES (NEW.group_id, NEW.invitee_id, false)
    ON CONFLICT (group_id, user_id) DO NOTHING;
    
    -- Update group member count
    UPDATE groups 
    SET member_count = member_count + 1 
    WHERE id = NEW.group_id;
    
    -- Log the action
    RAISE NOTICE 'User % added to group % via invitation acceptance', NEW.invitee_id, NEW.group_id;
  END IF;
  
  RETURN NEW;
END;
$$;

-- Create trigger for manual invitation acceptance only
CREATE TRIGGER on_manual_invitation_accepted
  AFTER UPDATE ON group_invitations
  FOR EACH ROW
  WHEN (OLD.status = 'pending' AND NEW.status = 'accepted')
  EXECUTE FUNCTION handle_manual_invitation_acceptance();

-- Update RLS policies to ensure proper access

-- Allow invited users to see their invitations
DROP POLICY IF EXISTS "invitations_select_policy" ON group_invitations;
CREATE POLICY "invitations_select_policy" ON group_invitations
  FOR SELECT USING (
    inviter_id = auth.uid() OR 
    invitee_id = auth.uid()
  );

-- Allow invited users to update their invitation status
DROP POLICY IF EXISTS "invitations_update_policy" ON group_invitations;
CREATE POLICY "invitations_update_policy" ON group_invitations
  FOR UPDATE USING (invitee_id = auth.uid())
  WITH CHECK (invitee_id = auth.uid());

-- Allow group admins to create invitations
DROP POLICY IF EXISTS "invitations_insert_policy" ON group_invitations;
CREATE POLICY "invitations_insert_policy" ON group_invitations
  FOR INSERT WITH CHECK (
    EXISTS (
      SELECT 1 FROM group_members 
      WHERE group_id = group_invitations.group_id 
      AND user_id = auth.uid() 
      AND is_admin = true
    )
  );

-- Ensure group_members policies allow the trigger function to insert
DROP POLICY IF EXISTS "group_members_insert_policy" ON group_members;
CREATE POLICY "group_members_insert_policy" ON group_members
  FOR INSERT WITH CHECK (
    -- Allow group creators/admins to add members directly
    group_id IN (
      SELECT groups.id FROM groups 
      WHERE groups.creator_id = auth.uid()
    ) OR
    group_id IN (
      SELECT gm.group_id FROM group_members gm 
      WHERE gm.user_id = auth.uid() AND gm.is_admin = true
    ) OR
    -- Allow the trigger function to add members when invitations are accepted
    EXISTS (
      SELECT 1 FROM group_invitations gi 
      WHERE gi.group_id = group_members.group_id 
      AND gi.invitee_id = group_members.user_id 
      AND gi.status = 'accepted'
    )
  );

-- Grant necessary permissions
GRANT EXECUTE ON FUNCTION handle_manual_invitation_acceptance() TO authenticated;
GRANT EXECUTE ON FUNCTION handle_manual_invitation_acceptance() TO service_role;