/*
  # Fix Quiz Assignments Insert/Update/Delete to Use Permissions

  1. Problem
    - Current ALL policy checks for role_system = 'Admin' or 'Formateur'
    - Users with Manager or DG role who have edit permission on simulators can't create assignments
    - This causes saves to fail silently, so selections appear unchecked after save

  2. Solution
    - Replace the role-based ALL policy with a permission-based policy
    - Check if user has 'edit' permission on 'simulators' module
    - This allows any user with proper permissions to manage quiz assignments

  3. Security
    - Only users with edit permission on simulators can create/update/delete assignments
    - Consistent with the new permission system
*/

-- Drop old role-based policy
DROP POLICY IF EXISTS "Admins and Formateurs can manage quiz assignments" ON simulator_quiz_assignments;

-- Create new permission-based policy for INSERT
CREATE POLICY "Users with edit permission can insert quiz assignments"
  ON simulator_quiz_assignments FOR INSERT
  TO authenticated
  WITH CHECK (user_can_edit('simulators'));

-- Create new permission-based policy for UPDATE
CREATE POLICY "Users with edit permission can update quiz assignments"
  ON simulator_quiz_assignments FOR UPDATE
  TO authenticated
  USING (user_can_edit('simulators'))
  WITH CHECK (user_can_edit('simulators'));

-- Create new permission-based policy for DELETE
CREATE POLICY "Users with edit permission can delete quiz assignments"
  ON simulator_quiz_assignments FOR DELETE
  TO authenticated
  USING (user_can_edit('simulators'));
