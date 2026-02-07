/*
  # Update avatars bucket to support audio files

  1. Storage Updates
    - Add audio MIME types to avatars bucket
    - Ensure file size limit accommodates audio files
  
  2. Security
    - Maintain existing RLS policies
    - Audio files follow same permission model as images/videos
*/

-- Update the avatars bucket to accept audio files
UPDATE storage.buckets 
SET 
  allowed_mime_types = ARRAY[
    'image/jpeg', 'image/png', 'image/gif', 'image/webp', 'image/svg+xml',
    'video/mp4', 'video/webm', 'video/quicktime', 'video/x-msvideo', 'video/mpeg',
    'audio/mpeg', 'audio/wav', 'audio/mp3', 'audio/ogg', 'audio/aac', 'audio/flac'
  ],
  file_size_limit = 104857600 -- 100MB to accommodate larger audio files
WHERE id = 'avatars';