/*
  # Allow Public Access to App Settings
  
  1. Changes
    - Drop existing restrictive policy for reading app settings
    - Create new policy that allows both authenticated and anonymous users to read app settings
  
  2. Reason
    - The logo needs to be visible on the login page for unauthenticated users
    - Only the logo_url is public information, no sensitive data is exposed
    - Write access remains restricted to admins only
*/

-- Drop existing restrictive policy
DROP POLICY IF EXISTS "Anyone can read app settings" ON app_settings;

-- Allow both authenticated and anonymous users to read settings
CREATE POLICY "Public can read app settings"
ON app_settings FOR SELECT
TO public
USING (true);
