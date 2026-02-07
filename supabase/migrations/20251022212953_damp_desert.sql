/*
  # Fix RLS policy for group invitations

  1. Security Updates
    - Drop existing restrictive INSERT policy for group_invitations
    - Create new policy allowing group admins to send invitations
    - Ensure proper access control for invitation management

  2. Policy Changes
    - Allow group admins (including creators) to send invitations
    - Verify admin status through group_members table
    - Maintain security while enabling functionality
*/

-- Drop the existing restrictive policy
DROP POLICY IF EXISTS "Group creators can send invitations" ON public.group_invitations;

-- Create a new policy that allows group admins to send invitations
CREATE POLICY "Allow group admins to invite members" 
ON public.group_invitations 
FOR INSERT 
TO authenticated 
WITH CHECK (
  EXISTS (
    SELECT 1 
    FROM public.group_members 
    WHERE group_id = group_invitations.group_id 
    AND user_id = auth.uid() 
    AND is_admin = TRUE
  )
  OR
  EXISTS (
    SELECT 1 
    FROM public.groups 
    WHERE id = group_invitations.group_id 
    AND creator_id = auth.uid()
  )
);