/*
  # HR Training & Candidate Management System - Complete Schema

  ## Overview
  Complete internal application for CV management, training, evaluation, and job assignment.
  
  ## New Tables

  ### 1. Users (Authentication & Role Management)
    - `id` (uuid, primary key, references auth.users)
    - `email` (text, unique)
    - `first_name` (text)
    - `last_name` (text)
    - `role_system` (text: Admin, Manager, Formateur, Senior, Employé, Candidate)
    - `phone` (text, optional)
    - `created_at` (timestamptz)
    - `updated_at` (timestamptz)

  ### 2. Candidates (Neutral Profile)
    - `id` (uuid, primary key)
    - `user_id` (uuid, references users, nullable for CV-only entries)
    - `first_name` (text)
    - `last_name` (text)
    - `email` (text, unique)
    - `phone` (text)
    - `languages` (text[])
    - `general_experience` (text)
    - `availability` (text)
    - `status` (text: CV reçu, À analyser, À contacter, etc.)
    - `assigned_position_id` (uuid, nullable)
    - `source` (text: Upload, Email, WhatsApp, Scan, Interne)
    - `internal_notes` (text)
    - `tags` (text[])
    - `suggested_position` (text, informational only)
    - `created_at` (timestamptz)
    - `updated_at` (timestamptz)

  ### 3. CVFiles (Document Storage)
    - `id` (uuid, primary key)
    - `candidate_id` (uuid, references candidates)
    - `file_url` (text)
    - `file_name` (text)
    - `file_type` (text)
    - `uploaded_by` (uuid, references users)
    - `created_at` (timestamptz)

  ### 4. CandidateStatusHistory (Audit Trail)
    - `id` (uuid, primary key)
    - `candidate_id` (uuid, references candidates)
    - `old_status` (text)
    - `new_status` (text)
    - `changed_by` (uuid, references users)
    - `comment` (text)
    - `created_at` (timestamptz)

  ### 5. Positions (Dynamic Job Positions)
    - `id` (uuid, primary key)
    - `name` (text)
    - `description` (text)
    - `required_skills` (text[])
    - `is_active` (boolean)
    - `created_by` (uuid, references users)
    - `created_at` (timestamptz)
    - `updated_at` (timestamptz)

  ### 6. Trainings (Training Programs)
    - `id` (uuid, primary key)
    - `name` (text)
    - `description` (text)
    - `is_mandatory` (boolean, true for Trading training)
    - `order_index` (integer)
    - `is_active` (boolean)
    - `created_at` (timestamptz)

  ### 7. PositionTrainingLinks (Positions ↔ Trainings)
    - `id` (uuid, primary key)
    - `position_id` (uuid, references positions)
    - `training_id` (uuid, references trainings)
    - `is_required` (boolean)
    - `created_at` (timestamptz)

  ### 8. Levels (Training Levels)
    - `id` (uuid, primary key)
    - `training_id` (uuid, references trainings)
    - `name` (text: N1, N2, N3, etc.)
    - `description` (text)
    - `order_index` (integer)
    - `created_at` (timestamptz)

  ### 9. Lessons (Learning Content)
    - `id` (uuid, primary key)
    - `level_id` (uuid, references levels)
    - `title` (text)
    - `content_type` (text: text, video, pdf, checklist)
    - `content` (text)
    - `video_url` (text, nullable)
    - `pdf_url` (text, nullable)
    - `order_index` (integer)
    - `requires_human_validation` (boolean)
    - `created_at` (timestamptz)

  ### 10. Quizzes (Assessments)
    - `id` (uuid, primary key)
    - `lesson_id` (uuid, references lessons, nullable)
    - `level_id` (uuid, references levels, nullable)
    - `title` (text)
    - `passing_score` (integer)
    - `created_at` (timestamptz)

  ### 11. Questions (Quiz Questions)
    - `id` (uuid, primary key)
    - `quiz_id` (uuid, references quizzes)
    - `question_text` (text)
    - `question_type` (text: multiple_choice, true_false, open_ended)
    - `options` (jsonb, for multiple choice)
    - `correct_answer` (text)
    - `points` (integer)
    - `order_index` (integer)
    - `created_at` (timestamptz)

  ### 12. Attempts (Quiz/Simulator Attempts)
    - `id` (uuid, primary key)
    - `user_id` (uuid, references users)
    - `quiz_id` (uuid, references quizzes, nullable)
    - `simulator_id` (uuid, references simulators, nullable)
    - `score` (integer)
    - `max_score` (integer)
    - `passed` (boolean)
    - `answers` (jsonb)
    - `feedback` (text)
    - `validated_by` (uuid, references users, nullable)
    - `created_at` (timestamptz)

  ### 13. Simulators (Role-Based Simulators)
    - `id` (uuid, primary key)
    - `name` (text)
    - `simulator_type` (text: closer_support, community_manager, technical_assistant)
    - `description` (text)
    - `level_id` (uuid, references levels, nullable)
    - `config` (jsonb, simulator-specific configuration)
    - `created_at` (timestamptz)

  ### 14. Exercises (Simulator Exercises)
    - `id` (uuid, primary key)
    - `simulator_id` (uuid, references simulators)
    - `title` (text)
    - `scenario` (text)
    - `expected_keywords` (text[])
    - `difficulty` (text: easy, medium, hard)
    - `order_index` (integer)
    - `created_at` (timestamptz)

  ### 15. Submissions (Exercise Submissions)
    - `id` (uuid, primary key)
    - `exercise_id` (uuid, references exercises)
    - `user_id` (uuid, references users)
    - `submission_content` (text)
    - `score` (integer)
    - `feedback` (text)
    - `reviewed_by` (uuid, references users, nullable)
    - `created_at` (timestamptz)

  ### 16. WikiArticles (Knowledge Base)
    - `id` (uuid, primary key)
    - `title` (text)
    - `content` (text)
    - `category` (text: telegram, faq, sop, scripts)
    - `tags` (text[])
    - `validated_by` (uuid, references users, nullable)
    - `is_published` (boolean)
    - `created_by` (uuid, references users)
    - `created_at` (timestamptz)
    - `updated_at` (timestamptz)

  ### 17. UserTrainingProgress (Progress Tracking)
    - `id` (uuid, primary key)
    - `user_id` (uuid, references users)
    - `training_id` (uuid, references trainings)
    - `level_id` (uuid, references levels, nullable)
    - `lesson_id` (uuid, references lessons, nullable)
    - `status` (text: not_started, in_progress, completed)
    - `completion_date` (timestamptz, nullable)
    - `updated_at` (timestamptz)

  ### 18. Evaluations (Candidate Evaluations)
    - `id` (uuid, primary key)
    - `candidate_id` (uuid, references candidates)
    - `evaluator_id` (uuid, references users)
    - `trading_training_score` (integer)
    - `simulator_scores` (jsonb)
    - `quiz_scores` (jsonb)
    - `trainer_notes` (text)
    - `decision` (text: Refusé, En formation avancée, Affecté)
    - `assigned_position_id` (uuid, references positions, nullable)
    - `additional_trainings` (uuid[])
    - `created_at` (timestamptz)
    - `updated_at` (timestamptz)

  ### 19. ActivityLogs (Audit System)
    - `id` (uuid, primary key)
    - `user_id` (uuid, references users)
    - `action` (text)
    - `entity_type` (text)
    - `entity_id` (uuid)
    - `details` (jsonb)
    - `ip_address` (text)
    - `created_at` (timestamptz)

  ### 20. Tags (Candidate Tags)
    - `id` (uuid, primary key)
    - `name` (text, unique)
    - `color` (text)
    - `created_at` (timestamptz)

  ## Security
  - Enable RLS on all tables
  - Policies based on role_system for access control
  - Candidates can only view their own data
  - Staff roles (Admin, Manager, Formateur) have full access
*/

