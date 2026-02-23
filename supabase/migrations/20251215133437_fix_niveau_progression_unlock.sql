/*
  # Fix Niveau Progression Unlock Logic

  1. Changes
    - Fix the quiz progression trigger to properly unlock the next niveau
    - When niveau 1 is completed, niveau 2 should automatically unlock
    - Handles both first-time insert and subsequent updates correctly

  2. Logic
    - When a quiz is validated (approved), mark that niveau as completed
    - Set current_niveau to the next niveau (completed_niveau + 1)
    - This ensures the next niveau is always unlocked after completing the previous one
*/

-- Recreate the function with correct unlock logic
CREATE OR REPLACE FUNCTION update_quiz_progression()
RETURNS TRIGGER
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  quiz_niveau integer;
  quiz_category quiz_category;
BEGIN
  -- Only update progression if validation is approved and not in test mode
  IF NEW.validation_status = 'approved' AND NEW.is_test_mode = false THEN
    SELECT niveau, category INTO quiz_niveau, quiz_category
    FROM training_quizzes
    WHERE id = NEW.quiz_id;

    -- Update or insert progression with correct current_niveau calculation
    INSERT INTO quiz_progression (
      user_id,
      category,
      current_niveau,
      niveau_1_completed,
      niveau_2_completed,
      niveau_3_completed,
      niveau_4_completed,
      niveau_5_completed
    )
    VALUES (
      NEW.user_id,
      quiz_category,
      quiz_niveau + 1,  -- Unlock next niveau
      quiz_niveau = 1,  -- Mark niveau 1 completed if applicable
      quiz_niveau = 2,
      quiz_niveau = 3,
      quiz_niveau = 4,
      quiz_niveau = 5
    )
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
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;