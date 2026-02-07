-- Drop existing storage insert policy if it exists
DROP POLICY IF EXISTS "storage_insert" ON storage.objects;
DROP POLICY IF EXISTS "Anyone can upload media" ON storage.objects;

-- Create new storage insert policy
CREATE POLICY "Anyone can upload media"
  ON storage.objects
  FOR INSERT
  TO authenticated
  WITH CHECK (true);

-- Ensure storage buckets exist and are public
INSERT INTO storage.buckets (id, name, public)
VALUES
  ('images', 'images', true),
  ('videos', 'videos', true),
  ('avatars', 'avatars', true)
ON CONFLICT (id) DO UPDATE
SET public = true;

-- Grant necessary permissions
GRANT ALL ON storage.objects TO authenticated;
GRANT ALL ON storage.buckets TO authenticated;