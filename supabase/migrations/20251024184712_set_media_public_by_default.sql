/*
  # Set media items to public by default (excluding journals)

  1. Purpose
    - Allow users to view other users' images and videos when visiting profiles
    - Set existing images and videos to public
    - Keep journals private by default
    - Update default value for future uploads

  2. Changes
    - Update existing image and video records to is_public = true
    - Keep journal records as is_public = false
    - Change column default to true (can be overridden per upload)

  3. Security
    - Journals remain private (is_public = false)
    - Images and videos become public by default
    - Users can still manually set is_public = false if needed
*/

-- Update existing images and videos to be public (excluding journals)
UPDATE media_items 
SET is_public = true 
WHERE type IN ('image', 'video') 
AND is_public = false;

-- Change the default value for is_public to true
ALTER TABLE media_items 
ALTER COLUMN is_public SET DEFAULT true;