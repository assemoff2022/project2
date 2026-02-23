/*
  # Fix Sub-Roles RLS to Use Permissions Instead of Admin Check

  1. Changes
    - Create helper functions to check user permissions for 'users' module
    - Update all sub_roles RLS policies to use permission checks instead of admin check
    - Users with can_edit permission on 'users' module can manage sub-roles
  
  2. Security
    - Functions use SECURITY DEFINER to bypass RLS when checking permissions
    - Only users with proper permissions can manage sub-roles
*/

-- Drop existing policies first
DROP POLICY IF EXISTS "Anyone can view sub roles" ON sub_roles;
DROP POLICY IF EXISTS "Admins can insert sub roles" ON sub_roles;
DROP POLICY IF EXISTS "Admins can update sub roles" ON sub_roles;
DROP POLICY IF EXISTS "Admins can delete sub roles" ON sub_roles;

-- Now drop the old helper function
DROP FUNCTION IF EXISTS is_admin();

-- Create helper function to check if user can view users module
CREATE OR REPLACE FUNCTION has_users_view_permission()
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
STABLE
AS $$
  SELECT EXISTS (
    SELECT 1 
    FROM user_permissions up
    JOIN permissions p ON up.permission_id = p.id
    WHERE up.user_id = auth.uid()
    AND p.module_key = 'users'
    AND up.can_view = true
  );
$$;

-- Create helper function to check if user can edit users module
CREATE OR REPLACE FUNCTION has_users_edit_permission()
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
STABLE
AS $$
  SELECT EXISTS (
    SELECT 1 
    FROM user_permissions up
    JOIN permissions p ON up.permission_id = p.id
    WHERE up.user_id = auth.uid()
    AND p.module_key = 'users'
    AND up.can_edit = true
  );
$$;

-- Create helper function to check if user can delete from users module
CREATE OR REPLACE FUNCTION has_users_delete_permission()
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
STABLE
AS $$
  SELECT EXISTS (
    SELECT 1 
    FROM user_permissions up
    JOIN permissions p ON up.permission_id = p.id
    WHERE up.user_id = auth.uid()
    AND p.module_key = 'users'
    AND up.can_delete = true
  );
$$;

-- Create new policies using permission checks
CREATE POLICY "Users with view permission can see sub roles"
  ON sub_roles FOR SELECT
  TO authenticated
  USING (has_users_view_permission());

CREATE POLICY "Users with edit permission can insert sub roles"
  ON sub_roles FOR INSERT
  TO authenticated
  WITH CHECK (has_users_edit_permission());

CREATE POLICY "Users with edit permission can update sub roles"
  ON sub_roles FOR UPDATE
  TO authenticated
  USING (has_users_edit_permission())
  WITH CHECK (has_users_edit_permission());

CREATE POLICY "Users with delete permission can delete sub roles"
  ON sub_roles FOR DELETE
  TO authenticated
  USING (has_users_delete_permission());
