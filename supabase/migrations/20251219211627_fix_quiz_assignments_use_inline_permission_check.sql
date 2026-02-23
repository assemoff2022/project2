/*
  # Fix Quiz Assignments - Use Inline Permission Check

  1. Problem
    - user_can_edit() function with SECURITY DEFINER may not properly pass auth.uid()
    - Manager users with can_edit=true are still blocked from inserting assignments
    - Function-based RLS policies can have context issues

  2. Solution
    - Replace function calls with inline EXISTS checks
    - Directly query user_permissions and permissions tables in the policy
    - This ensures auth.uid() is properly evaluated in the RLS context

  3. Security
    - Same security level - checks user_permissions.can_edit
    - More reliable execution in RLS policy context
*/

-- Drop existing permission-based policies
DROP POLICY IF EXISTS "Users with edit permission can view all quiz assignments" ON simulator_quiz_assignments;
DROP POLICY IF EXISTS "Users with edit permission can insert quiz assignments" ON simulator_quiz_assignments;
DROP POLICY IF EXISTS "Users with edit permission can update quiz assignments" ON simulator_quiz_assignments;
DROP POLICY IF EXISTS "Users with edit permission can delete quiz assignments" ON simulator_quiz_assignments;

-- Recreate with inline permission checks

-- SELECT policy for users with edit permission
CREATE POLICY "Users with edit permission can view all quiz assignments"
  ON simulator_quiz_assignments FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 
      FROM user_permissions up
      JOIN permissions p ON p.id = up.permission_id
      WHERE up.user_id = auth.uid()
        AND p.module_key = 'simulators'
        AND up.can_edit = true
    )
  );

-- INSERT policy
CREATE POLICY "Users with edit permission can insert quiz assignments"
  ON simulator_quiz_assignments FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 
      FROM user_permissions up
      JOIN permissions p ON p.id = up.permission_id
      WHERE up.user_id = auth.uid()
        AND p.module_key = 'simulators'
        AND up.can_edit = true
    )
  );

-- UPDATE policy
CREATE POLICY "Users with edit permission can update quiz assignments"
  ON simulator_quiz_assignments FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 
      FROM user_permissions up
      JOIN permissions p ON p.id = up.permission_id
      WHERE up.user_id = auth.uid()
        AND p.module_key = 'simulators'
        AND up.can_edit = true
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 
      FROM user_permissions up
      JOIN permissions p ON p.id = up.permission_id
      WHERE up.user_id = auth.uid()
        AND p.module_key = 'simulators'
        AND up.can_edit = true
    )
  );

-- DELETE policy
CREATE POLICY "Users with edit permission can delete quiz assignments"
  ON simulator_quiz_assignments FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 
      FROM user_permissions up
      JOIN permissions p ON p.id = up.permission_id
      WHERE up.user_id = auth.uid()
        AND p.module_key = 'simulators'
        AND up.can_edit = true
    )
  );
