/*
  # Create Comprehensive Training Simulator System

  ## Overview
  Complete role-based training simulator with Telegram-style interfaces for Closer sales training 
  and Community Manager task training.

  ## New Tables

  ### 1. `simulator_quizzes`
  Quizzes created by trainers (Formateurs) for Closer trainees
  - `id` (uuid, primary key)
  - `title` (text) - Quiz name
  - `description` (text) - Quiz description
  - `difficulty_level` (integer) - 1-5 difficulty rating
  - `time_limit_minutes` (integer) - Timer duration in minutes
  - `passing_score` (integer) - Minimum score to pass (0-100)
  - `order_index` (integer) - Sequential order of quizzes
  - `created_by` (uuid) - Formateur who created it
  - `is_active` (boolean) - Whether quiz is currently available
  - `created_at` (timestamptz)
  - `updated_at` (timestamptz)

  ### 2. `simulator_quiz_questions`
  Questions within each quiz for Closer training
  - `id` (uuid, primary key)
  - `quiz_id` (uuid) - Foreign key to simulator_quizzes
  - `question_text` (text) - The question/scenario presented
  - `question_type` (text) - 'open_ended', 'multiple_choice', 'sales_scenario'
  - `correct_answer` (text) - Expected answer or key points (nullable for open-ended)
  - `points` (integer) - Points awarded for correct answer
  - `order_index` (integer) - Order within quiz
  - `hints` (text) - Optional hints for trainee
  - `created_at` (timestamptz)

  ### 3. `simulator_quiz_attempts`
  Trainee attempts at quizzes
  - `id` (uuid, primary key)
  - `quiz_id` (uuid) - Foreign key to simulator_quizzes
  - `trainee_id` (uuid) - Foreign key to users
  - `status` (text) - 'in_progress', 'completed', 'pending_validation', 'approved', 'rejected'
  - `score` (integer) - Final score (0-100)
  - `time_started` (timestamptz)
  - `time_completed` (timestamptz)
  - `validated_by` (uuid) - Formateur who validated (nullable)
  - `validated_at` (timestamptz)
  - `feedback` (text) - Formateur feedback
  - `created_at` (timestamptz)
  - `updated_at` (timestamptz)

  ### 4. `simulator_quiz_responses`
  Individual responses to quiz questions
  - `id` (uuid, primary key)
  - `attempt_id` (uuid) - Foreign key to simulator_quiz_attempts
  - `question_id` (uuid) - Foreign key to simulator_quiz_questions
  - `response_text` (text) - Trainee's response
  - `is_correct` (boolean) - Whether response is correct (nullable for pending validation)
  - `points_earned` (integer) - Points earned for this response
  - `formateur_notes` (text) - Formateur's evaluation notes
  - `responded_at` (timestamptz)
  - `created_at` (timestamptz)

  ### 5. `simulator_tasks`
  Tasks created by trainers for Community Manager trainees
  - `id` (uuid, primary key)
  - `title` (text) - Task name
  - `description` (text) - Task instructions
  - `task_number` (integer) - Sequential task number (Task 1, Task 2, etc.)
  - `required_elements` (jsonb) - Required elements (text, emojis, images, etc.)
  - `example_content` (text) - Example or reference content
  - `is_active` (boolean) - Whether task is currently available
  - `created_by` (uuid) - Formateur who created it
  - `created_at` (timestamptz)
  - `updated_at` (timestamptz)

  ### 6. `simulator_task_submissions`
  Community Manager task submissions
  - `id` (uuid, primary key)
  - `task_id` (uuid) - Foreign key to simulator_tasks
  - `trainee_id` (uuid) - Foreign key to users
  - `status` (text) - 'draft', 'submitted', 'pending_validation', 'approved', 'rejected'
  - `submission_data` (jsonb) - Contains text, emojis, image URLs
  - `submitted_at` (timestamptz)
  - `validated_by` (uuid) - Formateur who validated (nullable)
  - `validated_at` (timestamptz)
  - `feedback` (text) - Formateur feedback
  - `created_at` (timestamptz)
  - `updated_at` (timestamptz)

  ## Security
  - Enable RLS on all tables
  - Formateurs can create and manage all content
  - Trainees can only access their own attempts and submissions
  - Proper validation controls to prevent unauthorized progression
*/

-- Create simulator_quizzes table
CREATE TABLE IF NOT EXISTS simulator_quizzes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  description text,
  difficulty_level integer NOT NULL DEFAULT 1 CHECK (difficulty_level BETWEEN 1 AND 5),
  time_limit_minutes integer NOT NULL DEFAULT 30,
  passing_score integer NOT NULL DEFAULT 70 CHECK (passing_score BETWEEN 0 AND 100),
  order_index integer NOT NULL DEFAULT 0,
  created_by uuid REFERENCES users(id) ON DELETE SET NULL,
  is_active boolean DEFAULT true,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Create simulator_quiz_questions table