-- Create enum types for better data integrity
CREATE TYPE user_role AS ENUM ('Admin', 'Manager', 'Formateur', 'Senior', 'Employé', 'Candidate');
CREATE TYPE candidate_status AS ENUM (
  'CV reçu',
  'À analyser',
  'À contacter',
  'Contacté',
  'Entretien prévu',
  'Absent entretien',
  'Entretien réalisé',
  'Proposé pour formation',
  'En formation',
  'Niveau insuffisant',
  'Refusé',
  'Recruté',
  'Actif'
);
CREATE TYPE cv_source AS ENUM ('Upload', 'Email', 'WhatsApp', 'Scan', 'Interne');
CREATE TYPE content_type AS ENUM ('text', 'video', 'pdf', 'checklist');
CREATE TYPE question_type AS ENUM ('multiple_choice', 'true_false', 'open_ended');
CREATE TYPE simulator_type AS ENUM ('closer_support', 'community_manager', 'technical_assistant');
CREATE TYPE progress_status AS ENUM ('not_started', 'in_progress', 'completed');
CREATE TYPE evaluation_decision AS ENUM ('Refusé', 'En formation avancée', 'Affecté');

-- 1. Users table
CREATE TABLE IF NOT EXISTS users (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email text UNIQUE NOT NULL,
  first_name text NOT NULL,
  last_name text NOT NULL,
  role_system user_role NOT NULL DEFAULT 'Candidate',
  phone text,
  avatar_url text,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- 2. Candidates table
CREATE TABLE IF NOT EXISTS candidates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES users(id) ON DELETE SET NULL,
  first_name text NOT NULL,
  last_name text NOT NULL,
  email text UNIQUE NOT NULL,
  phone text,
  languages text[] DEFAULT '{}',
  general_experience text,
  availability text,
  status candidate_status DEFAULT 'CV reçu',
  assigned_position_id uuid,
  source cv_source DEFAULT 'Upload',
  internal_notes text,
  tags text[] DEFAULT '{}',
  suggested_position text,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- 3. CV Files table
CREATE TABLE IF NOT EXISTS cv_files (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  candidate_id uuid REFERENCES candidates(id) ON DELETE CASCADE NOT NULL,
  file_url text NOT NULL,
  file_name text NOT NULL,
  file_type text,
  uploaded_by uuid REFERENCES users(id) ON DELETE SET NULL,
  created_at timestamptz DEFAULT now()
);

-- 4. Candidate Status History table
CREATE TABLE IF NOT EXISTS candidate_status_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  candidate_id uuid REFERENCES candidates(id) ON DELETE CASCADE NOT NULL,
  old_status text,
  new_status text NOT NULL,
  changed_by uuid REFERENCES users(id) ON DELETE SET NULL,
  comment text,
  created_at timestamptz DEFAULT now()
);

