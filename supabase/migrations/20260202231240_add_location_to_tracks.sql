/*
  # Add location field to tracks table

  1. Changes
    - Add `location` column to `tracks` table to store country/location information for uploaded music

  2. Notes
    - Column is nullable to support existing tracks without location data
    - No RLS changes needed as tracks already have proper security policies
*/

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'tracks' AND column_name = 'location'
  ) THEN
    ALTER TABLE tracks ADD COLUMN location text;
  END IF;
END $$;