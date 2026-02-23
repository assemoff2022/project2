/*
  # Fix Quiz Progression Trigger for Training Quizzes

  1. Changes
    - Fix update_quiz_progression() to cap current_niveau at 5
    - Use >= instead of = for niveau completion checks
    - Prevent constraint violation when validating niveau 5

  2. Impact
    - Training quiz validation (not just simulator) now works correctly
    - Niveau 5 completion doesn't try to set current_niveau to 6
    - All previous niveaux are correctly marked as completed
*/

CREATE OR REPLACE FUNCTION update_quiz_progression()
RETURNS TRIGGER
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  quiz_niveau integer;
  quiz_category quiz_category;
  next_niveau integer;
BEGIN
  -- Only update progression if validation is approved and not in test mode
  IF NEW.validation_status = 'approved' AND NEW.is_test_mode = false THEN
    SELECT niveau, category INTO quiz_niveau, quiz_category
    FROM training_quizzes
    WHERE id = NEW.quiz_id;

    -- Calculate next niveau (cap at 5)
    IF quiz_niveau >= 5 THEN
      next_niveau := 5;  -- Stay at 5 if niveau 5 is completed
    ELSE
      next_niveau := quiz_niveau + 1;
    END IF;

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
      next_niveau,
      quiz_niveau >= 1,  -- Use >= not =
      quiz_niveau >= 2,
      quiz_niveau >= 3,
      quiz_niveau >= 4,
      quiz_niveau >= 5
    )
    ON CONFLICT (user_id, category) DO UPDATE
    SET
      niveau_1_completed = CASE WHEN quiz_niveau >= 1 THEN true ELSE quiz_progression.niveau_1_completed END,
      niveau_2_completed = CASE WHEN quiz_niveau >= 2 THEN true ELSE quiz_progression.niveau_2_completed END,
      niveau_3_completed = CASE WHEN quiz_niveau >= 3 THEN true ELSE quiz_progression.niveau_3_completed END,
      niveau_4_completed = CASE WHEN quiz_niveau >= 4 THEN true ELSE quiz_progression.niveau_4_completed END,
      niveau_5_completed = CASE WHEN quiz_niveau >= 5 THEN true ELSE quiz_progression.niveau_5_completed END,
      current_niveau = CASE 
        WHEN quiz_niveau >= 5 THEN 5  -- Cap at 5
        ELSE GREATEST(quiz_progression.current_niveau, next_niveau)
      END,
      all_completed_at = CASE
        WHEN quiz_niveau = 5 THEN now()
        ELSE quiz_progression.all_completed_at
      END,
      updated_at = now();

    -- If niveau 5 is completed, create evaluation request
    IF quiz_niveau = 5 THEN
      -- Get user's role
      DECLARE
        user_role text;
      BEGIN
        SELECT role_system INTO user_role
        FROM users
        WHERE id = NEW.user_id;

        INSERT INTO evaluation_requests (
          user_id,
          position,
          request_date,
          status
        )
        VALUES (
          NEW.user_id,
          COALESCE(user_role, 'Closer'),
          now(),
          'pending'
        )
        ON CONFLICT (user_id, position) DO NOTHING;
      END;
    END IF;
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Clean up any existing bad data
UPDATE quiz_progression SET current_niveau = 5 WHERE current_niveau > 5;