-- 5. Positions table
CREATE TABLE IF NOT EXISTS positions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  description text,
  required_skills text[] DEFAULT '{}',
  is_active boolean DEFAULT true,
  created_by uuid REFERENCES users(id) ON DELETE SET NULL,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- 6. Trainings table
CREATE TABLE IF NOT EXISTS trainings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  description text,
  is_mandatory boolean DEFAULT false,
  order_index integer DEFAULT 0,
  is_active boolean DEFAULT true,
  created_at timestamptz DEFAULT now()
);

-- 7. Position Training Links table
CREATE TABLE IF NOT EXISTS position_training_links (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  position_id uuid REFERENCES positions(id) ON DELETE CASCADE NOT NULL,
  training_id uuid REFERENCES trainings(id) ON DELETE CASCADE NOT NULL,
  is_required boolean DEFAULT true,
  created_at timestamptz DEFAULT now(),
  UNIQUE(position_id, training_id)
);

-- 8. Levels table
CREATE TABLE IF NOT EXISTS levels (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  training_id uuid REFERENCES trainings(id) ON DELETE CASCADE NOT NULL,
  name text NOT NULL,
  description text,
  order_index integer DEFAULT 0,
  created_at timestamptz DEFAULT now()
);

-- 9. Lessons table
CREATE TABLE IF NOT EXISTS lessons (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  level_id uuid REFERENCES levels(id) ON DELETE CASCADE NOT NULL,
  title text NOT NULL,
  content_type content_type DEFAULT 'text',
  content text,
  video_url text,
  pdf_url text,
  order_index integer DEFAULT 0,
  requires_human_validation boolean DEFAULT false,
  created_at timestamptz DEFAULT now()
);

-- 10. Quizzes table
CREATE TABLE IF NOT EXISTS quizzes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  lesson_id uuid REFERENCES lessons(id) ON DELETE CASCADE,
  level_id uuid REFERENCES levels(id) ON DELETE CASCADE,
  title text NOT NULL,
  passing_score integer DEFAULT 70,
  created_at timestamptz DEFAULT now()
);

