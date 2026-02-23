/*
  # Fix Sub-Roles INSERT Policy with Helper Function

  1. Changes
    - Create a helper function to check if current user is admin
    - Update INSERT policy to use the helper function
    - This avoids potential RLS recursion issues
  
  2. Security
    - Function is SECURITY DEFINER to bypass RLS when checking user role
    - Only returns boolean, no sensitive data exposed
*/

-- Drop existing INSERT policy
DROP POLICY IF EXISTS "Admins can insert sub roles" ON sub_roles;

-- Create helper function to check if user is admin
CREATE OR REPLACE FUNCTION is_admin()
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
STABLE
AS $$
  SELECT EXISTS (
    SELECT 1 FROM users
    WHERE id = auth.uid()
    AND role_system = 'Admin'
  );
$$;

-- Create new INSERT policy using the helper function
CREATE POLICY "Admins can insert sub roles"
  ON sub_roles FOR INSERT
  TO authenticated
  WITH CHECK (is_admin());

-- Also update UPDATE policy to use the helper function
DROP POLICY IF EXISTS "Admins can update sub roles" ON sub_roles;

CREATE POLICY "Admins can update sub roles"
  ON sub_roles FOR UPDATE
  TO authenticated
  USING (is_admin())
  WITH CHECK (is_admin());

-- Also update DELETE policy to use the helper function
DROP POLICY IF EXISTS "Admins can delete sub roles" ON sub_roles;

CREATE POLICY "Admins can delete sub roles"
  ON sub_roles FOR DELETE
  TO authenticated
  USING (is_admin());
