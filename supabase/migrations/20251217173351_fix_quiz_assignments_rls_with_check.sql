/*
  # Fix Quiz Assignments RLS Policy

  1. Changes
    - Drop existing policy
    - Recreate with proper WITH CHECK clause for INSERT operations
    - Ensures Formateurs can insert quiz assignments
*/

-- Drop existing policy
DROP POLICY IF EXISTS "Formateurs can manage quiz assignments" ON simulator_quiz_assignments;

-- Recreate with proper WITH CHECK clause
CREATE POLICY "Formateurs can manage quiz assignments"
  ON simulator_quiz_assignments FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM users
      WHERE users.id = auth.uid()
      AND users.role_system = 'Formateur'
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM users
      WHERE users.id = auth.uid()
      AND users.role_system = 'Formateur'
    )
  );
