/*
  # Fix handle_new_user function syntax error

  1. Updates
    - Fix the SQL syntax error in handle_new_user function
    - Use concat() function instead of || with escaped quotes
    - Ensure proper string concatenation for group names

  2. Changes
    - Replace problematic quote escaping with concat() function
    - Make the function more readable and maintainable
*/

CREATE OR REPLACE FUNCTION handle_new_user()
RETURNS TRIGGER AS $$
DECLARE
  personal_group_id UUID;
BEGIN
  -- Insert user profile
  INSERT INTO public.users (
    id,
    username,
    full_name,
    email,
    created_at,
    updated_at
  ) VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'username', split_part(NEW.email, '@', 1)),
    COALESCE(NEW.raw_user_meta_data->>'full_name', split_part(NEW.email, '@', 1)),
    NEW.email,
    NOW(),
    NOW()
  );

  -- Create personal group
  INSERT INTO public.groups (
    id,
    name,
    description,
    is_private,
    member_count,
    creator_id,
    created_at,
    updated_at
  ) VALUES (
    gen_random_uuid(),
    concat(COALESCE(NEW.raw_user_meta_data->>'full_name', split_part(NEW.email, '@', 1)), '''s Personal Group'),
    concat('Personal group for ', COALESCE(NEW.raw_user_meta_data->>'full_name', split_part(NEW.email, '@', 1))),
    true,
    1,
    NEW.id,
    NOW(),
    NOW()
  ) RETURNING id INTO personal_group_id;

  -- Add user as admin member of their personal group
  INSERT INTO public.group_members (
    id,
    group_id,
    user_id,
    is_admin,
    joined_at
  ) VALUES (
    gen_random_uuid(),
    personal_group_id,
    NEW.id,
    true,
    NOW()
  );

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;