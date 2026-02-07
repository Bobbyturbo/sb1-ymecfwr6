/*
  # Fix invitation acceptance to properly add users to groups

  1. Database Functions
    - Create function to handle invitation acceptance
    - Ensure proper group membership creation
    - Update group member counts

  2. Triggers
    - Trigger on invitation status update
    - Automatically add user to group on acceptance

  3. Policies
    - Ensure users can see groups they're members of
    - Update group selection policies
*/

-- Create function to handle invitation acceptance
CREATE OR REPLACE FUNCTION handle_invitation_acceptance()
RETURNS TRIGGER AS $$
BEGIN
  -- Only process if status changed to 'accepted'
  IF NEW.status = 'accepted' AND OLD.status = 'pending' THEN
    -- Add user to group_members
    INSERT INTO group_members (group_id, user_id, is_admin, joined_at)
    VALUES (NEW.group_id, NEW.invitee_id, false, now())
    ON CONFLICT (group_id, user_id) DO NOTHING;
    
    -- Update group member count
    UPDATE groups 
    SET member_count = member_count + 1,
        updated_at = now()
    WHERE id = NEW.group_id;
  END IF;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Create trigger for invitation acceptance
DROP TRIGGER IF EXISTS on_invitation_accepted ON group_invitations;
CREATE TRIGGER on_invitation_accepted
  AFTER UPDATE ON group_invitations
  FOR EACH ROW
  EXECUTE FUNCTION handle_invitation_acceptance();

-- Ensure group_members policies allow users to see their memberships
DROP POLICY IF EXISTS "group_members_select_simple" ON group_members;
CREATE POLICY "group_members_select_simple"
  ON group_members
  FOR SELECT
  TO authenticated
  USING (user_id = auth.uid());

-- Ensure groups policy allows users to see groups they're members of
DROP POLICY IF EXISTS "groups_select_simple" ON groups;
CREATE POLICY "groups_select_simple"
  ON groups
  FOR SELECT
  TO authenticated
  USING (
    creator_id = auth.uid() OR
    id IN (
      SELECT group_id 
      FROM group_members 
      WHERE user_id = auth.uid()
    )
  );