-- 11. Questions table
CREATE TABLE IF NOT EXISTS questions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  quiz_id uuid REFERENCES quizzes(id) ON DELETE CASCADE NOT NULL,
  question_text text NOT NULL,
  question_type question_type DEFAULT 'multiple_choice',
  options jsonb,
  correct_answer text,
  points integer DEFAULT 1,
  order_index integer DEFAULT 0,
  created_at timestamptz DEFAULT now()
);

-- 12. Attempts table
CREATE TABLE IF NOT EXISTS attempts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES users(id) ON DELETE CASCADE NOT NULL,
  quiz_id uuid REFERENCES quizzes(id) ON DELETE CASCADE,
  simulator_id uuid,
  score integer DEFAULT 0,
  max_score integer NOT NULL,
  passed boolean DEFAULT false,
  answers jsonb,
  feedback text,
  validated_by uuid REFERENCES users(id) ON DELETE SET NULL,
  created_at timestamptz DEFAULT now()
);

-- 13. Simulators table
CREATE TABLE IF NOT EXISTS simulators (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  simulator_type simulator_type NOT NULL,
  description text,
  level_id uuid REFERENCES levels(id) ON DELETE CASCADE,
  config jsonb,
  created_at timestamptz DEFAULT now()
);

-- 14. Exercises table
CREATE TABLE IF NOT EXISTS exercises (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  simulator_id uuid REFERENCES simulators(id) ON DELETE CASCADE NOT NULL,
  title text NOT NULL,
  scenario text NOT NULL,
  expected_keywords text[] DEFAULT '{}',
  difficulty text DEFAULT 'medium',
  order_index integer DEFAULT 0,
  created_at timestamptz DEFAULT now()
);

-- 15. Submissions table
CREATE TABLE IF NOT EXISTS submissions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  exercise_id uuid REFERENCES exercises(id) ON DELETE CASCADE NOT NULL,
  user_id uuid REFERENCES users(id) ON DELETE CASCADE NOT NULL,
  submission_content text NOT NULL,
  score integer,
  feedback text,
  reviewed_by uuid REFERENCES users(id) ON DELETE SET NULL,
  created_at timestamptz DEFAULT now()
);

-- 16. Wiki Articles table
CREATE TABLE IF NOT EXISTS wiki_articles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  content text NOT NULL,
  category text DEFAULT 'general',
  tags text[] DEFAULT '{}',
  validated_by uuid REFERENCES users(id) ON DELETE SET NULL,
  is_published boolean DEFAULT false,
  created_by uuid REFERENCES users(id) ON DELETE SET NULL NOT NULL,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- 17. User Training Progress table
CREATE TABLE IF NOT EXISTS user_training_progress (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES users(id) ON DELETE CASCADE NOT NULL,
  training_id uuid REFERENCES trainings(id) ON DELETE CASCADE NOT NULL,
  level_id uuid REFERENCES levels(id) ON DELETE CASCADE,
  lesson_id uuid REFERENCES lessons(id) ON DELETE CASCADE,
  status progress_status DEFAULT 'not_started',
  completion_date timestamptz,
  updated_at timestamptz DEFAULT now(),
  UNIQUE(user_id, training_id, level_id, lesson_id)
);

-- 18. Evaluations table
CREATE TABLE IF NOT EXISTS evaluations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  candidate_id uuid REFERENCES candidates(id) ON DELETE CASCADE NOT NULL,
  evaluator_id uuid REFERENCES users(id) ON DELETE SET NULL NOT NULL,
  trading_training_score integer,
  simulator_scores jsonb,
  quiz_scores jsonb,
  trainer_notes text,
  decision evaluation_decision,
  assigned_position_id uuid REFERENCES positions(id) ON DELETE SET NULL,
  additional_trainings uuid[],
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- 19. Activity Logs table
CREATE TABLE IF NOT EXISTS activity_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES users(id) ON DELETE SET NULL,
  action text NOT NULL,
  entity_type text NOT NULL,
  entity_id uuid,
  details jsonb,
  ip_address text,
  created_at timestamptz DEFAULT now()
);

-- 20. Tags table
CREATE TABLE IF NOT EXISTS tags (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text UNIQUE NOT NULL,
  color text DEFAULT '#3B82F6',
  created_at timestamptz DEFAULT now()
);

