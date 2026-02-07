/*
  # Fix incomplete create_personal_group function

  The function was cut off and missing the final values and RETURN statement.
  This migration replaces it with the complete, working version.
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