-- Add storage tracking columns to media_items
ALTER TABLE media_items
ADD COLUMN IF NOT EXISTS storage_path text,
ADD COLUMN IF NOT EXISTS uploaded_by uuid REFERENCES auth.users(id),
ADD COLUMN IF NOT EXISTS bucket_id text REFERENCES storage.buckets(id);

-- Create indexes for better performance
CREATE INDEX IF NOT EXISTS idx_media_items_storage_path ON media_items(storage_path);
CREATE INDEX IF NOT EXISTS idx_media_items_uploaded_by ON media_items(uploaded_by);
CREATE INDEX IF NOT EXISTS idx_media_items_bucket_id ON media_items(bucket_id);

-- Update existing records to set uploaded_by from user_id
UPDATE media_items 
SET uploaded_by = user_id 
WHERE uploaded_by IS NULL;

-- Update existing records to set bucket_id based on type
UPDATE media_items 
SET bucket_id = CASE 
  WHEN type = 'image' THEN 'images'
  WHEN type = 'video' THEN 'videos'
  END
WHERE bucket_id IS NULL;

-- Update existing records to set storage_path from file_path
UPDATE media_items
SET storage_path = file_path
WHERE storage_path IS NULL AND file_path IS NOT NULL;