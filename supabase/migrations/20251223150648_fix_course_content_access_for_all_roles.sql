/*
  # Fix Course Content Access
  
  Allow all authenticated users to view course content without restrictions.
  This fixes the blank page issue when viewing formations with video content.
*/

-- Drop existing restrictive SELECT policy
DROP POLICY IF EXISTS "Users can view content for courses they have access to" ON course_content;

-- Create simple policy allowing all authenticated users to view course content
CREATE POLICY "All authenticated can view course content"
  ON course_content FOR SELECT
  TO authenticated
  USING (true);
