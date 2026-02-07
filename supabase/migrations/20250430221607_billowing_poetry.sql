/*
  # Add Group Invitations System

  1. New Tables
    - `group_invitations`
      - `id` (uuid, primary key)
      - `group_id` (uuid, references groups)
      - `inviter_id` (uuid, references auth.users)
      - `invitee_id` (uuid, references auth.users)
      - `status` (text: pending, accepted, rejected)
      - `created_at` (timestamptz)
      - `updated_at` (timestamptz)
      - `expires_at` (timestamptz)

  2. Changes
    - Make all groups private-only
    - Add automatic member creation on invitation acceptance
*/

-- Create invitations table
CREATE TABLE IF NOT EXISTS group_invitations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  group_id uuid REFERENCES groups(id) ON DELETE CASCADE,
  inviter_id uuid REFERENCES auth.users(id) ON DELETE CASCADE,
  invitee_id uuid REFERENCES auth.users(id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'rejected')),
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  expires_at timestamptz DEFAULT (now() + interval '7 days'),
  UNIQUE(group_id, invitee_id)
);

-- Enable RLS
ALTER TABLE group_invitations ENABLE ROW LEVEL SECURITY;

-- Create policies
CREATE POLICY "invitations_select_policy" ON group_invitations
  FOR SELECT TO authenticated
  USING (
    -- Users can see invitations they've sent or received
    inviter_id = auth.uid() OR
    invitee_id = auth.uid()
  );

CREATE POLICY "invitations_insert_policy" ON group_invitations
  FOR INSERT TO authenticated
  WITH CHECK (
    -- Only group admins can create invitations
    EXISTS (
      SELECT 1 FROM group_members
      WHERE group_id = group_invitations.group_id
      AND user_id = auth.uid()
      AND is_admin = true
    )
  );

CREATE POLICY "invitations_update_policy" ON group_invitations
  FOR UPDATE TO authenticated
  USING (
    -- Only the invitee can update (accept/reject) their invitations
    invitee_id = auth.uid()
  );

-- Create trigger for updated_at
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ language 'plpgsql';

CREATE TRIGGER update_group_invitations_updated_at
  BEFORE UPDATE ON group_invitations
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

-- Add indexes for performance
CREATE INDEX IF NOT EXISTS idx_group_invitations_group ON group_invitations(group_id);
CREATE INDEX IF NOT EXISTS idx_group_invitations_inviter ON group_invitations(inviter_id);
CREATE INDEX IF NOT EXISTS idx_group_invitations_invitee ON group_invitations(invitee_id);
CREATE INDEX IF NOT EXISTS idx_group_invitations_status ON group_invitations(status);

-- Update groups table to enforce private-only groups
-- First, set all existing groups to private
UPDATE groups SET is_private = TRUE WHERE is_private = FALSE;

-- Now, add the check constraint
ALTER TABLE groups ADD CONSTRAINT groups_must_be_private CHECK (is_private = true);

-- Set the default value for new groups
ALTER TABLE groups ALTER COLUMN is_private SET DEFAULT true;

-- Add trigger function to automatically add member when invitation is accepted
CREATE OR REPLACE FUNCTION handle_invitation_acceptance()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.status = 'accepted' AND OLD.status = 'pending' THEN
    -- Add the user as a group member
    INSERT INTO group_members (group_id, user_id, is_admin)
    VALUES (NEW.group_id, NEW.invitee_id, false);
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create trigger for invitation acceptance
CREATE TRIGGER on_invitation_accepted
  AFTER UPDATE ON group_invitations
  FOR EACH ROW
  WHEN (NEW.status = 'accepted' AND OLD.status = 'pending')
  EXECUTE FUNCTION handle_invitation_acceptance();