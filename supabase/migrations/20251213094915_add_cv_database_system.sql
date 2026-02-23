/*
  # Add CV Database System with Status Tracking
  
  1. Updates
    - Enhance `cv_files` table with new columns:
      - `phone_number` - Phone contact for the CV
      - `cv_status` - Status tracking (A_CONTACTER, CONTACTER, SANS_REPONSE)
      - `first_name` - First name from CV
      - `last_name` - Last name from CV
      - `file_type` - Type of file (PDF, IMAGE)
      - `file_url` - Storage URL for the CV file
      - `notes` - Additional notes about the CV
    
    - Enhance `candidates` table with new columns:
      - `training_date` - Date when candidate participated in training
      - `cv_file_id` - Reference to original CV file
  
  2. Security
    - Maintain RLS policies
    - Staff can manage CV database
*/

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'cv_files' AND column_name = 'phone_number'
  ) THEN
    ALTER TABLE cv_files ADD COLUMN phone_number text;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'cv_files' AND column_name = 'cv_status'
  ) THEN
    ALTER TABLE cv_files ADD COLUMN cv_status text DEFAULT 'A_CONTACTER' CHECK (cv_status IN ('A_CONTACTER', 'CONTACTER', 'SANS_REPONSE'));
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'cv_files' AND column_name = 'first_name'
  ) THEN
    ALTER TABLE cv_files ADD COLUMN first_name text;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'cv_files' AND column_name = 'last_name'
  ) THEN
    ALTER TABLE cv_files ADD COLUMN last_name text;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'cv_files' AND column_name = 'file_type'
  ) THEN
    ALTER TABLE cv_files ADD COLUMN file_type text DEFAULT 'PDF' CHECK (file_type IN ('PDF', 'IMAGE'));
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'cv_files' AND column_name = 'file_url'
  ) THEN
    ALTER TABLE cv_files ADD COLUMN file_url text;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'cv_files' AND column_name = 'notes'
  ) THEN
    ALTER TABLE cv_files ADD COLUMN notes text;
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'candidates' AND column_name = 'training_date'
  ) THEN
    ALTER TABLE candidates ADD COLUMN training_date date;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'candidates' AND column_name = 'cv_file_id'
  ) THEN
    ALTER TABLE candidates ADD COLUMN cv_file_id uuid REFERENCES cv_files(id);
  END IF;
END $$;

DROP POLICY IF EXISTS "Staff can manage CV database" ON cv_files;

CREATE POLICY "Staff can manage CV database"
  ON cv_files
  FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM users
      WHERE users.id = auth.uid()
      AND users.role_system IN ('Admin', 'Manager', 'Formateur')
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM users
      WHERE users.id = auth.uid()
      AND users.role_system IN ('Admin', 'Manager', 'Formateur')
    )
  );
