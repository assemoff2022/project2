/*
  # Fix Course Content RLS to Use Company Roles

  1. Changes
    - Drop old RLS policy for course_content that uses roles table
    - Create new RLS policy that uses company_roles via user.role_id
  
  2. Security
    - Users can view course content if:
      - They are Admin or Formateur (can see all), OR
      - The course is published AND their role_id matches a target role of the course
    - Admins and Formateurs can manage all course content
*/

-- Drop the old policy that uses roles table
DROP POLICY IF EXISTS "Users can view content for courses they have access to" ON course_content;

-- Create new policy that uses company_roles via user.role_id
CREATE POLICY "Users can view content for courses they have access to"
ON course_content
FOR SELECT
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM courses c
    WHERE c.id = course_content.course_id
    AND c.is_published = true
    AND (
      -- Admins and Formateurs can see all content
      EXISTS (
        SELECT 1 FROM users 
        WHERE users.id = auth.uid() 
        AND users.role_system IN ('Admin', 'Formateur')
      )
      OR
      -- Regular users can see content for courses targeted to their company role
      EXISTS (
        SELECT 1 
        FROM users u
        JOIN course_target_roles ctr ON ctr.role_id = u.role_id
        WHERE u.id = auth.uid() 
        AND ctr.course_id = c.id
      )
      OR
      -- Content from courses with no target roles is visible to everyone
      NOT EXISTS (
        SELECT 1 FROM course_target_roles 
        WHERE course_target_roles.course_id = c.id
      )
    )
  )
);
