/*
  # Create App Settings Table
  
  1. New Table
    - `app_settings` - Stores global application settings
      - `id` (uuid, primary key) - Always set to a fixed UUID for singleton pattern
      - `logo_url` (text) - Global logo URL visible to all users
      - `updated_at` (timestamptz) - Last update timestamp
      - `updated_by` (uuid) - User ID of admin who last updated
  
  2. Security
    - Enable RLS on app_settings table
    - Allow all authenticated users to read settings
    - Only allow admins to update settings
  
  3. Initial Data
    - Insert default settings row with default logo
*/

-- Create app_settings table
CREATE TABLE IF NOT EXISTS app_settings (
  id uuid PRIMARY KEY DEFAULT '00000000-0000-0000-0000-000000000001',
  logo_url text DEFAULT 'https://www.imag-r.com/images/display/neiftylogo2_copy4836__extra.jpg',
  updated_at timestamptz DEFAULT now(),
  updated_by uuid REFERENCES auth.users(id)
);

-- Enable RLS
ALTER TABLE app_settings ENABLE ROW LEVEL SECURITY;

-- Allow all authenticated users to read settings
CREATE POLICY "Anyone can read app settings"
ON app_settings FOR SELECT
TO authenticated
USING (true);

-- Only admins can update settings
CREATE POLICY "Only admins can update app settings"
ON app_settings FOR UPDATE
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM users
    WHERE users.id = auth.uid()
    AND users.is_admin = true
  )
)
WITH CHECK (
  EXISTS (
    SELECT 1 FROM users
    WHERE users.id = auth.uid()
    AND users.is_admin = true
  )
);

-- Insert default settings
INSERT INTO app_settings (id, logo_url)
VALUES ('00000000-0000-0000-0000-000000000001', 'https://www.imag-r.com/images/display/neiftylogo2_copy4836__extra.jpg')
ON CONFLICT (id) DO NOTHING;