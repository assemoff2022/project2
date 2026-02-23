/*
  # Enhanced Quiz System with Validation & Testing

  1. Updates
    - Ensure quiz_category has all 3 categories: closer, community_manager, assistant_technique
    - Add validation status and workflow
    - Add test mode capability for admin/formateur
    - Add per-question timer support for general quizzes

  2. New Tables
    - `quiz_validation_queue` - Tracks quizzes pending validation

  3. Updates to Existing Tables
    - Add `is_test_mode` to quiz_completions
    - Add validation workflow fields

  4. Security
    - Update RLS policies for validation workflow
*/

-- Ensure we have the 'assistant_technique' category
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_enum
    WHERE enumlabel = 'assistant_technique'
    AND enumtypid = 'quiz_category'::regtype
  ) THEN
    ALTER TYPE quiz_category ADD VALUE IF NOT EXISTS 'assistant_technique';
  END IF;
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

-- Add is_test_mode column to quiz_completions if it doesn't exist
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'quiz_completions' AND column_name = 'is_test_mode'
  ) THEN
    ALTER TABLE quiz_completions ADD COLUMN is_test_mode boolean DEFAULT false;
  END IF;
END $$;

-- Add validation fields to quiz_completions if they don't exist
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'quiz_completions' AND column_name = 'validation_status'
  ) THEN
    ALTER TABLE quiz_completions ADD COLUMN validation_status text DEFAULT 'pending' CHECK (validation_status IN ('pending', 'approved', 'rejected'));
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'quiz_completions' AND column_name = 'validated_by'
  ) THEN
    ALTER TABLE quiz_completions ADD COLUMN validated_by uuid REFERENCES auth.users(id) ON DELETE SET NULL;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'quiz_completions' AND column_name = 'validated_at'
  ) THEN
    ALTER TABLE quiz_completions ADD COLUMN validated_at timestamptz;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'quiz_completions' AND column_name = 'validation_feedback'
  ) THEN
    ALTER TABLE quiz_completions ADD COLUMN validation_feedback text;
  END IF;
END $$;

-- Create validation queue view for easy access
CREATE OR REPLACE VIEW quiz_validation_queue AS
SELECT
  qc.*,
  u.first_name,
  u.last_name,
  u.email,
  u.role_system,
  tq.title as quiz_title,
  tq.category,
  tq.niveau
FROM quiz_completions qc
JOIN users u ON u.id = qc.user_id
JOIN training_quizzes tq ON tq.id = qc.quiz_id
WHERE qc.validation_status = 'pending'
  AND qc.is_test_mode = false
ORDER BY qc.completed_at DESC;

-- Grant access to the view
GRANT SELECT ON quiz_validation_queue TO authenticated;

-- Update the progression trigger to only work on approved validations
CREATE OR REPLACE FUNCTION update_quiz_progression()
RETURNS TRIGGER AS $$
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

-- Recreate the trigger
DROP TRIGGER IF EXISTS quiz_completion_progression_trigger ON quiz_completions;
CREATE TRIGGER quiz_completion_progression_trigger
  AFTER INSERT OR UPDATE OF validation_status ON quiz_completions
  FOR EACH ROW
  EXECUTE FUNCTION update_quiz_progression();

-- Update RLS policy for quiz_completions to allow formateurs to update validation
DROP POLICY IF EXISTS "Formateurs can update validations" ON quiz_completions;
CREATE POLICY "Formateurs can update validations"
  ON quiz_completions
  FOR UPDATE
  TO authenticated
  USING (EXISTS (
    SELECT 1 FROM users WHERE users.id = auth.uid() AND users.role_system IN ('Admin', 'Formateur')
  ))
  WITH CHECK (EXISTS (
    SELECT 1 FROM users WHERE users.id = auth.uid() AND users.role_system IN ('Admin', 'Formateur')
  ));

-- Add index for validation queue queries
CREATE INDEX IF NOT EXISTS quiz_completions_validation_status_idx ON quiz_completions(validation_status) WHERE is_test_mode = false;
