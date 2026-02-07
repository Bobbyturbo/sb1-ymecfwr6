/*
  # Prevent Trailing Spaces in Usernames

  1. Changes
    - Add trigger to automatically trim username and full_name on INSERT/UPDATE
    - This prevents "user not found" errors when usernames have trailing spaces

  2. Security
    - No changes to RLS policies
*/

-- Create function to trim spaces
CREATE OR REPLACE FUNCTION trim_user_fields()
RETURNS TRIGGER AS $$
BEGIN
  NEW.username = TRIM(NEW.username);
  IF NEW.full_name IS NOT NULL THEN
    NEW.full_name = TRIM(NEW.full_name);
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Drop trigger if exists
DROP TRIGGER IF EXISTS trim_user_fields_trigger ON users;

-- Create trigger
CREATE TRIGGER trim_user_fields_trigger
  BEFORE INSERT OR UPDATE ON users
  FOR EACH ROW
  EXECUTE FUNCTION trim_user_fields();