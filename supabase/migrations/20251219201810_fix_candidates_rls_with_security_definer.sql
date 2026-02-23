/*
  # Fix Candidates RLS with Security Definer Function

  1. Changes
    - Create helper function to check if user is staff
    - Update RLS policy to use the helper function
    - This avoids potential RLS recursion issues
  
  2. Security
    - Function uses SECURITY DEFINER to bypass RLS when checking user role
    - Only staff members can view all candidates
*/

-- Create helper function to check if user is staff
CREATE OR REPLACE FUNCTION is_staff()
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
STABLE
AS $$
  SELECT EXISTS (
    SELECT 1 
    FROM users
    WHERE id = auth.uid()
    AND role_system IN ('Admin', 'Manager', 'Formateur', 'Employé', 'Directeur General')
  );
$$;

-- Drop existing policy
DROP POLICY IF EXISTS "Staff can view all candidates" ON candidates;

-- Create new policy using the helper function
CREATE POLICY "Staff can view all candidates"
  ON candidates FOR SELECT
  TO authenticated
  USING (is_staff() OR user_id = auth.uid());
