/*
  # Fix Progression Trigger Syntax Error

  1. Changes
    - Fix the table reference in the ON CONFLICT DO UPDATE clause
    - Should reference closer_niveau_progress, not evaluation_requests

  2. Security
    - No security changes
*/

-- Drop and recreate function with correct syntax
DROP TRIGGER IF EXISTS simulator_quiz_progression_trigger ON simulator_quiz_attempts;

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
      niveau_1_validated = CASE WHEN quiz_niveau = 1 THEN true ELSE closer_niveau_progress.niveau_1_validated END,
      niveau_2_validated = CASE WHEN quiz_niveau = 2 THEN true ELSE closer_niveau_progress.niveau_2_validated END,
      niveau_3_validated = CASE WHEN quiz_niveau = 3 THEN true ELSE closer_niveau_progress.niveau_3_validated END,
      niveau_4_validated = CASE WHEN quiz_niveau = 4 THEN true ELSE closer_niveau_progress.niveau_4_validated END,
      niveau_5_validated = CASE WHEN quiz_niveau = 5 THEN true ELSE closer_niveau_progress.niveau_5_validated END,
      current_niveau = GREATEST(closer_niveau_progress.current_niveau, LEAST(quiz_niveau + 1, 6)),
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
