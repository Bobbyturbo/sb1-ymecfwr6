/*
  # Allow NULL titles in media_items table

  1. Changes
    - Alter `media_items` table to make `title` column nullable
    - This allows users to upload images without providing a title
  
  2. Notes
    - Images can now be uploaded with or without titles
    - Title can be added or updated later if needed
*/

ALTER TABLE media_items 
ALTER COLUMN title DROP NOT NULL;