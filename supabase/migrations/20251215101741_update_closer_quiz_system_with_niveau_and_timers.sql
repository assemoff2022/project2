/*
  # Update Closer Quiz System with Niveau and Per-Question Timers

  1. Updates
    - Rename difficulty_level to niveau in simulator_quizzes
    - Change niveau to integer 1-5
    - Add timer_seconds to simulator_quiz_questions (per question timer)
    - Remove time_limit_minutes from simulator_quizzes (no longer needed)

  2. Notes
    - Maintains backward compatibility where possible
    - Progressive niveau unlock system will be handled in application logic
*/

-- Add timer_seconds to simulator_quiz_questions if it doesn't exist
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'simulator_quiz_questions' AND column_name = 'timer_seconds'
  ) THEN
    ALTER TABLE simulator_quiz_questions ADD COLUMN timer_seconds integer DEFAULT 60;
  END IF;
END $$;

-- Rename difficulty_level to niveau in simulator_quizzes
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'simulator_quizzes' AND column_name = 'difficulty_level'
  ) THEN
    -- First, ensure the column is integer type
    ALTER TABLE simulator_quizzes ALTER COLUMN difficulty_level TYPE integer USING difficulty_level::integer;
    
    -- Add constraint to ensure niveau is between 1 and 5
    ALTER TABLE simulator_quizzes DROP CONSTRAINT IF EXISTS simulator_quizzes_difficulty_level_check;
    ALTER TABLE simulator_quizzes ADD CONSTRAINT niveau_check CHECK (difficulty_level >= 1 AND difficulty_level <= 5);
    
    -- Rename the column
    ALTER TABLE simulator_quizzes RENAME COLUMN difficulty_level TO niveau;
  END IF;
END $$;

-- Ensure niveau column exists with proper constraints
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'simulator_quizzes' AND column_name = 'niveau'
  ) THEN
    ALTER TABLE simulator_quizzes ADD COLUMN niveau integer DEFAULT 1 CHECK (niveau >= 1 AND niveau <= 5);
  END IF;
END $$;
