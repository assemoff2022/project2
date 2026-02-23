/*
  # Fix Simulator Progression Trigger and Add Evaluation Creation

  1. Changes
    - Fix the closer_niveau_progress trigger syntax error
    - Add automatic evaluation entry creation when niveau 5 is completed
    - Create evaluation_requests table to track trainees ready for evaluation

  2. Tables
    - `evaluation_requests` - Tracks users who completed all niveaux and await evaluation
      - `id` (uuid, primary key)
      - `user_id` (uuid, foreign key to users)
      - `position` (text) - The position they trained for (e.g., 'Closer')
      - `request_date` (timestamptz) - When they completed niveau 5
      - `status` (text) - pending, approved, rejected
      - `evaluated_by` (uuid, nullable) - Who evaluated them
      - `evaluated_at` (timestamptz, nullable)
      - `feedback` (text, nullable)
      - `created_at` (timestamptz)
      - `updated_at` (timestamptz)

  3. Security
    - Enable RLS on evaluation_requests table
    - Add policies for viewing and managing evaluation requests
*/

-- Create evaluation_requests table
CREATE TABLE IF NOT EXISTS evaluation_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  position text NOT NULL DEFAULT 'Closer',
  request_date timestamptz NOT NULL DEFAULT now(),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  evaluated_by uuid REFERENCES users(id) ON DELETE SET NULL,
  evaluated_at timestamptz,
  feedback text,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  UNIQUE(user_id, position)
);

-- Enable RLS
ALTER TABLE evaluation_requests ENABLE ROW LEVEL SECURITY;

-- Policies
CREATE POLICY "Users can view own evaluation requests"
  ON evaluation_requests
  FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Admins and formateurs can view all evaluation requests"
  ON evaluation_requests
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM users
      WHERE users.id = auth.uid()
      AND users.role_system IN ('Admin', 'Formateur')
    )
  );

CREATE POLICY "System can insert evaluation requests"
  ON evaluation_requests
  FOR INSERT
  TO authenticated
  WITH CHECK (true);

CREATE POLICY "Admins and formateurs can update evaluation requests"
  ON evaluation_requests
  FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM users
      WHERE users.id = auth.uid()
      AND users.role_system IN ('Admin', 'Formateur')
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM users
      WHERE users.id = auth.uid()
      AND users.role_system IN ('Admin', 'Formateur')
    )
  );

-- Drop old trigger
DROP TRIGGER IF EXISTS simulator_quiz_progression_trigger ON simulator_quiz_attempts;

-- Recreate function with fixed syntax and evaluation creation
CREATE OR REPLACE FUNCTION update_closer_progress_on_validation()
RETURNS TRIGGER
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  quiz_niveau integer;
  user_position text;
BEGIN
  -- Only update progression if status is approved
  IF NEW.status = 'approved' AND (OLD.status IS NULL OR OLD.status != 'approved') THEN
    -- Get the quiz niveau
    SELECT niveau INTO quiz_niveau
    FROM simulator_quizzes
    WHERE id = NEW.quiz_id;

    -- Get user's position
    SELECT role_system INTO user_position
    FROM users
    WHERE id = NEW.trainee_id;

    -- Update closer_niveau_progress
    INSERT INTO closer_niveau_progress (
      user_id,
      current_niveau,
      niveau_1_validated,
      niveau_2_validated,
      niveau_3_validated,
      niveau_4_validated,
      niveau_5_validated
    )
    VALUES (
      NEW.trainee_id,
      LEAST(quiz_niveau + 1, 6),  -- Unlock next niveau, max 6
      quiz_niveau = 1,  -- Mark niveau as validated
      quiz_niveau = 2,
      quiz_niveau = 3,
      quiz_niveau = 4,
      quiz_niveau = 5
    )
    ON CONFLICT (user_id) DO UPDATE
    SET
      niveau_1_validated = CASE WHEN quiz_niveau = 1 THEN true ELSE evaluation_requests.niveau_1_validated END,
      niveau_2_validated = CASE WHEN quiz_niveau = 2 THEN true ELSE evaluation_requests.niveau_2_validated END,
      niveau_3_validated = CASE WHEN quiz_niveau = 3 THEN true ELSE evaluation_requests.niveau_3_validated END,
      niveau_4_validated = CASE WHEN quiz_niveau = 4 THEN true ELSE evaluation_requests.niveau_4_validated END,
      niveau_5_validated = CASE WHEN quiz_niveau = 5 THEN true ELSE evaluation_requests.niveau_5_validated END,
      current_niveau = GREATEST(evaluation_requests.current_niveau, LEAST(quiz_niveau + 1, 6)),
      updated_at = now();

    -- If niveau 5 is completed, create evaluation request
    IF quiz_niveau = 5 THEN
      INSERT INTO evaluation_requests (
        user_id,
        position,
        request_date,
        status
      )
      VALUES (
        NEW.trainee_id,
        COALESCE(user_position, 'Closer'),
        now(),
        'pending'
      )
      ON CONFLICT (user_id, position) DO NOTHING;
    END IF;
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Recreate trigger
CREATE TRIGGER simulator_quiz_progression_trigger
  AFTER INSERT OR UPDATE OF status ON simulator_quiz_attempts
  FOR EACH ROW
  EXECUTE FUNCTION update_closer_progress_on_validation();
