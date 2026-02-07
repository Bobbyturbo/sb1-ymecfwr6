/*
  # Add Country Field to Media and Tracks

  1. Changes
    - Add `country` column to `media_items` table
    - Add `country` column to `tracks` table
    - Both columns will store the standardized country name for map display
    - The existing `location` field will keep the user's original input (city, venue, etc.)
  
  2. Notes
    - Country will be automatically populated via geocoding when users enter a location
    - This enables accurate map visualization while preserving user's specific location details
*/

-- Add country column to media_items
ALTER TABLE media_items 
ADD COLUMN IF NOT EXISTS country text;

-- Add country column to tracks
ALTER TABLE tracks 
ADD COLUMN IF NOT EXISTS country text;

-- Create index for better query performance
CREATE INDEX IF NOT EXISTS idx_media_items_country ON media_items(country) WHERE country IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_tracks_country ON tracks(country) WHERE country IS NOT NULL;