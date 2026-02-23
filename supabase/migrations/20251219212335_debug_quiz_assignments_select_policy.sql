/*
  # Debug and Fix Quiz Assignments SELECT Policy

  1. Investigation
    - Admin users can see assignments (UI shows "Déjà assigné")
    - Manager users with can_edit=true cannot see the same assignments (UI shows "Disponible")
    - Both have can_edit=true on simulators module in user_permissions table
    
  2. Root Cause
    - The inline EXISTS check in the policy may have issues
    - Need to ensure the policy properly evaluates for all users with permissions
    
  3. Solution
    - Simplify the policy to make it more explicit
    - Add a policy that also allows users who can CREATE to also VIEW
    - Ensure proper permission checking
*/

-- Drop existing SELECT policies
DROP POLICY IF EXISTS "Users can view their own quiz assignments" ON simulator_quiz_assignments;
DROP POLICY IF EXISTS "Users with edit permission can view all quiz assignments" ON simulator_quiz_assignments;

-- Recreate SELECT policies with clearer logic

-- Policy 1: Users can see their own assignments
CREATE POLICY "Users can view their own quiz assignments"
  ON simulator_quiz_assignments FOR SELECT
  TO authenticated
  USING (user_id = auth.uid());

-- Policy 2: Users with any simulator permission can view all assignments
CREATE POLICY "Users with simulator permissions can view all assignments"
  ON simulator_quiz_assignments FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 
      FROM user_permissions up
      JOIN permissions p ON p.id = up.permission_id
      WHERE up.user_id = auth.uid()
        AND p.module_key = 'simulators'
        AND (up.can_view = true OR up.can_create = true OR up.can_edit = true OR up.can_delete = true)
    )
  );
