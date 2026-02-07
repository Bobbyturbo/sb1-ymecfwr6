/*
  # Create User Profile Triggers

  This migration sets up automatic user profile creation when new users sign up.

  1. Functions
     - `handle_new_user()` - Creates user profile and personal group
     - `create_personal_group()` - Creates a personal group for the user
     - `add_group_creator_as_admin()` - Adds user as admin to their group

  2. Triggers
     - Automatically creates user profile when auth user is created
     - Automatically creates personal group and membership

  3. Security
     - Ensures all new users get proper setup for full app access
*/

-- Function to handle new user creation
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
    COALESCE(NEW.raw_user_meta_data->>'full_name', split_part(NEW.email, '@', 1)) || '''s Personal Group',
    'Personal group for ' || COALESCE(NEW.raw_user_meta_data->>'full_name', split_part(NEW.email, '@', 1)),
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

-- Create trigger on auth.users
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION handle_new_user();

-- Function to ensure personal group exists (for existing users)
CREATE OR REPLACE FUNCTION ensure_personal_group()
RETURNS TRIGGER AS $$
DECLARE
  personal_group_id UUID;
  group_exists BOOLEAN;
BEGIN
  -- Check if user already has a personal group
  SELECT EXISTS(
    SELECT 1 FROM public.groups g
    JOIN public.group_members gm ON g.id = gm.group_id
    WHERE gm.user_id = NEW.user_id AND gm.is_admin = true
  ) INTO group_exists;

  -- If no personal group exists, create one
  IF NOT group_exists THEN
    -- Get user info
    SELECT g.id INTO personal_group_id
    FROM public.groups g
    JOIN public.group_members gm ON g.id = gm.group_id
    WHERE gm.user_id = NEW.user_id AND gm.is_admin = true
    LIMIT 1;

    -- If still no group, create one
    IF personal_group_id IS NULL THEN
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
        'Personal Group',
        'Personal group for uploads',
        true,
        1,
        NEW.user_id,
        NOW(),
        NOW()
      ) RETURNING id INTO personal_group_id;

      -- Add user as admin member
      INSERT INTO public.group_members (
        id,
        group_id,
        user_id,
        is_admin,
        joined_at
      ) VALUES (
        gen_random_uuid(),
        personal_group_id,
        NEW.user_id,
        true,
        NOW()
      );
    END IF;
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Update existing trigger on media_items to ensure personal group
DROP TRIGGER IF EXISTS ensure_personal_group_trigger ON public.media_items;
CREATE TRIGGER ensure_personal_group_trigger
  BEFORE INSERT ON public.media_items
  FOR EACH ROW EXECUTE FUNCTION ensure_personal_group();

-- Grant necessary permissions
GRANT USAGE ON SCHEMA public TO authenticated;
GRANT ALL ON public.users TO authenticated;
GRANT ALL ON public.groups TO authenticated;
GRANT ALL ON public.group_members TO authenticated;