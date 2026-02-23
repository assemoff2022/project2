/*
  # Add Sub-Role Filtering to Training Quizzes

  1. Changes
    - Add `sub_role_id` column to `training_quizzes` table
    - Add index for faster lookups
    - Migrate existing quizzes based on their category to appropriate sub roles
    - Keep category field for backward compatibility

  2. Purpose
    - Each sub role will have its own set of training quizzes
    - Quizzes are filtered by sub_role_id, not by category enum
    - The category field is kept for reference but sub_role_id is the primary filter

  3. Security
    - Update RLS policies to ensure users only see quizzes for their sub role
*/

-- Add sub_role_id column to training_quizzes
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'training_quizzes' AND column_name = 'sub_role_id'
  ) THEN
    ALTER TABLE training_quizzes ADD COLUMN sub_role_id uuid REFERENCES sub_roles(id) ON DELETE CASCADE;
    CREATE INDEX IF NOT EXISTS idx_training_quizzes_sub_role ON training_quizzes(sub_role_id);
  END IF;
END $$;

-- Migrate existing quizzes to appropriate sub roles based on category
UPDATE training_quizzes
SET sub_role_id = (
  SELECT id FROM sub_roles WHERE category_key = training_quizzes.category::text LIMIT 1
)
WHERE sub_role_id IS NULL;

-- Make sub_role_id NOT NULL for new records
ALTER TABLE training_quizzes ALTER COLUMN sub_role_id SET NOT NULL;

-- Update RLS policies for training_quizzes
DROP POLICY IF EXISTS "Admins and Formateurs can view all quizzes" ON training_quizzes;
DROP POLICY IF EXISTS "Admins and Formateurs can manage all quizzes" ON training_quizzes;
DROP POLICY IF EXISTS "Participants can view published quizzes" ON training_quizzes;

CREATE POLICY "Admins and Formateurs can view all training quizzes"
  ON training_quizzes FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM users
      WHERE users.id = auth.uid()
      AND users.role_system IN ('Admin', 'Formateur')
    )
  );

CREATE POLICY "Admins and Formateurs can manage all training quizzes"
  ON training_quizzes FOR ALL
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

CREATE POLICY "Participants can view training quizzes for their sub role"
  ON training_quizzes FOR SELECT
  TO authenticated
  USING (
    sub_role_id IN (
      SELECT sub_role_id FROM users
      WHERE users.id = auth.uid()
    )
  );