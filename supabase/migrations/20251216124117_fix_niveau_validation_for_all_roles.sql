/*
  # Fix Niveau 5 Validation for All Roles

  1. Changes
    - Update trigger to handle progression for ALL roles (Closer, Community Manager, Assistant Technique)
    - Use quiz_progression table for role-based progression tracking
    - Keep closer_niveau_progress for backward compatibility
    - Create evaluation requests for any role completing niveau 5

  2. Impact
    - Niveau 5 validation now works for Community Managers, Closers, and all other roles
    - Progression is tracked per role category
    - Evaluation requests created for all roles
*/

-- Drop and recreate the function to handle all roles
CREATE OR REPLACE FUNCTION update_closer_progress_on_validation()
RETURNS TRIGGER
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  quiz_niveau integer;
  user_position text;
  quiz_category text;
BEGIN
  -- Only update progression if status is approved
  IF NEW.status = 'approved' AND (OLD.status IS NULL OR OLD.status != 'approved') THEN
    -- Get the quiz niveau
    SELECT niveau INTO quiz_niveau
    FROM simulator_quizzes
    WHERE id = NEW.quiz_id;

    -- Get user's role/position
    SELECT role_system INTO user_position
    FROM users
    WHERE id = NEW.trainee_id;

    -- Map user role to quiz category
    CASE user_position
      WHEN 'Closer' THEN
        quiz_category := 'closer';
      WHEN 'Communité Manager', 'Community Manager' THEN
        quiz_category := 'community_manager';
      WHEN 'Assistant Technique' THEN
        quiz_category := 'assistant_technique';
      ELSE
        quiz_category := 'closer'; -- Default fallback
    END CASE;

    -- Update quiz_progression for all roles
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
      NEW.trainee_id,
      quiz_category::quiz_category,
      LEAST(quiz_niveau + 1, 5),  -- Unlock next niveau, max 5
      quiz_niveau >= 1,  -- Mark niveau as completed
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
      current_niveau = GREATEST(quiz_progression.current_niveau, LEAST(quiz_niveau + 1, 5)),
      all_completed_at = CASE WHEN quiz_niveau = 5 THEN now() ELSE quiz_progression.all_completed_at END,
      updated_at = now();

    -- Also update closer_niveau_progress if user is a Closer (for backward compatibility)
    IF user_position = 'Closer' THEN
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
        LEAST(quiz_niveau + 1, 5),
        quiz_niveau >= 1,
        quiz_niveau >= 2,
        quiz_niveau >= 3,
        quiz_niveau >= 4,
        quiz_niveau >= 5
      )
      ON CONFLICT (user_id) DO UPDATE
      SET
        niveau_1_validated = CASE WHEN quiz_niveau >= 1 THEN true ELSE closer_niveau_progress.niveau_1_validated END,
        niveau_2_validated = CASE WHEN quiz_niveau >= 2 THEN true ELSE closer_niveau_progress.niveau_2_validated END,
        niveau_3_validated = CASE WHEN quiz_niveau >= 3 THEN true ELSE closer_niveau_progress.niveau_3_validated END,
        niveau_4_validated = CASE WHEN quiz_niveau >= 4 THEN true ELSE closer_niveau_progress.niveau_4_validated END,
        niveau_5_validated = CASE WHEN quiz_niveau >= 5 THEN true ELSE closer_niveau_progress.niveau_5_validated END,
        current_niveau = GREATEST(closer_niveau_progress.current_niveau, LEAST(quiz_niveau + 1, 5)),
        updated_at = now();
    END IF;

    -- If niveau 5 is completed, create evaluation request for ANY role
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
