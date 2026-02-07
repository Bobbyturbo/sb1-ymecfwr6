/*
  # Fix video upload RLS policy violation

  1. Security Updates
    - Update RLS policies for media_items table to allow proper video uploads
    - Ensure authenticated users can insert their own media items
    - Allow both personal uploads (group_id IS NULL) and group uploads

  2. Changes
    - Drop existing restrictive INSERT policy
    - Create new comprehensive INSERT policy for authenticated users
    - Ensure policy allows uploads with or without group_id
*/

-- Drop the existing restrictive INSERT policies that might be causing issues
DROP POLICY IF EXISTS "Enable insert for authenticated users only" ON media_items;
DROP POLICY IF EXISTS "media_items_insert_v2" ON media_items;

-- Create a comprehensive INSERT policy that allows authenticated users to insert their own media
CREATE POLICY "media_items_insert_comprehensive" 
ON media_items 
FOR INSERT 
TO authenticated 
WITH CHECK (
  auth.uid() = user_id AND
  (
    -- Allow personal uploads (no group)
    group_id IS NULL OR
    -- Allow group uploads if user is a member of the group
    (
      group_id IS NOT NULL AND 
      EXISTS (
        SELECT 1 FROM group_members 
        WHERE group_members.group_id = media_items.group_id 
        AND group_members.user_id = auth.uid()
      )
    )
  )
);

-- Ensure the policy allows uploads regardless of uploaded_by field
-- Update the policy to be more permissive for the uploaded_by field
DROP POLICY IF EXISTS "media_items_insert_comprehensive" ON media_items;

CREATE POLICY "media_items_insert_comprehensive" 
ON media_items 
FOR INSERT 
TO authenticated 
WITH CHECK (
  auth.uid() = user_id AND
  (uploaded_by IS NULL OR uploaded_by = auth.uid()) AND
  (
    -- Allow personal uploads (no group)
    group_id IS NULL OR
    -- Allow group uploads if user is a member of the group
    (
      group_id IS NOT NULL AND 
      EXISTS (
        SELECT 1 FROM group_members 
        WHERE group_members.group_id = media_items.group_id 
        AND group_members.user_id = auth.uid()
      )
    )
  )
);