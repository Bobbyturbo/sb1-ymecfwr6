/*
  # Disable personal group trigger for media uploads

  This removes the trigger that automatically assigns uploads to personal groups.
  Personal uploads should have group_id = null, not be assigned to a personal group.
*/

-- Remove the trigger that assigns media to personal groups
DROP TRIGGER IF EXISTS ensure_personal_group_trigger ON media_items;

-- The function can stay but won't be triggered automatically
-- Users can still manually upload to groups when they select a specific group