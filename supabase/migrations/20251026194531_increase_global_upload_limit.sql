/*
  # Increase Global Upload Size Limit for Large Files
  
  1. Changes
    - Configure storage to accept uploads up to 5GB
    - Update storage objects size constraints
  
  2. Notes
    - Required for uploading large video files (200MB+)
    - Supabase Pro plan supports up to 5GB per file
*/

-- Ensure the avatars bucket accepts large files
UPDATE storage.buckets 
SET file_size_limit = 5368709120
WHERE name = 'avatars';

-- Ensure the videos bucket accepts large files  
UPDATE storage.buckets 
SET file_size_limit = 5368709120
WHERE name = 'videos';

-- Check if there are any constraints on storage.objects that might limit file size
-- and drop them if they exist
DO $$
BEGIN
  -- Try to drop constraint if it exists
  IF EXISTS (
    SELECT 1 FROM pg_constraint 
    WHERE conname = 'objects_size_check'
  ) THEN
    ALTER TABLE storage.objects DROP CONSTRAINT objects_size_check;
  END IF;
END $$;