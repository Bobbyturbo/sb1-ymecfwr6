/*
  # Add missing foreign key constraints for group invitations

  1. Foreign Key Constraints
    - Add foreign key constraint on `inviter_id` referencing `auth.users(id)`
    - Add foreign key constraint on `invitee_id` referencing `auth.users(id)`
    - These constraints are needed for Supabase to properly resolve table relationships in queries

  2. Security
    - Constraints ensure data integrity
    - Enable proper JOIN operations in PostgREST queries
*/

-- Add foreign key constraint for inviter_id if it doesn't exist
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.table_constraints 
    WHERE constraint_name = 'group_invitations_inviter_id_fkey'
    AND table_name = 'group_invitations'
  ) THEN
    ALTER TABLE group_invitations 
    ADD CONSTRAINT group_invitations_inviter_id_fkey 
    FOREIGN KEY (inviter_id) REFERENCES auth.users(id) ON DELETE CASCADE;
  END IF;
END $$;

-- Add foreign key constraint for invitee_id if it doesn't exist
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.table_constraints 
    WHERE constraint_name = 'group_invitations_invitee_id_fkey'
    AND table_name = 'group_invitations'
  ) THEN
    ALTER TABLE group_invitations 
    ADD CONSTRAINT group_invitations_invitee_id_fkey 
    FOREIGN KEY (invitee_id) REFERENCES auth.users(id) ON DELETE CASCADE;
  END IF;
END $$;