/*
  # Update avatars bucket to support videos

  1. Storage Policy Updates
    - Update avatars bucket to accept video MIME types
    - Keep existing image support for avatars
    - Allow larger file sizes for videos

  2. MIME Types Added
    - video/mp4
    - video/webm
    - video/quicktime
    - video/x-msvideo
    - video/mpeg

  3. File Size
    - Increase limit to support video files (up to 100MB)
*/

-- Update the avatars bucket to allow video MIME types and larger file sizes
UPDATE storage.buckets 
SET 
  allowed_mime_types = ARRAY[
    'image/jpeg',
    'image/png', 
    'image/gif',
    'image/webp',
    'video/mp4',
    'video/webm',
    'video/quicktime',
    'video/x-msvideo',
    'video/mpeg'
  ],
  file_size_limit = 104857600  -- 100MB in bytes
WHERE id = 'avatars';

-- Ensure the bucket exists with proper settings if it doesn't
INSERT INTO storage.buckets (id, name, public, allowed_mime_types, file_size_limit)
VALUES (
  'avatars',
  'avatars', 
  true,
  ARRAY[
    'image/jpeg',
    'image/png',
    'image/gif', 
    'image/webp',
    'video/mp4',
    'video/webm',
    'video/quicktime',
    'video/x-msvideo',
    'video/mpeg'
  ],
  104857600
)
ON CONFLICT (id) DO UPDATE SET
  allowed_mime_types = EXCLUDED.allowed_mime_types,
  file_size_limit = EXCLUDED.file_size_limit;