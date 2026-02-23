/*
  # Add policy for admins to update users

  1. Changes
    - Creates RLS policy allowing admins and formateurs to update user records
    - Enables approval workflow to work correctly
    - Allows changing user_status, role, role_id, role_system
  
  2. Security
    - Only admins and formateurs can update other users
    - Regular users can still only update their own profile
*/

-- Create policy for admins/formateurs to update users
CREATE POLICY "Admins and formateurs can update users"
  ON users
  FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM users u
      WHERE u.id = auth.uid()
      AND u.role_system IN ('Admin', 'Formateur')
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM users u
      WHERE u.id = auth.uid()
      AND u.role_system IN ('Admin', 'Formateur')
    )
  );
