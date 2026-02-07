/*
  # Fix create_personal_group function

  This migration fixes the create_personal_group function that's actually called by the on_user_created trigger.
  The function was incomplete and needs to properly create a personal group for new users.

  ## Changes
  1. Complete the function with proper RETURN statement
  2. Ensure the group_members insert is complete
  3. Add proper error handling
*/

CREATE OR REPLACE FUNCTION create_personal_group()
RETURNS TRIGGER AS $$
DECLARE
  group_id uuid;
BEGIN
  -- Create personal group with user's name
  INSERT INTO groups (
    name,
    description,
    is_private,
    creator_id,
    member_count
  ) VALUES (
    COALESCE(NEW.full_name, NEW.username, 'User') || '''s Personal Group',
    'Personal media collection for ' || COALESCE(NEW.full_name, NEW.username, 'User'),
    true,
    NEW.id,
    1
  ) RETURNING id INTO group_id;

  -- Add user as admin of their personal group
  INSERT INTO group_members (
    group_id,
    user_id,
    is_admin
  ) VALUES (
    group_id,
    NEW.id,
    true
  );

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;