/*
  # Comprehensive Training Management System

  ## Overview
  Complete Learning Management System (LMS) with role-based course access, 
  multi-format content support, and progress tracking.

  ## Tables Created

  ### 1. courses
  Main course/formation table with all metadata

  ### 2. course_target_roles
  Many-to-many relationship between courses and roles

  ### 3. course_content
  Individual content items within a course (ordered)

  ### 4. course_enrollments
  Track which users are enrolled in which courses

  ### 5. content_completions
  Track completion of individual content items

  ## Security
  - RLS enabled on all tables
  - Formateurs can create and manage all courses
  - Users can only view courses targeted to their role
  - Users can track their own progress
  - Admins have full access
*/

-- Create courses table
CREATE TABLE IF NOT EXISTS courses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  description text NOT NULL,
  thumbnail_url text,
  created_by uuid REFERENCES users(id) ON DELETE SET NULL,
  duration_minutes integer DEFAULT 0,
  difficulty_level text DEFAULT 'Intermédiaire',
  is_published boolean DEFAULT false,
  category text,
  tags text[] DEFAULT '{}',
  order_index integer DEFAULT 0,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Create course_target_roles table
CREATE TABLE IF NOT EXISTS course_target_roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  course_id uuid NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
  role_id uuid NOT NULL REFERENCES roles(id) ON DELETE CASCADE,
  created_at timestamptz DEFAULT now(),
  UNIQUE(course_id, role_id)
);

-- Create course_content table
CREATE TABLE IF NOT EXISTS course_content (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  course_id uuid NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
  title text NOT NULL,
  description text,
  content_type text NOT NULL,
  content_url text,
  text_content text,
  duration_minutes integer DEFAULT 0,
  order_index integer DEFAULT 0,
  is_required boolean DEFAULT true,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  CONSTRAINT valid_content_type CHECK (content_type IN ('youtube', 'video', 'pdf', 'text', 'file'))
);

-- Create course_enrollments table
CREATE TABLE IF NOT EXISTS course_enrollments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  course_id uuid NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
  enrolled_at timestamptz DEFAULT now(),
  started_at timestamptz,
  completed_at timestamptz,
  completion_percentage integer DEFAULT 0,
  last_accessed_at timestamptz,
  UNIQUE(user_id, course_id)
);

-- Create content_completions table
CREATE TABLE IF NOT EXISTS content_completions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  content_id uuid NOT NULL REFERENCES course_content(id) ON DELETE CASCADE,
  completed_at timestamptz DEFAULT now(),
  time_spent_minutes integer DEFAULT 0,
  UNIQUE(user_id, content_id)
);

-- Enable RLS on all tables
ALTER TABLE courses ENABLE ROW LEVEL SECURITY;
ALTER TABLE course_target_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE course_content ENABLE ROW LEVEL SECURITY;
ALTER TABLE course_enrollments ENABLE ROW LEVEL SECURITY;
ALTER TABLE content_completions ENABLE ROW LEVEL SECURITY;

-- Policies for courses table
CREATE POLICY "Formateurs and Admins can manage courses"
  ON courses FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM users
      WHERE users.id = auth.uid()
      AND users.role_system IN ('Admin'::user_role, 'Formateur'::user_role)
    )
  );

CREATE POLICY "Users can view published courses targeted to their role"
  ON courses FOR SELECT
  TO authenticated
  USING (
    is_published = true
    AND (
      EXISTS (
        SELECT 1 FROM users u
        JOIN roles r ON r.name = u.role_system::text
        JOIN course_target_roles ctr ON ctr.role_id = r.id
        WHERE u.id = auth.uid()
        AND ctr.course_id = courses.id
      )
      OR EXISTS (
        SELECT 1 FROM users
        WHERE users.id = auth.uid()
        AND users.role_system IN ('Admin'::user_role, 'Formateur'::user_role)
      )
    )
  );

-- Policies for course_target_roles table
CREATE POLICY "Formateurs and Admins can manage course target roles"
  ON course_target_roles FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM users
      WHERE users.id = auth.uid()
      AND users.role_system IN ('Admin'::user_role, 'Formateur'::user_role)
    )
  );

CREATE POLICY "Users can view target roles for their courses"
  ON course_target_roles FOR SELECT
  TO authenticated
  USING (true);

