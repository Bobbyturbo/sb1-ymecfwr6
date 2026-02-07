/*
  # Add trigger for promotion notifications

  1. Changes
    - Create function to send notification when member is promoted
    - Create trigger on group_members table for is_admin updates
    - Notification includes group name and promotion message

  2. Behavior
    - Trigger fires only when is_admin changes from false to true
    - Creates notification for the promoted user
    - Does not fire for initial admin assignments (group creator)
*/

-- Function to create promotion notification
CREATE OR REPLACE FUNCTION notify_member_promotion()
RETURNS TRIGGER AS $$
DECLARE
  group_name text;
BEGIN
  -- Only create notification if is_admin changed from false to true
  IF OLD.is_admin = false AND NEW.is_admin = true THEN
    -- Get group name
    SELECT name INTO group_name
    FROM groups
    WHERE id = NEW.group_id;
    
    -- Create notification
    INSERT INTO notifications (user_id, type, title, message, related_id)
    VALUES (
      NEW.user_id,
      'promotion',
      'You''re now an admin!',
      'You have been promoted to admin in ' || COALESCE(group_name, 'a group'),
      NEW.group_id
    );
  END IF;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Drop trigger if exists
DROP TRIGGER IF EXISTS on_member_promoted ON group_members;

-- Create trigger
CREATE TRIGGER on_member_promoted
  AFTER UPDATE OF is_admin ON group_members
  FOR EACH ROW
  EXECUTE FUNCTION notify_member_promotion();