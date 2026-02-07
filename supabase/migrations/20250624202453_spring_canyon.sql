/*
  # Add Missing Video MIME Types

  1. Changes
    - Update videos bucket to include all requested video MIME types
    - Add support for mp4, mpeg, quicktime, webm, ogg formats
*/

-- Update videos bucket with comprehensive video MIME types
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'videos',
  'videos',
  true,
  52428800, -- 50MB
  ARRAY[
    'video/mp4',
    'video/mpeg',
    'video/quicktime',
    'video/webm',
    'video/ogg',
    'video/x-msvideo', -- .avi
    'video/3gpp'       -- .3gp
  ]
)
ON CONFLICT (id) DO UPDATE
SET 
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;