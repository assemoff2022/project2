/*
  # Update course RLS policies to use sub_roles

  1. Changes
    - Drop old RLS policies that use company_roles via role_id
    - Create new RLS policies that use sub_roles via sub_role_id
  
  2. Security
    - Ensures courses and course_content are accessible based on sub_roles
*/

-- Drop old policies for courses
DROP POLICY IF EXISTS "Users can view published courses targeted to their role" ON courses;
DROP POLICY IF EXISTS "Users can view published courses targeted to their sub role" ON courses;

-- Create new policy that uses sub_roles via user.sub_role_id
CREATE POLICY "Users can view published courses targeted to their sub role"
ON courses
FOR SELECT
TO authenticated
USING (
  is_published = true
  AND (
    EXISTS (
      SELECT 1 FROM course_target_roles ctr
      INNER JOIN users u ON u.id = auth.uid()
      WHERE ctr.course_id = courses.id
      AND ctr.role_id = u.sub_role_id
    )
    OR NOT EXISTS (
      SELECT 1 FROM course_target_roles ctr2
      WHERE ctr2.course_id = courses.id
    )
  )
);

-- Drop old policies for course_content
DROP POLICY IF EXISTS "Users can view content for courses they have access to" ON course_content;

-- Create new policy that uses sub_roles via user.sub_role_id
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
      EXISTS (
        SELECT 1 FROM course_target_roles ctr
        INNER JOIN users u ON u.id = auth.uid()
        WHERE ctr.course_id = c.id
        AND ctr.role_id = u.sub_role_id
      )
      OR NOT EXISTS (
        SELECT 1 FROM course_target_roles ctr2
        WHERE ctr2.course_id = c.id
      )
    )
  )
);
