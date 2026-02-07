/*
  # Add creator_id to groups table

  1. Changes
    - Add creator_id column to groups table
    - Add foreign key constraint to auth.users
    - Add index on creator_id for performance
*/

-- Add creator_id column
DO $$ 
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'groups' AND column_name = 'creator_id'
  ) THEN
    ALTER TABLE groups ADD COLUMN creator_id uuid REFERENCES auth.users(id) ON DELETE CASCADE;
    CREATE INDEX idx_groups_creator_id ON groups(creator_id);
  END IF;
END $$;