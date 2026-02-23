/*
  # Update course management permissions for all roles except Participants and Employé

  1. Changes
    - Drop existing course management policies that only allow Admin and Formateur
    - Create new policies that allow all roles EXCEPT Participant and Employé to:
      - Create, read, update, and delete courses
      - Manage course content
      - Manage course target roles
    - Participant and Employé roles only have read access to published courses
  
  2. Security
    - Maintains RLS on all course-related tables
    - Participants and Employé users can only view published courses
    - All other roles have full admin access to create and manage formations
*/

-- Drop old policy for courses
DROP POLICY IF EXISTS "Formateurs and Admins can manage courses" ON courses;

-- Create new policy that allows all roles except Participant and Employé to manage courses
CREATE POLICY "Non-participant roles can manage courses"
ON courses
FOR ALL
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM users
    WHERE users.id = auth.uid()
    AND users.role_system NOT IN ('Participant', 'Employé')
  )
);

-- Drop old policy for course_content
DROP POLICY IF EXISTS "Formateurs and Admins can manage course content" ON course_content;

-- Create new policy that allows all roles except Participant and Employé to manage course content
CREATE POLICY "Non-participant roles can manage course content"
ON course_content
FOR ALL
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM users
    WHERE users.id = auth.uid()
    AND users.role_system NOT IN ('Participant', 'Employé')
  )
);

-- Drop old policy for course_target_roles
DROP POLICY IF EXISTS "Formateurs and Admins can manage course target roles" ON course_target_roles;

-- Create new policy that allows all roles except Participant and Employé to manage course target roles
CREATE POLICY "Non-participant roles can manage course target roles"
ON course_target_roles
FOR ALL
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM users
    WHERE users.id = auth.uid()
    AND users.role_system NOT IN ('Participant', 'Employé')
  )
);

-- Drop old policy for course_enrollments
DROP POLICY IF EXISTS "Formateurs and Admins can manage enrollments" ON course_enrollments;

-- Create new policy that allows all roles except Participant and Employé to manage enrollments
CREATE POLICY "Non-participant roles can manage enrollments"
ON course_enrollments
FOR ALL
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM users
    WHERE users.id = auth.uid()
    AND users.role_system NOT IN ('Participant', 'Employé')
  )
  OR user_id = auth.uid()
);

-- Drop old policy for content_completions
DROP POLICY IF EXISTS "Formateurs and Admins can manage content completions" ON content_completions;

-- Create new policy that allows all roles except Participant and Employé to manage content completions
CREATE POLICY "Non-participant roles can manage content completions"
ON content_completions
FOR ALL
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM users
    WHERE users.id = auth.uid()
    AND users.role_system NOT IN ('Participant', 'Employé')
  )
  OR user_id = auth.uid()
);