-- Drop existing policy if it exists
DROP POLICY IF EXISTS "bucket_select" ON storage.buckets;

-- Create policy for storage.buckets
CREATE POLICY "bucket_select" ON storage.buckets
  FOR SELECT TO public
  USING (true);

-- Enable RLS on buckets table
ALTER TABLE storage.buckets ENABLE ROW LEVEL SECURITY;

-- Ensure storage buckets exist with proper configuration
INSERT INTO storage.buckets (id, name, public)
VALUES
  ('images', 'images', true),
  ('videos', 'videos', true)
ON CONFLICT (id) DO UPDATE
SET public = true;

-- Grant necessary permissions
GRANT ALL ON storage.buckets TO postgres, anon, authenticated, service_role;