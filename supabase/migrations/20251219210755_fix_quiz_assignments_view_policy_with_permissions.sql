/*
  # Fix Quiz Assignments View Policy

  1. Problem
    - Current SELECT policy only allows users to view their own assignments (user_id = auth.uid())
    - Formateurs/Admins need to see ALL assignments for a quiz when editing it
    - This causes the checkboxes to appear unchecked after save because the query returns no results

  2. Solution
    - Add a SELECT policy for users with edit permission on simulators module
    - This allows Formateurs/Admins to view all quiz assignments
    - Keep existing policy so participants can still view their own assignments

  3. Security
    - Participants can view only their own assignments
    - Users with edit permissions can view all assignments (needed for management)
*/

-- Add policy for users with edit permission to view all quiz assignments
CREATE POLICY "Users with edit permission can view all quiz assignments"
  ON simulator_quiz_assignments FOR SELECT
  TO authenticated
  USING (user_can_edit('simulators'));
