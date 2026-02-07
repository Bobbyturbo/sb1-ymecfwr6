/*
  # Add Additional Audio MIME Types to Tracks Bucket

  1. Changes
    - Add audio/x-m4a, audio/m4a, audio/mp4, audio/aac, audio/ogg, audio/flac, audio/webm
    - Add audio/wave, audio/x-wav, audio/vnd.wave, audio/mp3 variants
    - Maintains existing audio/mpeg and audio/wav support
  
  2. Reason
    - Support for M4A files (audio/x-m4a) commonly used on Apple devices
    - Support for other common audio formats used across different platforms
    - Ensures users can upload any standard audio file format

  3. Notes
    - No changes to security policies
    - No changes to file size limits
*/

-- Update the tracks bucket to support all common audio MIME types
UPDATE storage.buckets 
SET allowed_mime_types = ARRAY[
  'audio/mpeg',
  'audio/wav',
  'audio/wave',
  'audio/x-wav',
  'audio/vnd.wave',
  'audio/mp3',
  'audio/x-m4a',
  'audio/m4a',
  'audio/mp4',
  'audio/aac',
  'audio/x-aac',
  'audio/ogg',
  'audio/flac',
  'audio/x-flac',
  'audio/webm'
]
WHERE id = 'tracks';
