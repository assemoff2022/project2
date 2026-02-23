/*
  # Add Manager and Directeur General to evaluation_requests select policy

  1. Changes
    - Drop existing "Admins and formateurs can view all evaluation requests" policy
    - Create new policy that includes Admin, Formateur, Manager, and Directeur General
    - This allows these roles to view all evaluation requests
  
  2. Security
    - Maintains restrictive access - only senior roles can view all evaluation requests
    - Users can still view their own evaluation requests
*/

DROP POLICY IF EXISTS "Admins and formateurs can view all evaluation requests" ON evaluation_requests;

CREATE POLICY "Admins, formateurs, managers, and DG can view all evaluation requests"
  ON evaluation_requests
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM users
      WHERE users.id = auth.uid()
      AND users.role_system IN ('Admin', 'Formateur', 'Manager', 'Directeur General')
    )
  );
