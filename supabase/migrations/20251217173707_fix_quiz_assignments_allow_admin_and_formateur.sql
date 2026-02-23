/*
  # Fix Quiz Assignments RLS - Allow Admin and Formateur

  1. Changes
    - Drop existing policy
    - Recreate to allow both Admin and Formateur to manage quiz assignments
    - Ensures proper access control for quiz assignment management
*/

-- Drop existing policy
DROP POLICY IF EXISTS "Formateurs can manage quiz assignments" ON simulator_quiz_assignments;

-- Recreate with Admin and Formateur access
CREATE POLICY "Admins and Formateurs can manage quiz assignments"
  ON simulator_quiz_assignments FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM users
      WHERE users.id = auth.uid()
      AND users.role_system IN ('Admin', 'Formateur')
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM users
      WHERE users.id = auth.uid()
      AND users.role_system IN ('Admin', 'Formateur')
    )
  );
