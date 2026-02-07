/*
  # Fix Personal Groups Setup

  1. Changes
    - Create personal group function and trigger
    - Create personal groups for existing users
    - Add proper group membership
*/

-- Create function to create personal group
CREATE OR REPLACE FUNCTION create_personal_group()
RETURNS TRIGGER AS $$
DECLARE
  group_id uuid;
BEGIN
  -- Create personal group
  INSERT INTO groups (
    name,
    description,
    is_private,
    creator_id
  ) VALUES (
    'Personal',
    'Personal media collection',
    true,
    NEW.id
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

-- Create trigger for personal group creation
DROP TRIGGER IF EXISTS on_user_created ON users;
CREATE TRIGGER on_user_created
  AFTER INSERT ON users
  FOR EACH ROW
  EXECUTE FUNCTION create_personal_group();

-- Create personal groups for existing users
DO $$
DECLARE
  user_record RECORD;
  group_id uuid;
BEGIN
  FOR user_record IN SELECT id FROM users WHERE NOT EXISTS (
    SELECT 1 FROM groups WHERE creator_id = users.id AND name = 'Personal'
  ) LOOP
    -- Create personal group
    INSERT INTO groups (
      name,
      description,
      is_private,
      creator_id
    ) VALUES (
      'Personal',
      'Personal media collection',
      true,
      user_record.id
    ) RETURNING id INTO group_id;

    -- Add user as admin
    INSERT INTO group_members (
      group_id,
      user_id,
      is_admin
    ) VALUES (
      group_id,
      user_record.id,
      true
    );
  END LOOP;
END $$;