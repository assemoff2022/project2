/*
  # Fix Sub-Roles RLS Policies

  1. Changes
    - Drop the "FOR ALL" policy which isn't working correctly for INSERT
    - Create separate policies for each operation (INSERT, UPDATE, DELETE)
    - Keep existing SELECT policy
  
  2. Security
    - Admins can insert new sub-roles
    - Admins can update existing sub-roles
    - Admins can delete sub-roles
*/

-- Drop the problematic "FOR ALL" policy
DROP POLICY IF EXISTS "Admins can manage sub roles" ON sub_roles;

-- Create separate policies for each operation
CREATE POLICY "Admins can insert sub roles"
  ON sub_roles FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM users
      WHERE users.id = auth.uid()
      AND users.role_system = 'Admin'
    )
  );

CREATE POLICY "Admins can update sub roles"
  ON sub_roles FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM users
      WHERE users.id = auth.uid()
      AND users.role_system = 'Admin'
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM users
      WHERE users.id = auth.uid()
      AND users.role_system = 'Admin'
    )
  );

CREATE POLICY "Admins can delete sub roles"
  ON sub_roles FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM users
      WHERE users.id = auth.uid()
      AND users.role_system = 'Admin'
    )
  );
