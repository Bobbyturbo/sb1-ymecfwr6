/*
  # Increase Storage Upload Size Limit

  1. Changes
    - Update avatars bucket to support larger file uploads
    - Ensure file_size_limit is properly set to 5GB for Pro plan

  2. Notes
    - This enables uploads up to 5GB for videos and other media
    - Supabase Pro plan supports up to 5GB per file
*/

-- Update avatars bucket with increased size limit (5GB for Pro plan)
UPDATE storage.buckets
SET file_size_limit = 5368709120  -- 5GB in bytes
WHERE id = 'avatars';

-- Also update videos bucket to match
UPDATE storage.buckets
SET file_size_limit = 5368709120  -- 5GB in bytes
WHERE id = 'videos';