-- Policies for course_content table
CREATE POLICY "Formateurs and Admins can manage course content"
  ON course_content FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM users
      WHERE users.id = auth.uid()
      AND users.role_system IN ('Admin'::user_role, 'Formateur'::user_role)
    )
  );

CREATE POLICY "Users can view content for courses they have access to"
  ON course_content FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM courses c
      WHERE c.id = course_content.course_id
      AND c.is_published = true
      AND (
        EXISTS (
          SELECT 1 FROM users u
          JOIN roles r ON r.name = u.role_system::text
          JOIN course_target_roles ctr ON ctr.role_id = r.id
          WHERE u.id = auth.uid()
          AND ctr.course_id = c.id
        )
        OR EXISTS (
          SELECT 1 FROM users
          WHERE users.id = auth.uid()
          AND users.role_system IN ('Admin'::user_role, 'Formateur'::user_role)
        )
      )
    )
  );

-- Policies for course_enrollments table
CREATE POLICY "Users can manage their own enrollments"
  ON course_enrollments FOR ALL
  TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

CREATE POLICY "Formateurs and Admins can view all enrollments"
  ON course_enrollments FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM users
      WHERE users.id = auth.uid()
      AND users.role_system IN ('Admin'::user_role, 'Formateur'::user_role)
    )
  );

-- Policies for content_completions table
CREATE POLICY "Users can manage their own content completions"
  ON content_completions FOR ALL
  TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

CREATE POLICY "Formateurs and Admins can view all completions"
  ON content_completions FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM users
      WHERE users.id = auth.uid()
      AND users.role_system IN ('Admin'::user_role, 'Formateur'::user_role)
    )
  );

-- Create indexes for better performance
CREATE INDEX IF NOT EXISTS idx_courses_created_by ON courses(created_by);
CREATE INDEX IF NOT EXISTS idx_courses_is_published ON courses(is_published);
CREATE INDEX IF NOT EXISTS idx_course_target_roles_course_id ON course_target_roles(course_id);
CREATE INDEX IF NOT EXISTS idx_course_target_roles_role_id ON course_target_roles(role_id);
CREATE INDEX IF NOT EXISTS idx_course_content_course_id ON course_content(course_id);
CREATE INDEX IF NOT EXISTS idx_course_enrollments_user_id ON course_enrollments(user_id);
CREATE INDEX IF NOT EXISTS idx_course_enrollments_course_id ON course_enrollments(course_id);
CREATE INDEX IF NOT EXISTS idx_content_completions_user_id ON content_completions(user_id);
CREATE INDEX IF NOT EXISTS idx_content_completions_content_id ON content_completions(content_id);

-- Function to automatically update course completion percentage
CREATE OR REPLACE FUNCTION update_course_completion_percentage()
RETURNS TRIGGER AS $$
DECLARE
  total_required_content integer;
  completed_content integer;
  target_course_id uuid;
  new_percentage integer;
BEGIN
  SELECT course_id INTO target_course_id
  FROM course_content
  WHERE id = NEW.content_id;

  SELECT COUNT(*) INTO total_required_content
  FROM course_content
  WHERE course_id = target_course_id
  AND is_required = true;

  SELECT COUNT(DISTINCT cc.content_id) INTO completed_content
  FROM content_completions cc
  JOIN course_content c ON c.id = cc.content_id
  WHERE cc.user_id = NEW.user_id
  AND c.course_id = target_course_id
  AND c.is_required = true;

  IF total_required_content > 0 THEN
    new_percentage := (completed_content * 100) / total_required_content;
  ELSE
    new_percentage := 0;
  END IF;

  INSERT INTO course_enrollments (user_id, course_id, enrolled_at, started_at, completion_percentage, last_accessed_at)
  VALUES (NEW.user_id, target_course_id, now(), now(), new_percentage, now())
  ON CONFLICT (user_id, course_id)
  DO UPDATE SET
    completion_percentage = new_percentage,
    last_accessed_at = now(),
    completed_at = CASE
      WHEN new_percentage = 100 THEN now()
      ELSE course_enrollments.completed_at
    END;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE TRIGGER trigger_update_course_completion
  AFTER INSERT ON content_completions
  FOR EACH ROW
  EXECUTE FUNCTION update_course_completion_percentage();
