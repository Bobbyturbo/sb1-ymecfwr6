/*
  # Increase videos bucket size limit to 1GB

  1. Changes
    - Update the videos storage bucket to allow files up to 1GB (1073741824 bytes)
    - Previously limited to 50MB (52428800 bytes)
  
  2. Rationale
    - Users need to upload larger video files
    - 1GB limit accommodates most user-generated video content
*/

-- Update the videos bucket to allow 1GB files
UPDATE storage.buckets
SET file_size_limit = 1073741824
WHERE id = 'videos';
