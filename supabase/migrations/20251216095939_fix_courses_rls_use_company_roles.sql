/*
  # Fix Courses RLS to Use Company Roles

  1. Changes
    - Drop old RLS policy that uses roles table
    - Create new RLS policy that uses company_roles via user.role_id
  
  2. Security
    - Users can view published courses if:
      - They are Admin or Formateur (can see all), OR
      - Their role_id matches a target role of the course
    - Admins and Formateurs can manage all courses
*/

-- Drop the old policy that uses roles table
DROP POLICY IF EXISTS "Users can view published courses targeted to their role" ON courses;

-- Create new policy that uses company_roles via user.role_id
CREATE POLICY "Users can view published courses targeted to their role"
ON courses
FOR SELECT
TO authenticated
USING (
  is_published = true AND (
    -- Admins and Formateurs can see all courses
    EXISTS (
      SELECT 1 FROM users 
      WHERE users.id = auth.uid() 
      AND users.role_system IN ('Admin', 'Formateur')
    )
    OR
    -- Regular users can see courses targeted to their company role
    EXISTS (
      SELECT 1 
      FROM users u
      JOIN course_target_roles ctr ON ctr.role_id = u.role_id
      WHERE u.id = auth.uid() 
      AND ctr.course_id = courses.id
    )
    OR
    -- Courses with no target roles are visible to everyone
    NOT EXISTS (
      SELECT 1 FROM course_target_roles 
      WHERE course_target_roles.course_id = courses.id
    )
  )
);
