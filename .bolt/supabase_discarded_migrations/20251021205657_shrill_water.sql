/*
  # Fix media upload trigger and group member conflicts

  1. Changes
    - Update the ensure_personal_group trigger to handle existing group members gracefully
    - Prevent duplicate key violations when users upload media to groups they're already in

  2. Security
    - Maintains existing RLS policies
    - Preserves group membership integrity
*/

-- Drop and recreate the ensure_personal_group function with proper conflict handling
CREATE OR REPLACE FUNCTION ensure_personal_group()
RETURNS TRIGGER AS $$
BEGIN
  -- Only create/join personal group if group_id is null (personal uploads)
  IF NEW.group_id IS NULL THEN
    -- Try to find existing personal group for this user
    SELECT id INTO NEW.group_id
    FROM groups 
    WHERE creator_id = NEW.user_id 
    AND name = 'Personal'
    LIMIT 1;
    
    -- If no personal group exists, create one
    IF NEW.group_id IS NULL THEN
      INSERT INTO groups (name, description, creator_id, is_private, member_count)
      VALUES ('Personal', 'Personal media collection', NEW.user_id, true, 1)
      RETURNING id INTO NEW.group_id;
      
      -- Add user as admin member of their personal group
      INSERT INTO group_members (group_id, user_id, is_admin)
      VALUES (NEW.group_id, NEW.user_id, true)
      ON CONFLICT (group_id, user_id) DO NOTHING;
    ELSE
      -- Ensure user is a member of their personal group (handle edge cases)
      INSERT INTO group_members (group_id, user_id, is_admin)
      VALUES (NEW.group_id, NEW.user_id, true)
      ON CONFLICT (group_id, user_id) DO NOTHING;
    END IF;
  ELSE
    -- For group uploads, ensure user is a member of the target group
    INSERT INTO group_members (group_id, user_id, is_admin)
    VALUES (NEW.group_id, NEW.user_id, false)
    ON CONFLICT (group_id, user_id) DO NOTHING;
  END IF;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;