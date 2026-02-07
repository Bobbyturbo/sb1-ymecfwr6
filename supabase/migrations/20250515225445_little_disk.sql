-- Create tracks bucket if it doesn't exist
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
  ('tracks', 'tracks', true, 52428800, ARRAY['audio/mpeg', 'audio/wav'])
ON CONFLICT (id) DO UPDATE
SET 
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

-- Add tracks table if it doesn't exist
CREATE TABLE IF NOT EXISTS tracks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  artist text NOT NULL,
  cover_url text,
  audio_url text NOT NULL,
  duration text NOT NULL,
  user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  group_id uuid REFERENCES groups(id) ON DELETE CASCADE NOT NULL,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Enable RLS
ALTER TABLE tracks ENABLE ROW LEVEL SECURITY;

-- Drop existing policies
DROP POLICY IF EXISTS "tracks_select" ON tracks;
DROP POLICY IF EXISTS "tracks_insert" ON tracks;
DROP POLICY IF EXISTS "tracks_update" ON tracks;
DROP POLICY IF EXISTS "tracks_delete" ON tracks;

-- Create tracks policies
CREATE POLICY "tracks_select" ON tracks
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM group_members
      WHERE group_id = tracks.group_id
      AND user_id = auth.uid()
    )
  );

CREATE POLICY "tracks_insert" ON tracks
  FOR INSERT TO authenticated
  WITH CHECK (
    user_id = auth.uid() AND
    EXISTS (
      SELECT 1 FROM group_members
      WHERE group_id = tracks.group_id
      AND user_id = auth.uid()
    )
  );

CREATE POLICY "tracks_update" ON tracks
  FOR UPDATE TO authenticated
  USING (user_id = auth.uid());

CREATE POLICY "tracks_delete" ON tracks
  FOR DELETE TO authenticated
  USING (user_id = auth.uid());

-- Add indexes
CREATE INDEX IF NOT EXISTS idx_tracks_user_id ON tracks(user_id);
CREATE INDEX IF NOT EXISTS idx_tracks_group_id ON tracks(group_id);

-- Grant permissions
GRANT ALL ON tracks TO authenticated;