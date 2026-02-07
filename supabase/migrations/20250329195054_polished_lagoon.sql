/*
  # Add logo_url column to users table

  1. Changes
    - Add `logo_url` column to users table
    - Set default logo URL
*/

ALTER TABLE users
ADD COLUMN IF NOT EXISTS logo_url text DEFAULT 'https://www.imag-r.com/images/display/neiftylogo2_copy4836__extra.jpg';