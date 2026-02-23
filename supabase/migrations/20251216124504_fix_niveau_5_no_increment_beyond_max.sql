/*
  # Fix Niveau 5 Validation - Don't Increment Beyond Max

  1. Changes
    - When niveau 5 is completed, keep current_niveau at 5 (don't increment to 6)
    - Update logic to handle max niveau correctly
    - Fix the GREATEST logic that could preserve invalid values

  2. Impact
    - Niveau 5 validation will now work without constraint violations
    - current_niveau stays at 5 when niveau 5 is completed (max level reached)
*/

-- Update the trigger function to handle niveau 5 correctly
CREATE OR REPLACE FUNCTION update_closer_progress_on_validation()
RETURNS TRIGGER
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  quiz_niveau integer;
  user_position text;
  quiz_category text;
  next_niveau integer;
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

    -- Calculate next niveau (don't go beyond 5)
    IF quiz_niveau >= 5 THEN
      next_niveau := 5;  -- Stay at 5 if niveau 5 is completed
    ELSE
      next_niveau := quiz_niveau + 1;
    END IF;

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
      next_niveau,
      quiz_niveau >= 1,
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
        next_niveau,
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
        current_niveau = CASE 
          WHEN quiz_niveau >= 5 THEN 5  -- Cap at 5
          ELSE GREATEST(closer_niveau_progress.current_niveau, next_niveau)
        END,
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

-- Also clean up any existing bad data
UPDATE quiz_progression SET current_niveau = 5 WHERE current_niveau > 5;
UPDATE closer_niveau_progress SET current_niveau = 5 WHERE current_niveau > 5;
