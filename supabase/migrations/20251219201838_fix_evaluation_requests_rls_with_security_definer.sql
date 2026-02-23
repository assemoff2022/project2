/*
  # Fix Evaluation Requests RLS with Security Definer Function

  1. Changes
    - Create helper function to check if user can view evaluation requests
    - Update RLS policy to use the helper function
    - This avoids potential RLS recursion issues
  
  2. Security
    - Function uses SECURITY DEFINER to bypass RLS when checking user role
    - Only authorized staff can view all evaluation requests
*/

-- Create helper function to check if user can view all evaluation requests
CREATE OR REPLACE FUNCTION can_view_evaluation_requests()
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
STABLE
AS $$
  SELECT EXISTS (
    SELECT 1 
    FROM users
    WHERE id = auth.uid()
    AND role_system IN ('Admin', 'Formateur', 'Manager', 'Directeur General')
  );
$$;

-- Drop existing policy
DROP POLICY IF EXISTS "Admins, formateurs, managers, and DG can view all evaluation re" ON evaluation_requests;

-- Create new policy using the helper function
CREATE POLICY "Admins, formateurs, managers, and DG can view all evaluation requests"
  ON evaluation_requests FOR SELECT
  TO authenticated
  USING (can_view_evaluation_requests() OR auth.uid() = user_id);
