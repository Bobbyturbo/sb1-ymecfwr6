/*
  # Add is_admin column to users table
  
  1. Changes
    - Add `is_admin` column to users table (defaults to false)
    - This allows marking specific users as global app administrators
  
  2. Notes
    - First user created will need to be manually set as admin via SQL
    - Admins can manage global app settings like the logo
*/

-- Add is_admin column to users table
ALTER TABLE users
ADD COLUMN IF NOT EXISTS is_admin boolean DEFAULT false;