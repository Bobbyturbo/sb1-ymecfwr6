/*
  # Fix Personal Group Creation

  1. Changes
    - Add function to create personal group on user creation
    - Ensure personal group exists for existing users
*/

-- Create function to create personal group
CREATE OR REPLACE FUNCTION create_personal_group()
RETURNS TRIGGER AS $$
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
BEGIN
  FOR user_record IN SELECT id FROM users WHERE NOT EXISTS (
    SELECT 1 FROM groups WHERE creator_id = users.id AND name = 'Personal'
  ) LOOP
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
    );
  END LOOP;
END $$;