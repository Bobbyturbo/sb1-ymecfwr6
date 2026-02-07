/*
  # Add is_open field to groups table

  1. Changes
    - Add `is_open` boolean field to groups table (default false)
    - Open groups can be searched and joined by any user
    - Only admins can upload content to open groups
    
  2. Notes
    - Backward compatible: All existing groups will be closed by default
    - This allows users to create public groups that anyone can discover and join
*/

-- Add is_open column to groups table
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'groups' AND column_name = 'is_open'
  ) THEN
    ALTER TABLE groups ADD COLUMN is_open boolean DEFAULT false;
  END IF;
END $$;
