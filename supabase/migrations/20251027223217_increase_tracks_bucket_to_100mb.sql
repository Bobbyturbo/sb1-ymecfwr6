/*
  # Increase tracks bucket file size limit to 100MB

  1. Changes
    - Update tracks bucket file_size_limit from 52428800 (50MB) to 104857600 (100MB)
    - This allows users to upload larger audio files
  
  2. Notes
    - No changes to security policies
    - Only affects file size limit for music uploads
*/

-- Update the tracks bucket to allow 100MB files
UPDATE storage.buckets 
SET file_size_limit = 104857600  -- 100MB in bytes
WHERE id = 'tracks';
