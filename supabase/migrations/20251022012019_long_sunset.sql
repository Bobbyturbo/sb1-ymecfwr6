/*
  # Fix automatic invitation acceptance issue

  1. Database Changes
    - Remove the automatic trigger that adds users to groups immediately
    - Ensure invitations stay pending until manually accepted
    - Fix RLS policies to show notifications properly

  2. Security
    - Keep RLS enabled on all tables
    - Only allow manual acceptance of invitations
*/

-- Drop the problematic trigger that auto-accepts invitations
DROP TRIGGER IF EXISTS on_invitation_accepted ON group_invitations;

-- Drop the function that was auto-adding users
DROP FUNCTION IF EXISTS handle_invitation_acceptance();

-- Create a new function that only runs when invitation is manually accepted
CREATE OR REPLACE FUNCTION handle_manual_invitation_acceptance()
RETURNS TRIGGER
SECURITY DEFINER
SET search_path = public
LANGUAGE plpgsql
AS $$
BEGIN
  -- Only proceed if status changed from pending to accepted
  IF OLD.status = 'pending' AND NEW.status = 'accepted' THEN
    -- Add user to group_members
    INSERT INTO group_members (group_id, user_id, is_admin)
    VALUES (NEW.group_id, NEW.invitee_id, false);
    
    -- Update group member count
    UPDATE groups 
    SET member_count = member_count + 1 
    WHERE id = NEW.group_id;
  END IF;
  
  RETURN NEW;
END;
$$;

-- Create trigger that only fires on manual status updates
CREATE TRIGGER on_manual_invitation_accepted
  AFTER UPDATE ON group_invitations
  FOR EACH ROW
  WHEN (OLD.status = 'pending' AND NEW.status = 'accepted')
  EXECUTE FUNCTION handle_manual_invitation_acceptance();

-- Fix RLS policy for group_invitations SELECT to ensure invited users can see their invitations
DROP POLICY IF EXISTS "invitations_select_policy" ON group_invitations;
CREATE POLICY "invitations_select_policy" ON group_invitations
  FOR SELECT
  TO authenticated
  USING (
    inviter_id = auth.uid() OR 
    invitee_id = auth.uid()
  );

-- Ensure group_invitations INSERT policy only allows group admins to create invitations
DROP POLICY IF EXISTS "invitations_insert_policy" ON group_invitations;
CREATE POLICY "invitations_insert_policy" ON group_invitations
  FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM group_members 
      WHERE group_id = group_invitations.group_id 
      AND user_id = auth.uid() 
      AND is_admin = true
    )
  );

-- Ensure group_invitations UPDATE policy only allows invitees to update their own invitations
DROP POLICY IF EXISTS "invitations_update_policy" ON group_invitations;
CREATE POLICY "invitations_update_policy" ON group_invitations
  FOR UPDATE
  TO authenticated
  USING (invitee_id = auth.uid())
  WITH CHECK (invitee_id = auth.uid());

-- Fix group_members INSERT policy to allow the trigger function to work
DROP POLICY IF EXISTS "group_members_insert_policy" ON group_members;
CREATE POLICY "group_members_insert_policy" ON group_members
  FOR INSERT
  TO authenticated
  WITH CHECK (
    -- Allow group creators/admins to add members directly
    (group_id IN (
      SELECT groups.id FROM groups 
      WHERE groups.creator_id = auth.uid()
    )) OR
    -- Allow if there's an accepted invitation (for trigger function)
    (EXISTS (
      SELECT 1 FROM group_invitations 
      WHERE group_id = group_members.group_id 
      AND invitee_id = group_members.user_id 
      AND status = 'accepted'
    ))
  );