CREATE TABLE IF NOT EXISTS simulator_quiz_questions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  quiz_id uuid NOT NULL REFERENCES simulator_quizzes(id) ON DELETE CASCADE,
  question_text text NOT NULL,
  question_type text NOT NULL DEFAULT 'open_ended' CHECK (question_type IN ('open_ended', 'multiple_choice', 'sales_scenario')),
  correct_answer text,
  points integer NOT NULL DEFAULT 10,
  order_index integer NOT NULL DEFAULT 0,
  hints text,
  created_at timestamptz DEFAULT now()
);

-- Create simulator_quiz_attempts table
CREATE TABLE IF NOT EXISTS simulator_quiz_attempts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  quiz_id uuid NOT NULL REFERENCES simulator_quizzes(id) ON DELETE CASCADE,
  trainee_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'in_progress' CHECK (status IN ('in_progress', 'completed', 'pending_validation', 'approved', 'rejected')),
  score integer DEFAULT 0 CHECK (score BETWEEN 0 AND 100),
  time_started timestamptz DEFAULT now(),
  time_completed timestamptz,
  validated_by uuid REFERENCES users(id) ON DELETE SET NULL,
  validated_at timestamptz,
  feedback text,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Create simulator_quiz_responses table
CREATE TABLE IF NOT EXISTS simulator_quiz_responses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  attempt_id uuid NOT NULL REFERENCES simulator_quiz_attempts(id) ON DELETE CASCADE,
  question_id uuid NOT NULL REFERENCES simulator_quiz_questions(id) ON DELETE CASCADE,
  response_text text NOT NULL,
  is_correct boolean,
  points_earned integer DEFAULT 0,
  formateur_notes text,
  responded_at timestamptz DEFAULT now(),
  created_at timestamptz DEFAULT now()
);

-- Create simulator_tasks table
CREATE TABLE IF NOT EXISTS simulator_tasks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  description text NOT NULL,
  task_number integer NOT NULL,
  required_elements jsonb DEFAULT '{"text": true, "emojis": false, "images": false}'::jsonb,
  example_content text,
  is_active boolean DEFAULT true,
  created_by uuid REFERENCES users(id) ON DELETE SET NULL,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Create simulator_task_submissions table
CREATE TABLE IF NOT EXISTS simulator_task_submissions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  task_id uuid NOT NULL REFERENCES simulator_tasks(id) ON DELETE CASCADE,
  trainee_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'submitted', 'pending_validation', 'approved', 'rejected')),
  submission_data jsonb DEFAULT '{}'::jsonb,
  submitted_at timestamptz,
  validated_by uuid REFERENCES users(id) ON DELETE SET NULL,
  validated_at timestamptz,
  feedback text,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Enable RLS
ALTER TABLE simulator_quizzes ENABLE ROW LEVEL SECURITY;
ALTER TABLE simulator_quiz_questions ENABLE ROW LEVEL SECURITY;
ALTER TABLE simulator_quiz_attempts ENABLE ROW LEVEL SECURITY;
ALTER TABLE simulator_quiz_responses ENABLE ROW LEVEL SECURITY;
ALTER TABLE simulator_tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE simulator_task_submissions ENABLE ROW LEVEL SECURITY;

-- RLS Policies for simulator_quizzes
CREATE POLICY "Formateurs can manage quizzes"
  ON simulator_quizzes FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM users 
      WHERE users.id = auth.uid() 
      AND users.role_system = 'Formateur'
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM users 
      WHERE users.id = auth.uid() 
      AND users.role_system = 'Formateur'
    )
  );

CREATE POLICY "Trainees can view active quizzes"
  ON simulator_quizzes FOR SELECT
  TO authenticated
  USING (is_active = true);

-- RLS Policies for simulator_quiz_questions
CREATE POLICY "Formateurs can manage quiz questions"
  ON simulator_quiz_questions FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM users 
      WHERE users.id = auth.uid() 
      AND users.role_system = 'Formateur'
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM users 
      WHERE users.id = auth.uid() 
      AND users.role_system = 'Formateur'
    )
  );

CREATE POLICY "Trainees can view questions of active quizzes"
  ON simulator_quiz_questions FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM simulator_quizzes 
      WHERE simulator_quizzes.id = quiz_id 
      AND simulator_quizzes.is_active = true
    )
  );

