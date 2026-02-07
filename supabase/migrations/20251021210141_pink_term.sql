/*
  # Fix personal group creation trigger

  1. Changes
    - Update ensure_personal_group function to handle duplicate key violations
    - Use ON CONFLICT DO NOTHING to prevent errors when group membership already exists

  2. Notes
    - This fixes the "duplicate key value violates unique constraint" error
    - Keeps existing functionality but makes it more robust
*/

-- Update the function to handle conflicts gracefully
CREATE OR REPLACE FUNCTION ensure_personal_group()
RETURNS TRIGGER AS $$
DECLARE
  personal_group_id UUID;
BEGIN
  -- Check if user already has a personal group
  SELECT id INTO personal_group_id
  FROM groups
  WHERE creator_id = NEW.user_id
  AND name = 'Personal'
  LIMIT 1;

  -- If no personal group exists, create one
  IF personal_group_id IS NULL THEN
    INSERT INTO groups (name, description, is_private, creator_id, member_count)
    VALUES ('Personal', 'Personal uploads', true, NEW.user_id, 1)
    RETURNING id INTO personal_group_id;

    -- Add user as admin member (with conflict handling)
    INSERT INTO group_members (group_id, user_id, is_admin)
    VALUES (personal_group_id, NEW.user_id, true)
    ON CONFLICT (group_id, user_id) DO NOTHING;
  END IF;

  -- Set the group_id for the media item
  NEW.group_id := personal_group_id;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;