-- Add foreign key for assigned_position_id in candidates
ALTER TABLE candidates 
  ADD CONSTRAINT fk_assigned_position 
  FOREIGN KEY (assigned_position_id) 
  REFERENCES positions(id) 
  ON DELETE SET NULL;

-- Add foreign key for simulator_id in attempts
ALTER TABLE attempts 
  ADD CONSTRAINT fk_simulator 
  FOREIGN KEY (simulator_id) 
  REFERENCES simulators(id) 
  ON DELETE CASCADE;

-- Create indexes for better performance
CREATE INDEX IF NOT EXISTS idx_candidates_status ON candidates(status);
CREATE INDEX IF NOT EXISTS idx_candidates_email ON candidates(email);
CREATE INDEX IF NOT EXISTS idx_candidates_user_id ON candidates(user_id);
CREATE INDEX IF NOT EXISTS idx_candidate_status_history_candidate ON candidate_status_history(candidate_id);
CREATE INDEX IF NOT EXISTS idx_user_training_progress_user ON user_training_progress(user_id);
CREATE INDEX IF NOT EXISTS idx_attempts_user ON attempts(user_id);
CREATE INDEX IF NOT EXISTS idx_activity_logs_user ON activity_logs(user_id);
CREATE INDEX IF NOT EXISTS idx_activity_logs_created ON activity_logs(created_at);

-- Enable Row Level Security on all tables
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE candidates ENABLE ROW LEVEL SECURITY;
ALTER TABLE cv_files ENABLE ROW LEVEL SECURITY;
ALTER TABLE candidate_status_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE positions ENABLE ROW LEVEL SECURITY;
ALTER TABLE trainings ENABLE ROW LEVEL SECURITY;
ALTER TABLE position_training_links ENABLE ROW LEVEL SECURITY;
ALTER TABLE levels ENABLE ROW LEVEL SECURITY;
ALTER TABLE lessons ENABLE ROW LEVEL SECURITY;
ALTER TABLE quizzes ENABLE ROW LEVEL SECURITY;
ALTER TABLE questions ENABLE ROW LEVEL SECURITY;
ALTER TABLE attempts ENABLE ROW LEVEL SECURITY;
ALTER TABLE simulators ENABLE ROW LEVEL SECURITY;
ALTER TABLE exercises ENABLE ROW LEVEL SECURITY;
ALTER TABLE submissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE wiki_articles ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_training_progress ENABLE ROW LEVEL SECURITY;
ALTER TABLE evaluations ENABLE ROW LEVEL SECURITY;
ALTER TABLE activity_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE tags ENABLE ROW LEVEL SECURITY;

-- RLS Policies for Users
CREATE POLICY "Users can view own profile"
  ON users FOR SELECT
  TO authenticated
  USING (auth.uid() = id);

CREATE POLICY "Users can update own profile"
  ON users FOR UPDATE
  TO authenticated
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

CREATE POLICY "Staff can view all users"
  ON users FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM users
      WHERE users.id = auth.uid()
      AND users.role_system IN ('Admin', 'Manager', 'Formateur')
    )
  );

-- RLS Policies for Candidates
CREATE POLICY "Candidates can view own profile"
  ON candidates FOR SELECT
  TO authenticated
  USING (user_id = auth.uid());

CREATE POLICY "Staff can view all candidates"
  ON candidates FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM users
      WHERE users.id = auth.uid()
      AND users.role_system IN ('Admin', 'Manager', 'Formateur', 'Employé')
    )
  );

CREATE POLICY "Staff can insert candidates"
  ON candidates FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM users
      WHERE users.id = auth.uid()
      AND users.role_system IN ('Admin', 'Manager', 'Formateur', 'Employé')
    )
  );

CREATE POLICY "Staff can update candidates"
  ON candidates FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM users
      WHERE users.id = auth.uid()
      AND users.role_system IN ('Admin', 'Manager', 'Formateur')
    )
  );

-- RLS Policies for CV Files
CREATE POLICY "Staff can view CV files"
  ON cv_files FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM users
      WHERE users.id = auth.uid()
      AND users.role_system IN ('Admin', 'Manager', 'Formateur', 'Employé')
    )
  );

