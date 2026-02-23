/*
  # Fix Quiz Progression Trigger RLS Issue

  1. Changes
    - Make update_quiz_progression() function a SECURITY DEFINER
    - This allows the trigger to bypass RLS when inserting progression records
    - The trigger runs when admins/formateurs validate quizzes, but needs to insert
      progression records for other users

  2. Security
    - The function only inserts/updates progression based on validated quiz completions
    - No user input is directly used, making it safe to run with elevated privileges
*/

-- Recreate the function with SECURITY DEFINER
CREATE OR REPLACE FUNCTION update_quiz_progression()
RETURNS TRIGGER
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Only update progression if validation is approved and not in test mode
  IF NEW.validation_status = 'approved' AND NEW.is_test_mode = false THEN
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
