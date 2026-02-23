/*
  # Niveau-Based Quiz System

  1. Course Updates
    - Rename `difficulty_level` to `niveau`
    - Change to integer (1-5)

  2. New Tables
    - `quiz_categories` - Closer Community Manager, Assistant Technique
    - `quiz_types` - closer_quiz (TG simulator), general_quiz (mixed content)
    - `training_quizzes` - Main quiz table with niveau, category, type
    - `quiz_content_items` - Mixed content for general quizzes (questions, videos, text)
    - `quiz_progression` - Track user progress through niveaux
    - `quiz_completions` - Track completed quizzes

  3. Security
    - Enable RLS on all tables
    - Appropriate policies for participants, formateurs, and admins

  4. Important Notes
    - Separate from existing simulator tables
    - Support for individual question timers
    - Progressive access based on niveau completion
*/

-- Update courses table
DO $$ 
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'courses' AND column_name = 'difficulty_level'
  ) THEN
    ALTER TABLE courses RENAME COLUMN difficulty_level TO niveau;
    ALTER TABLE courses ALTER COLUMN niveau DROP DEFAULT;
    ALTER TABLE courses ALTER COLUMN niveau TYPE integer USING 
      CASE 
        WHEN niveau ~ '^[0-9]+$' THEN niveau::integer
        ELSE 1
      END;
    ALTER TABLE courses ALTER COLUMN niveau SET DEFAULT 1;
    ALTER TABLE courses DROP CONSTRAINT IF EXISTS niveau_check;
    ALTER TABLE courses ADD CONSTRAINT niveau_check CHECK (niveau >= 1 AND niveau <= 5);
  END IF;
END $$;

-- Create quiz category enum
DO $$ BEGIN
  CREATE TYPE quiz_category AS ENUM ('closer_community_manager', 'assistant_technique');
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

-- Create quiz type enum
DO $$ BEGIN
  CREATE TYPE quiz_type AS ENUM ('closer_quiz', 'general_quiz');
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

-- Create content type enum for general quizzes
DO $$ BEGIN
  CREATE TYPE quiz_content_type AS ENUM ('question', 'video', 'text');
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

-- Create training quizzes table
CREATE TABLE IF NOT EXISTS training_quizzes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  description text,
  category quiz_category NOT NULL,
  type quiz_type NOT NULL,
  niveau integer NOT NULL CHECK (niveau >= 1 AND niveau <= 5),
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  is_published boolean DEFAULT false,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Create quiz content items table (for general quizzes)
CREATE TABLE IF NOT EXISTS quiz_content_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  quiz_id uuid REFERENCES training_quizzes(id) ON DELETE CASCADE NOT NULL,
  content_type quiz_content_type NOT NULL,
  order_index integer NOT NULL DEFAULT 0,
  
  -- Question fields
  question_text text,
  question_options jsonb,
  correct_answer text,
  points integer DEFAULT 1,
  
  -- Video fields
  video_url text,
  video_duration_seconds integer,
  
  -- Text fields
  text_content text,
  
  -- Timer (in seconds, applies to questions)
  timer_seconds integer DEFAULT 60,
  
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Create quiz progression table (tracks niveau progress)
CREATE TABLE IF NOT EXISTS quiz_progression (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  category quiz_category NOT NULL,
  current_niveau integer DEFAULT 1 CHECK (current_niveau >= 1 AND current_niveau <= 5),
  niveau_1_completed boolean DEFAULT false,
  niveau_2_completed boolean DEFAULT false,
  niveau_3_completed boolean DEFAULT false,
  niveau_4_completed boolean DEFAULT false,
  niveau_5_completed boolean DEFAULT false,
  all_completed_at timestamptz,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  UNIQUE(user_id, category)
);