-- RLS Policies for simulator_quiz_attempts
CREATE POLICY "Formateurs can view all attempts"
  ON simulator_quiz_attempts FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM users 
      WHERE users.id = auth.uid() 
      AND users.role_system = 'Formateur'
    )
  );

CREATE POLICY "Formateurs can update attempts for validation"
  ON simulator_quiz_attempts FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM users 
      WHERE users.id = auth.uid() 
      AND users.role_system = 'Formateur'
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM users 
      WHERE users.id = auth.uid() 
      AND users.role_system = 'Formateur'
    )
  );

CREATE POLICY "Trainees can view own attempts"
  ON simulator_quiz_attempts FOR SELECT
  TO authenticated
  USING (trainee_id = auth.uid());

CREATE POLICY "Trainees can create attempts"
  ON simulator_quiz_attempts FOR INSERT
  TO authenticated
  WITH CHECK (trainee_id = auth.uid());

CREATE POLICY "Trainees can update own attempts"
  ON simulator_quiz_attempts FOR UPDATE
  TO authenticated
  USING (trainee_id = auth.uid())
  WITH CHECK (trainee_id = auth.uid());

-- RLS Policies for simulator_quiz_responses
CREATE POLICY "Formateurs can view all responses"
  ON simulator_quiz_responses FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM users 
      WHERE users.id = auth.uid() 
      AND users.role_system = 'Formateur'
    )
  );

CREATE POLICY "Formateurs can update responses for grading"
  ON simulator_quiz_responses FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM users 
      WHERE users.id = auth.uid() 
      AND users.role_system = 'Formateur'
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM users 
      WHERE users.id = auth.uid() 
      AND users.role_system = 'Formateur'
    )
  );

CREATE POLICY "Trainees can view own responses"
  ON simulator_quiz_responses FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM simulator_quiz_attempts 
      WHERE simulator_quiz_attempts.id = attempt_id 
      AND simulator_quiz_attempts.trainee_id = auth.uid()
    )
  );

CREATE POLICY "Trainees can create responses"
  ON simulator_quiz_responses FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM simulator_quiz_attempts 
      WHERE simulator_quiz_attempts.id = attempt_id 
      AND simulator_quiz_attempts.trainee_id = auth.uid()
    )
  );

-- RLS Policies for simulator_tasks
CREATE POLICY "Formateurs can manage tasks"
  ON simulator_tasks FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM users 
      WHERE users.id = auth.uid() 
      AND users.role_system = 'Formateur'
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM users 
      WHERE users.id = auth.uid() 
      AND users.role_system = 'Formateur'
    )
  );

CREATE POLICY "Trainees can view active tasks"
  ON simulator_tasks FOR SELECT
  TO authenticated
  USING (is_active = true);

-- RLS Policies for simulator_task_submissions
CREATE POLICY "Formateurs can view all submissions"
  ON simulator_task_submissions FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM users 
      WHERE users.id = auth.uid() 
      AND users.role_system = 'Formateur'
    )
  );

CREATE POLICY "Formateurs can update submissions for validation"
  ON simulator_task_submissions FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM users 
      WHERE users.id = auth.uid() 
      AND users.role_system = 'Formateur'
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM users 
      WHERE users.id = auth.uid() 
      AND users.role_system = 'Formateur'
    )
  );

CREATE POLICY "Trainees can view own submissions"
  ON simulator_task_submissions FOR SELECT
  TO authenticated
  USING (trainee_id = auth.uid());

CREATE POLICY "Trainees can create submissions"
  ON simulator_task_submissions FOR INSERT
  TO authenticated
  WITH CHECK (trainee_id = auth.uid());

CREATE POLICY "Trainees can update own submissions"
  ON simulator_task_submissions FOR UPDATE
  TO authenticated
  USING (trainee_id = auth.uid())
  WITH CHECK (trainee_id = auth.uid());

-- Create indexes for performance
CREATE INDEX IF NOT EXISTS idx_quiz_questions_quiz_id ON simulator_quiz_questions(quiz_id);
CREATE INDEX IF NOT EXISTS idx_quiz_attempts_trainee_id ON simulator_quiz_attempts(trainee_id);
CREATE INDEX IF NOT EXISTS idx_quiz_attempts_status ON simulator_quiz_attempts(status);
CREATE INDEX IF NOT EXISTS idx_quiz_responses_attempt_id ON simulator_quiz_responses(attempt_id);
CREATE INDEX IF NOT EXISTS idx_task_submissions_trainee_id ON simulator_task_submissions(trainee_id);
CREATE INDEX IF NOT EXISTS idx_task_submissions_status ON simulator_task_submissions(status);
