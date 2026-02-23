/*
  # Fix Sub-Roles Visibility for All Users

  1. Problem
    - Sub-roles table has restrictive RLS that only allows users with "users" permission to view
    - This prevents participants from seeing available quizzes for their sub-role
    - All users need to see sub-roles to access their quizzes

  2. Solution
    - Allow all authenticated users to view sub-roles
    - Keep edit/delete permissions restricted to users with proper permissions

  3. Security
    - Everyone can view sub-roles (read-only)
    - Only users with permissions can create/edit/delete sub-roles
*/

-- Drop old restrictive policy
DROP POLICY IF EXISTS "Users with view permission can see sub roles" ON sub_roles;

-- Create new policy allowing all authenticated users to view sub-roles
CREATE POLICY "All authenticated users can view sub roles"
  ON sub_roles FOR SELECT
  TO authenticated
  USING (true);