CREATE POLICY "Staff can upload CV files"
  ON cv_files FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM users
      WHERE users.id = auth.uid()
      AND users.role_system IN ('Admin', 'Manager', 'Formateur', 'Employé')
    )
  );

-- RLS Policies for Candidate Status History
CREATE POLICY "Staff can view status history"
  ON candidate_status_history FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM users
      WHERE users.id = auth.uid()
      AND users.role_system IN ('Admin', 'Manager', 'Formateur')
    )
  );

CREATE POLICY "Staff can insert status history"
  ON candidate_status_history FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM users
      WHERE users.id = auth.uid()
      AND users.role_system IN ('Admin', 'Manager', 'Formateur')
    )
  );

-- RLS Policies for Positions
CREATE POLICY "All authenticated users can view active positions"
  ON positions FOR SELECT
  TO authenticated
  USING (is_active = true);

CREATE POLICY "Staff can manage positions"
  ON positions FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM users
      WHERE users.id = auth.uid()
      AND users.role_system IN ('Admin', 'Manager')
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM users
      WHERE users.id = auth.uid()
      AND users.role_system IN ('Admin', 'Manager')
    )
  );

-- RLS Policies for Trainings
CREATE POLICY "All authenticated users can view active trainings"
  ON trainings FOR SELECT
  TO authenticated
  USING (is_active = true);

CREATE POLICY "Staff can manage trainings"
  ON trainings FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM users
      WHERE users.id = auth.uid()
      AND users.role_system IN ('Admin', 'Manager', 'Formateur')
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM users
      WHERE users.id = auth.uid()
      AND users.role_system IN ('Admin', 'Manager', 'Formateur')
    )
  );

-- RLS Policies for Position Training Links
CREATE POLICY "All authenticated users can view position training links"
  ON position_training_links FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Staff can manage position training links"
  ON position_training_links FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM users
      WHERE users.id = auth.uid()
      AND users.role_system IN ('Admin', 'Manager', 'Formateur')
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM users
      WHERE users.id = auth.uid()
      AND users.role_system IN ('Admin', 'Manager', 'Formateur')
    )
  );

-- RLS Policies for Levels
CREATE POLICY "All authenticated users can view levels"
  ON levels FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Staff can manage levels"
  ON levels FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM users
      WHERE users.id = auth.uid()
      AND users.role_system IN ('Admin', 'Manager', 'Formateur')
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM users
      WHERE users.id = auth.uid()
      AND users.role_system IN ('Admin', 'Manager', 'Formateur')
    )
  );

-- RLS Policies for Lessons
CREATE POLICY "All authenticated users can view lessons"
  ON lessons FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Staff can manage lessons"
  ON lessons FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM users
      WHERE users.id = auth.uid()
      AND users.role_system IN ('Admin', 'Manager', 'Formateur')
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM users
      WHERE users.id = auth.uid()
      AND users.role_system IN ('Admin', 'Manager', 'Formateur')
    )
  );

-- RLS Policies for Quizzes
CREATE POLICY "All authenticated users can view quizzes"
  ON quizzes FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Staff can manage quizzes"
  ON quizzes FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM users
      WHERE users.id = auth.uid()
      AND users.role_system IN ('Admin', 'Manager', 'Formateur')
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM users
      WHERE users.id = auth.uid()
      AND users.role_system IN ('Admin', 'Manager', 'Formateur')
    )
  );

-- RLS Policies for Questions
CREATE POLICY "All authenticated users can view questions"
  ON questions FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Staff can manage questions"
  ON questions FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM users
      WHERE users.id = auth.uid()
      AND users.role_system IN ('Admin', 'Manager', 'Formateur')
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM users
      WHERE users.id = auth.uid()
      AND users.role_system IN ('Admin', 'Manager', 'Formateur')
    )
  );

-- RLS Policies for Attempts
CREATE POLICY "Users can view own attempts"
  ON attempts FOR SELECT
  TO authenticated
  USING (user_id = auth.uid());

CREATE POLICY "Users can insert own attempts"
  ON attempts FOR INSERT
  TO authenticated
  WITH CHECK (user_id = auth.uid());

CREATE POLICY "Staff can view all attempts"
  ON attempts FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM users
      WHERE users.id = auth.uid()
      AND users.role_system IN ('Admin', 'Manager', 'Formateur')
    )
  );

