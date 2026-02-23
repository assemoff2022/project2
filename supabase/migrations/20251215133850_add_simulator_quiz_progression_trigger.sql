/*
  # Add Trigger for Simulator Quiz Progression

  1. Changes
    - Create trigger to update closer_niveau_progress when simulator quiz is validated
    - When status changes to 'approved', mark niveau as validated and unlock next niveau

  2. Logic
    - Only process approved status (not test mode)
    - Mark the completed niveau as validated
    - Update current_niveau to unlock the next niveau
*/

-- Create function to update closer niveau progress when simulator quiz is validated
CREATE OR REPLACE FUNCTION update_closer_progress_on_validation()
RETURNS TRIGGER
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  quiz_niveau integer;
BEGIN
  -- Only update progression if status is approved
  IF NEW.status = 'approved' AND (OLD.status IS NULL OR OLD.status != 'approved') THEN
    -- Get the quiz niveau
    SELECT niveau INTO quiz_niveau
    FROM simulator_quizzes
    WHERE id = NEW.quiz_id;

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
      quiz_niveau + 1,  -- Unlock next niveau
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
      current_niveau = GREATEST(closer_niveau_progress.current_niveau, quiz_niveau + 1),
      updated_at = now();
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create trigger on simulator_quiz_attempts
DROP TRIGGER IF EXISTS simulator_quiz_progression_trigger ON simulator_quiz_attempts;
CREATE TRIGGER simulator_quiz_progression_trigger
  AFTER INSERT OR UPDATE OF status ON simulator_quiz_attempts
  FOR EACH ROW
  EXECUTE FUNCTION update_closer_progress_on_validation();
