/*
  # Add album_id to media_items for grouping multiple images

  1. Changes
    - Add `album_id` column to `media_items` table (nullable UUID)
    - Images uploaded together will share the same album_id
    - Single images will have null album_id
  
  2. Notes
    - No RLS changes needed - inherits user_id permissions
    - album_id is nullable to support existing single images
*/

-- Add album_id column to media_items
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'media_items' AND column_name = 'album_id'
  ) THEN
    ALTER TABLE media_items ADD COLUMN album_id uuid;
  END IF;
END $$;

-- Add index for faster album queries
CREATE INDEX IF NOT EXISTS idx_media_items_album_id ON media_items(album_id) WHERE album_id IS NOT NULL;