-- Create quiz completions table
CREATE TABLE IF NOT EXISTS quiz_completions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  quiz_id uuid REFERENCES training_quizzes(id) ON DELETE CASCADE NOT NULL,
  score numeric,
  total_possible integer,
  percentage numeric,
  passed boolean DEFAULT false,
  time_taken_seconds integer,
  completed_at timestamptz DEFAULT now(),
  created_at timestamptz DEFAULT now()
);

-- Create quiz responses table (for detailed answer tracking)
CREATE TABLE IF NOT EXISTS quiz_answer_responses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  completion_id uuid REFERENCES quiz_completions(id) ON DELETE CASCADE NOT NULL,
  content_item_id uuid REFERENCES quiz_content_items(id) ON DELETE CASCADE,
  user_answer text,
  is_correct boolean,
  points_earned integer DEFAULT 0,
  time_taken_seconds integer,
  created_at timestamptz DEFAULT now()
);

-- Create indexes
CREATE INDEX IF NOT EXISTS training_quizzes_category_niveau_idx ON training_quizzes(category, niveau);
CREATE INDEX IF NOT EXISTS training_quizzes_created_by_idx ON training_quizzes(created_by);
CREATE INDEX IF NOT EXISTS quiz_content_items_quiz_id_idx ON quiz_content_items(quiz_id);
CREATE INDEX IF NOT EXISTS quiz_progression_user_category_idx ON quiz_progression(user_id, category);
CREATE INDEX IF NOT EXISTS quiz_completions_user_quiz_idx ON quiz_completions(user_id, quiz_id);

-- Enable RLS
ALTER TABLE training_quizzes ENABLE ROW LEVEL SECURITY;
ALTER TABLE quiz_content_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE quiz_progression ENABLE ROW LEVEL SECURITY;
ALTER TABLE quiz_completions ENABLE ROW LEVEL SECURITY;
ALTER TABLE quiz_answer_responses ENABLE ROW LEVEL SECURITY;

-- RLS Policies for training_quizzes
CREATE POLICY "Everyone can view published quizzes"
  ON training_quizzes
  FOR SELECT
  TO authenticated
  USING (is_published = true OR created_by = auth.uid() OR EXISTS (
    SELECT 1 FROM users WHERE users.id = auth.uid() AND users.role_system IN ('Admin', 'Formateur')
  ));

CREATE POLICY "Admins and formateurs can insert quizzes"
  ON training_quizzes
  FOR INSERT
  TO authenticated
  WITH CHECK (EXISTS (
    SELECT 1 FROM users WHERE users.id = auth.uid() AND users.role_system IN ('Admin', 'Formateur')
  ));

CREATE POLICY "Admins and formateurs can update quizzes"
  ON training_quizzes
  FOR UPDATE
  TO authenticated
  USING (EXISTS (
    SELECT 1 FROM users WHERE users.id = auth.uid() AND users.role_system IN ('Admin', 'Formateur')
  ))
  WITH CHECK (EXISTS (
    SELECT 1 FROM users WHERE users.id = auth.uid() AND users.role_system IN ('Admin', 'Formateur')
  ));

CREATE POLICY "Admins and formateurs can delete quizzes"
  ON training_quizzes
  FOR DELETE
  TO authenticated
  USING (EXISTS (
    SELECT 1 FROM users WHERE users.id = auth.uid() AND users.role_system IN ('Admin', 'Formateur')
  ));

-- RLS Policies for quiz_content_items
CREATE POLICY "Everyone can view content of published quizzes"
  ON quiz_content_items
  FOR SELECT
  TO authenticated
  USING (EXISTS (
    SELECT 1 FROM training_quizzes 
    WHERE training_quizzes.id = quiz_content_items.quiz_id 
    AND (training_quizzes.is_published = true OR training_quizzes.created_by = auth.uid() OR EXISTS (
      SELECT 1 FROM users WHERE users.id = auth.uid() AND users.role_system IN ('Admin', 'Formateur')
    ))
  ));

