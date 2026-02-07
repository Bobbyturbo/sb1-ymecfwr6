/*
  # Simple Group Invitation System

  1. Clean up existing policies and triggers
  2. Create simple, working RLS policies
  3. Add basic invitation trigger
  4. Focus on core functionality: invite users, accept/decline, view shared content
*/

-- Drop existing problematic policies and triggers
DROP POLICY IF EXISTS "group_members_insert_simple" ON group_members;
DROP POLICY IF EXISTS "group_members_select_simple" ON group_members;
DROP POLICY IF EXISTS "group_members_update_simple" ON group_members;
DROP POLICY IF EXISTS "group_members_delete_simple" ON group_members;

DROP TRIGGER IF EXISTS on_invitation_accepted ON group_invitations;
DROP TRIGGER IF EXISTS on_manual_invitation_accepted ON group_invitations;
DROP FUNCTION IF EXISTS handle_invitation_acceptance();
DROP FUNCTION IF EXISTS handle_manual_invitation_acceptance();

-- Simple RLS policies for group_members
CREATE POLICY "Members can view group members" ON group_members
  FOR SELECT TO authenticated
  USING (
    -- Can see members of groups you're in OR groups you created
    group_id IN (
      SELECT id FROM groups WHERE creator_id = auth.uid()
      UNION
      SELECT group_id FROM group_members WHERE user_id = auth.uid()
    )
  );

CREATE POLICY "Group creators can add members" ON group_members
  FOR INSERT TO authenticated
  WITH CHECK (
    -- Only group creators can add members directly
    group_id IN (SELECT id FROM groups WHERE creator_id = auth.uid())
  );

CREATE POLICY "Group creators can remove members" ON group_members
  FOR DELETE TO authenticated
  USING (
    group_id IN (SELECT id FROM groups WHERE creator_id = auth.uid())
  );

-- Simple invitation acceptance function
CREATE OR REPLACE FUNCTION handle_invitation_acceptance()
RETURNS TRIGGER
SECURITY DEFINER
SET search_path = public
LANGUAGE plpgsql
AS $$
BEGIN
  -- Only process when status changes from pending to accepted
  IF OLD.status = 'pending' AND NEW.status = 'accepted' THEN
    -- Add user to group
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

-- Create trigger for invitation acceptance
CREATE TRIGGER on_invitation_accepted
  AFTER UPDATE ON group_invitations
  FOR EACH ROW
  EXECUTE FUNCTION handle_invitation_acceptance();

-- Simple RLS policies for group_invitations
DROP POLICY IF EXISTS "invitations_insert_policy" ON group_invitations;
DROP POLICY IF EXISTS "invitations_select_policy" ON group_invitations;
DROP POLICY IF EXISTS "invitations_update_policy" ON group_invitations;

CREATE POLICY "Group creators can send invitations" ON group_invitations
  FOR INSERT TO authenticated
  WITH CHECK (
    group_id IN (SELECT id FROM groups WHERE creator_id = auth.uid())
  );

CREATE POLICY "Users can view their invitations" ON group_invitations
  FOR SELECT TO authenticated
  USING (
    invitee_id = auth.uid() OR 
    group_id IN (SELECT id FROM groups WHERE creator_id = auth.uid())
  );

CREATE POLICY "Users can respond to invitations" ON group_invitations
  FOR UPDATE TO authenticated
  USING (invitee_id = auth.uid())
  WITH CHECK (invitee_id = auth.uid());