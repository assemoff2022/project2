/*
  # Fix Simulator Admin Access and Formateur View

  ## Changes
  1. Update RLS policies to allow Admins to manage all simulator resources
  2. Ensure Formateurs can view ALL quiz attempts and task submissions (including from Closers)
  
  ## Updated Tables
  - `simulator_quizzes` - Admins can now manage quizzes
  - `simulator_quiz_questions` - Admins can now manage questions
  - `simulator_quiz_attempts` - Admins and Formateurs can view all attempts
  - `simulator_quiz_responses` - Admins and Formateurs can view all responses
  - `simulator_tasks` - Admins can now manage tasks
  - `simulator_task_submissions` - Admins and Formateurs can view all submissions
  
  ## Security
  - Maintains restrictive access for trainees (only own data)
  - Adds Admin role to all management policies
  - Ensures Formateurs can see submissions from all roles (Closer, Community Manager)
*/

-- Drop and recreate policies for simulator_quizzes
DROP POLICY IF EXISTS "Formateurs can manage quizzes" ON simulator_quizzes;

CREATE POLICY "Formateurs and Admins can manage quizzes"
  ON simulator_quizzes FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM users 
      WHERE users.id = auth.uid() 
      AND users.role_system IN ('Formateur', 'Admin')
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM users 
      WHERE users.id = auth.uid() 
      AND users.role_system IN ('Formateur', 'Admin')
    )
  );

-- Drop and recreate policies for simulator_quiz_questions
DROP POLICY IF EXISTS "Formateurs can manage quiz questions" ON simulator_quiz_questions;

CREATE POLICY "Formateurs and Admins can manage quiz questions"
  ON simulator_quiz_questions FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM users 
      WHERE users.id = auth.uid() 
      AND users.role_system IN ('Formateur', 'Admin')
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM users 
      WHERE users.id = auth.uid() 
      AND users.role_system IN ('Formateur', 'Admin')
    )
  );

-- Drop and recreate policies for simulator_quiz_attempts
DROP POLICY IF EXISTS "Formateurs can view all attempts" ON simulator_quiz_attempts;
DROP POLICY IF EXISTS "Formateurs can update attempts for validation" ON simulator_quiz_attempts;

CREATE POLICY "Formateurs and Admins can view all attempts"
  ON simulator_quiz_attempts FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM users 
      WHERE users.id = auth.uid() 
      AND users.role_system IN ('Formateur', 'Admin')
    )
  );

CREATE POLICY "Formateurs and Admins can update attempts for validation"
  ON simulator_quiz_attempts FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM users 
      WHERE users.id = auth.uid() 
      AND users.role_system IN ('Formateur', 'Admin')
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM users 
      WHERE users.id = auth.uid() 
      AND users.role_system IN ('Formateur', 'Admin')
    )
  );

-- Drop and recreate policies for simulator_quiz_responses
DROP POLICY IF EXISTS "Formateurs can view all responses" ON simulator_quiz_responses;
DROP POLICY IF EXISTS "Formateurs can update responses for validation" ON simulator_quiz_responses;

CREATE POLICY "Formateurs and Admins can view all responses"
  ON simulator_quiz_responses FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM users 
      WHERE users.id = auth.uid() 
      AND users.role_system IN ('Formateur', 'Admin')
    )
  );

CREATE POLICY "Formateurs and Admins can update responses for validation"
  ON simulator_quiz_responses FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM users 
      WHERE users.id = auth.uid() 
      AND users.role_system IN ('Formateur', 'Admin')
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM users 
      WHERE users.id = auth.uid() 
      AND users.role_system IN ('Formateur', 'Admin')
    )
  );

-- Drop and recreate policies for simulator_tasks
DROP POLICY IF EXISTS "Formateurs can manage tasks" ON simulator_tasks;

CREATE POLICY "Formateurs and Admins can manage tasks"
  ON simulator_tasks FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM users 
      WHERE users.id = auth.uid() 
      AND users.role_system IN ('Formateur', 'Admin')
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM users 
      WHERE users.id = auth.uid() 
      AND users.role_system IN ('Formateur', 'Admin')
    )
  );

-- Drop and recreate policies for simulator_task_submissions
DROP POLICY IF EXISTS "Formateurs can view all submissions" ON simulator_task_submissions;
DROP POLICY IF EXISTS "Formateurs can update submissions for validation" ON simulator_task_submissions;

CREATE POLICY "Formateurs and Admins can view all submissions"
  ON simulator_task_submissions FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM users 
      WHERE users.id = auth.uid() 
      AND users.role_system IN ('Formateur', 'Admin')
    )
  );

CREATE POLICY "Formateurs and Admins can update submissions for validation"
  ON simulator_task_submissions FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM users 
      WHERE users.id = auth.uid() 
      AND users.role_system IN ('Formateur', 'Admin')
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM users 
      WHERE users.id = auth.uid() 
      AND users.role_system IN ('Formateur', 'Admin')
    )
  );