CREATE POLICY "Admins and formateurs can manage content items"
  ON quiz_content_items
  FOR ALL
  TO authenticated
  USING (EXISTS (
    SELECT 1 FROM users WHERE users.id = auth.uid() AND users.role_system IN ('Admin', 'Formateur')
  ))
  WITH CHECK (EXISTS (
    SELECT 1 FROM users WHERE users.id = auth.uid() AND users.role_system IN ('Admin', 'Formateur')
  ));

-- RLS Policies for quiz_progression
CREATE POLICY "Users can view own progression"
  ON quiz_progression
  FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id OR EXISTS (
    SELECT 1 FROM users WHERE users.id = auth.uid() AND users.role_system IN ('Admin', 'Formateur')
  ));

CREATE POLICY "Users can insert own progression"
  ON quiz_progression
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own progression"
  ON quiz_progression
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- RLS Policies for quiz_completions
CREATE POLICY "Users can view own completions"
  ON quiz_completions
  FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id OR EXISTS (
    SELECT 1 FROM users WHERE users.id = auth.uid() AND users.role_system IN ('Admin', 'Formateur')
  ));

CREATE POLICY "Users can insert own completions"
  ON quiz_completions
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

-- RLS Policies for quiz_answer_responses
CREATE POLICY "Users can view own responses"
  ON quiz_answer_responses
  FOR SELECT
  TO authenticated
  USING (EXISTS (
    SELECT 1 FROM quiz_completions 
    WHERE quiz_completions.id = quiz_answer_responses.completion_id 
    AND quiz_completions.user_id = auth.uid()
  ) OR EXISTS (
    SELECT 1 FROM users WHERE users.id = auth.uid() AND users.role_system IN ('Admin', 'Formateur')
  ));

CREATE POLICY "Users can insert own responses"
  ON quiz_answer_responses
  FOR INSERT
  TO authenticated
  WITH CHECK (EXISTS (
    SELECT 1 FROM quiz_completions 
    WHERE quiz_completions.id = quiz_answer_responses.completion_id 
    AND quiz_completions.user_id = auth.uid()
  ));

-- Create function to update niveau progression
CREATE OR REPLACE FUNCTION update_quiz_progression()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.passed = true THEN
    -- Get the quiz niveau and category
    DECLARE
      quiz_niveau integer;
      quiz_category quiz_category;
    BEGIN
      SELECT niveau, category INTO quiz_niveau, quiz_category
      FROM training_quizzes
      WHERE id = NEW.quiz_id;
      
      -- Update or insert progression
      INSERT INTO quiz_progression (user_id, category, current_niveau)
      VALUES (NEW.user_id, quiz_category, 1)
      ON CONFLICT (user_id, category) DO UPDATE
      SET
        niveau_1_completed = CASE WHEN quiz_niveau = 1 THEN true ELSE quiz_progression.niveau_1_completed END,
        niveau_2_completed = CASE WHEN quiz_niveau = 2 THEN true ELSE quiz_progression.niveau_2_completed END,
        niveau_3_completed = CASE WHEN quiz_niveau = 3 THEN true ELSE quiz_progression.niveau_3_completed END,
        niveau_4_completed = CASE WHEN quiz_niveau = 4 THEN true ELSE quiz_progression.niveau_4_completed END,
        niveau_5_completed = CASE WHEN quiz_niveau = 5 THEN true ELSE quiz_progression.niveau_5_completed END,
        current_niveau = GREATEST(quiz_progression.current_niveau, quiz_niveau + 1),
        all_completed_at = CASE 
          WHEN quiz_niveau = 5 THEN now() 
          ELSE quiz_progression.all_completed_at 
        END,
        updated_at = now();
    END;
  END IF;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create trigger for progression updates
DROP TRIGGER IF EXISTS quiz_completion_progression_trigger ON quiz_completions;
CREATE TRIGGER quiz_completion_progression_trigger
  AFTER INSERT ON quiz_completions
  FOR EACH ROW
  EXECUTE FUNCTION update_quiz_progression();
