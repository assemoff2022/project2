/*
  # Add Explicit Manager Policy for Quiz Assignments

  1. Problem
    - Manager users report seeing "Disponible" while Admin sees "Déjà assigné"
    - Both have same permissions in user_permissions table
    - Permission check query shows both should pass
    - But Manager users can't see assignments in the UI

  2. Root Cause Investigation
    - The inline EXISTS check may not be evaluating correctly for Manager users
    - Need to add explicit policy for Manager role_system users
    
  3. Solution
    - Add a policy that explicitly checks user role_system
    - This will help us determine if the issue is with the permission check or auth.uid()
*/

-- Add explicit policy for Manager users to view all assignments
CREATE POLICY "Manager users can view all quiz assignments"
  ON simulator_quiz_assignments FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 
      FROM users u
      WHERE u.id = auth.uid()
        AND u.role_system = 'Manager'
    )
  );

-- Also add explicit policy for Admin users
CREATE POLICY "Admin users can view all quiz assignments"
  ON simulator_quiz_assignments FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 
      FROM users u
      WHERE u.id = auth.uid()
        AND u.role_system = 'Admin'
    )
  );