CREATE POLICY "Staff can update attempts"
  ON attempts FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM users
      WHERE users.id = auth.uid()
      AND users.role_system IN ('Admin', 'Manager', 'Formateur')
    )
  );

-- RLS Policies for Simulators
CREATE POLICY "All authenticated users can view simulators"
  ON simulators FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Staff can manage simulators"
  ON simulators FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM users
      WHERE users.id = auth.uid()
      AND users.role_system IN ('Admin', 'Manager', 'Formateur')
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM users
      WHERE users.id = auth.uid()
      AND users.role_system IN ('Admin', 'Manager', 'Formateur')
    )
  );

-- RLS Policies for Exercises
CREATE POLICY "All authenticated users can view exercises"
  ON exercises FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Staff can manage exercises"
  ON exercises FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM users
      WHERE users.id = auth.uid()
      AND users.role_system IN ('Admin', 'Manager', 'Formateur')
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM users
      WHERE users.id = auth.uid()
      AND users.role_system IN ('Admin', 'Manager', 'Formateur')
    )
  );

-- RLS Policies for Submissions
CREATE POLICY "Users can view own submissions"
  ON submissions FOR SELECT
  TO authenticated
  USING (user_id = auth.uid());

CREATE POLICY "Users can insert own submissions"
  ON submissions FOR INSERT
  TO authenticated
  WITH CHECK (user_id = auth.uid());

CREATE POLICY "Staff can view all submissions"
  ON submissions FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM users
      WHERE users.id = auth.uid()
      AND users.role_system IN ('Admin', 'Manager', 'Formateur')
    )
  );

CREATE POLICY "Staff can update submissions"
  ON submissions FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM users
      WHERE users.id = auth.uid()
      AND users.role_system IN ('Admin', 'Manager', 'Formateur')
    )
  );

-- RLS Policies for Wiki Articles
CREATE POLICY "All authenticated users can view published wiki articles"
  ON wiki_articles FOR SELECT
  TO authenticated
  USING (is_published = true OR created_by = auth.uid());

CREATE POLICY "Staff can manage wiki articles"
  ON wiki_articles FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM users
      WHERE users.id = auth.uid()
      AND users.role_system IN ('Admin', 'Manager', 'Formateur', 'Senior')
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM users
      WHERE users.id = auth.uid()
      AND users.role_system IN ('Admin', 'Manager', 'Formateur', 'Senior')
    )
  );

-- RLS Policies for User Training Progress
CREATE POLICY "Users can view own training progress"
  ON user_training_progress FOR SELECT
  TO authenticated
  USING (user_id = auth.uid());

CREATE POLICY "Users can update own training progress"
  ON user_training_progress FOR ALL
  TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

CREATE POLICY "Staff can view all training progress"
  ON user_training_progress FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM users
      WHERE users.id = auth.uid()
      AND users.role_system IN ('Admin', 'Manager', 'Formateur')
    )
  );

-- RLS Policies for Evaluations
CREATE POLICY "Staff can view evaluations"
  ON evaluations FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM users
      WHERE users.id = auth.uid()
      AND users.role_system IN ('Admin', 'Manager', 'Formateur')
    )
  );

CREATE POLICY "Staff can manage evaluations"
  ON evaluations FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM users
      WHERE users.id = auth.uid()
      AND users.role_system IN ('Admin', 'Manager', 'Formateur')
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM users
      WHERE users.id = auth.uid()
      AND users.role_system IN ('Admin', 'Manager', 'Formateur')
    )
  );

-- RLS Policies for Activity Logs
CREATE POLICY "Staff can view activity logs"
  ON activity_logs FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM users
      WHERE users.id = auth.uid()
      AND users.role_system IN ('Admin', 'Manager')
    )
  );

CREATE POLICY "All authenticated users can insert activity logs"
  ON activity_logs FOR INSERT
  TO authenticated
  WITH CHECK (user_id = auth.uid());

-- RLS Policies for Tags
CREATE POLICY "All authenticated users can view tags"
  ON tags FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Staff can manage tags"
  ON tags FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM users
      WHERE users.id = auth.uid()
      AND users.role_system IN ('Admin', 'Manager', 'Formateur')
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM users
      WHERE users.id = auth.uid()
      AND users.role_system IN ('Admin', 'Manager', 'Formateur')
    )
  );
