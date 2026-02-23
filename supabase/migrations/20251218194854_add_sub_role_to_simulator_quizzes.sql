/*
  # Add Sub-Role Filtering to Simulator Quizzes

  1. Changes
    - Add `sub_role_id` column to `simulator_quizzes` table
    - Add index for faster lookups
    - Migrate existing quizzes to Closer sub role for backward compatibility
    - Add constraint to ensure quizzes are linked to a sub role

  2. Purpose
    - Each sub role will have its own set of quizzes
    - Quizzes are filtered by sub_role_id, not by quiz_type
    - The quiz_type on sub_roles determines the UI/structure, but not which quizzes are shown
    - New sub roles can have their own quizzes using the same system

  3. Security
    - Update RLS policies to ensure users only see quizzes for their sub role
*/

-- Add sub_role_id column to simulator_quizzes
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'simulator_quizzes' AND column_name = 'sub_role_id'
  ) THEN
    ALTER TABLE simulator_quizzes ADD COLUMN sub_role_id uuid REFERENCES sub_roles(id) ON DELETE CASCADE;
    CREATE INDEX IF NOT EXISTS idx_simulator_quizzes_sub_role ON simulator_quizzes(sub_role_id);
  END IF;
END $$;

-- Migrate existing quizzes to Closer sub role (backward compatibility)
UPDATE simulator_quizzes
SET sub_role_id = (
  SELECT id FROM sub_roles WHERE name = 'Closer' LIMIT 1
)
WHERE sub_role_id IS NULL;

-- Add sub_role_id column to cm_missions
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'cm_missions' AND column_name = 'sub_role_id'
  ) THEN
    ALTER TABLE cm_missions ADD COLUMN sub_role_id uuid REFERENCES sub_roles(id) ON DELETE CASCADE;
    CREATE INDEX IF NOT EXISTS idx_cm_missions_sub_role ON cm_missions(sub_role_id);
  END IF;
END $$;

-- Migrate existing CM missions to Community Manager sub role
UPDATE cm_missions
SET sub_role_id = (
  SELECT id FROM sub_roles WHERE name = 'Communité Manager' LIMIT 1
)
WHERE sub_role_id IS NULL;

-- Make sub_role_id NOT NULL for new records (existing ones already migrated)
ALTER TABLE simulator_quizzes ALTER COLUMN sub_role_id SET NOT NULL;
ALTER TABLE cm_missions ALTER COLUMN sub_role_id SET NOT NULL;

-- Update RLS policies for simulator_quizzes to filter by sub_role
DROP POLICY IF EXISTS "Formateurs can manage all quizzes" ON simulator_quizzes;
DROP POLICY IF EXISTS "Trainees can view active quizzes" ON simulator_quizzes;
DROP POLICY IF EXISTS "Admins can manage all quizzes" ON simulator_quizzes;

CREATE POLICY "Admins and Formateurs can view all quizzes"
  ON simulator_quizzes FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM users
      WHERE users.id = auth.uid()
      AND users.role_system IN ('Admin', 'Formateur')
    )
  );

CREATE POLICY "Admins and Formateurs can manage all quizzes"
  ON simulator_quizzes FOR ALL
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

CREATE POLICY "Participants can view quizzes for their sub role"
  ON simulator_quizzes FOR SELECT
  TO authenticated
  USING (
    sub_role_id IN (
      SELECT sub_role_id FROM users
      WHERE users.id = auth.uid()
    )
  );

-- Update RLS policies for cm_missions
DROP POLICY IF EXISTS "Formateurs can manage all missions" ON cm_missions;
DROP POLICY IF EXISTS "Trainees can view active missions" ON cm_missions;
DROP POLICY IF EXISTS "Admins can manage all missions" ON cm_missions;

CREATE POLICY "Admins and Formateurs can view all missions"
  ON cm_missions FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM users
      WHERE users.id = auth.uid()
      AND users.role_system IN ('Admin', 'Formateur')
    )
  );

CREATE POLICY "Admins and Formateurs can manage all missions"
  ON cm_missions FOR ALL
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

CREATE POLICY "Participants can view missions for their sub role"
  ON cm_missions FOR SELECT
  TO authenticated
  USING (
    sub_role_id IN (
      SELECT sub_role_id FROM users
      WHERE users.id = auth.uid()
    )
  );