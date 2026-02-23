/*
  # Add DELETE policy for candidates table

  1. Changes
    - Add DELETE policy for candidates table to allow staff to delete candidates
  
  2. Security
    - Only users with role_system 'Admin', 'Manager', or 'Formateur' can delete candidates
*/

CREATE POLICY "Staff can delete candidates"
  ON candidates FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM users
      WHERE users.id = auth.uid()
      AND users.role_system IN ('Admin', 'Manager', 'Formateur')
    )
  );
