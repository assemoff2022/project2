/*
  # Fix User Credentials RLS with Security Definer Function

  1. Changes
    - Create helper function to check if user can view credentials
    - Update RLS policy to use the helper function
    - This avoids potential RLS recursion issues
  
  2. Security
    - Function uses SECURITY DEFINER to bypass RLS when checking user role
    - Only users with proper role_system can view credentials
*/

-- Create helper function to check if user can view credentials
CREATE OR REPLACE FUNCTION can_view_credentials()
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
STABLE
AS $$
  SELECT EXISTS (
    SELECT 1 
    FROM users
    WHERE id = auth.uid()
    AND role_system IN ('Admin', 'Manager', 'Formateur', 'Directeur General')
  );
$$;

-- Drop existing policy
DROP POLICY IF EXISTS "Admins and managers can view all credentials" ON user_credentials;

-- Create new policy using the helper function
CREATE POLICY "Admins and managers can view all credentials"
  ON user_credentials FOR SELECT
  TO authenticated
  USING (can_view_credentials() OR auth.uid() = user_id);
