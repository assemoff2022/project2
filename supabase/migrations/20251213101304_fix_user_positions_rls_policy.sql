/*
  # Fix user_positions RLS Policy for INSERT Operations

  1. Changes
    - Drop existing "Staff can manage position assignments" policy
    - Create separate policies for INSERT, UPDATE, and DELETE with proper WITH CHECK clauses
    - This fixes the "User not allowed" error when assigning positions

  2. Security
    - Only Admin and Manager roles can assign/manage positions
    - Uses WITH CHECK clause for INSERT and UPDATE operations
    - Uses USING clause for SELECT, UPDATE, and DELETE operations
*/

-- Drop the existing policy that doesn't have WITH CHECK
DROP POLICY IF EXISTS "Staff can manage position assignments" ON user_positions;

-- Create separate policies with proper clauses
CREATE POLICY "Staff can insert position assignments"
  ON user_positions FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM users
      WHERE users.id = auth.uid()
      AND users.role_system = ANY (ARRAY['Admin'::user_role, 'Manager'::user_role])
    )
  );

CREATE POLICY "Staff can update position assignments"
  ON user_positions FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM users
      WHERE users.id = auth.uid()
      AND users.role_system = ANY (ARRAY['Admin'::user_role, 'Manager'::user_role])
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM users
      WHERE users.id = auth.uid()
      AND users.role_system = ANY (ARRAY['Admin'::user_role, 'Manager'::user_role])
    )
  );

CREATE POLICY "Staff can delete position assignments"
  ON user_positions FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM users
      WHERE users.id = auth.uid()
      AND users.role_system = ANY (ARRAY['Admin'::user_role, 'Manager'::user_role])
    )
  );
