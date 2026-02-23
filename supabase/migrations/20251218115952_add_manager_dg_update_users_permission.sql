/*
  # Add Manager and Directeur General to users update policy

  1. Changes
    - Drop existing "Admins and formateurs can update users" policy
    - Create new policy that includes Admin, Formateur, Manager, and Directeur General
    - This allows these roles to approve participants and update user information
  
  2. Security
    - Maintains restrictive access - only senior roles can update users
    - Users can still update their own profiles
*/

DROP POLICY IF EXISTS "Admins and formateurs can update users" ON users;

CREATE POLICY "Admins, formateurs, managers, and DG can update users"
  ON users
  FOR UPDATE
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
