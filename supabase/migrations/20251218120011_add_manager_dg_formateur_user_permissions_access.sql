/*
  # Add Manager, Directeur General, and Formateur to user_permissions management

  1. Changes
    - Drop existing "Admins can manage user permissions" policy
    - Create new policy that includes Admin, Formateur, Manager, and Directeur General
    - This allows these roles to manage user permissions when approving participants
  
  2. Security
    - Maintains restrictive access - only senior roles can manage permissions
    - Users can still view their own permissions
*/

DROP POLICY IF EXISTS "Admins can manage user permissions" ON user_permissions;

CREATE POLICY "Admins, formateurs, managers, and DG can manage user permissions"
  ON user_permissions
  FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM users u
      WHERE u.id = auth.uid()
      AND u.role_system IN ('Admin', 'Formateur', 'Manager', 'Directeur General')
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM users u
      WHERE u.id = auth.uid()
      AND u.role_system IN ('Admin', 'Formateur', 'Manager', 'Directeur General')
    )
  );
