/*
  # Increase avatars bucket size limit to 1GB

  1. Changes
    - Update the avatars storage bucket to allow files up to 1GB (1073741824 bytes)
    - This bucket is used for both avatar images and video uploads from group pages
  
  2. Rationale
    - Users need to upload larger video files through the group page
    - 1GB limit accommodates most user-generated video content
*/

-- Update the avatars bucket to allow 1GB files
UPDATE storage.buckets
SET file_size_limit = 1073741824
WHERE id = 'avatars';
