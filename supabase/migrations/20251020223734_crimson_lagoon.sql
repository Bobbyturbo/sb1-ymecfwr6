/*
  # Disable user creation trigger temporarily
  
  1. Changes
    - Drop the on_user_created trigger that calls create_personal_group()
    - This allows basic user signup without group creation
    - We can re-enable this later once we fix the group creation function
*/

-- Drop the trigger that's causing the signup to fail
DROP TRIGGER IF EXISTS on_user_created ON public.users;