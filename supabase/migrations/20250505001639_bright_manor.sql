-- Disable RLS on media_items table
ALTER TABLE media_items DISABLE ROW LEVEL SECURITY;

-- Ensure proper foreign key relationship exists
ALTER TABLE media_items
DROP CONSTRAINT IF EXISTS media_items_user_id_fkey;

ALTER TABLE media_items
ADD CONSTRAINT media_items_user_id_fkey
FOREIGN KEY (user_id)
REFERENCES auth.users(id)
ON DELETE CASCADE;