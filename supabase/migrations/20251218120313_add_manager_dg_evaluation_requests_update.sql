/*
  # Add Manager and Directeur General to evaluation_requests update policy

  1. Changes
    - Drop existing "Admins and formateurs can update evaluation requests" policy
    - Create new policy that includes Admin, Formateur, Manager, and Directeur General
    - This allows these roles to approve participants and manage evaluation requests
  
  2. Security
    - Maintains restrictive access - only senior roles can update evaluation requests
*/

DROP POLICY IF EXISTS "Admins and formateurs can update evaluation requests" ON evaluation_requests;

CREATE POLICY "Admins, formateurs, managers, and DG can update evaluation requests"
  ON evaluation_requests
  FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM users
      WHERE users.id = auth.uid()
      AND users.role_system IN ('Admin', 'Formateur', 'Manager', 'Directeur General')
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM users
      WHERE users.id = auth.uid()
      AND users.role_system IN ('Admin', 'Formateur', 'Manager', 'Directeur General')
    )
  );
