/*
  # Fix User Deletion and CV Status Issues

  1. User Deletion Fix
    - Add DELETE policy for users table to allow Admins to delete users
    - This fixes the user deletion functionality that was blocked by RLS

  2. CV Status Field Fix
    - Update cv_status check constraint to use CONTACTÉ instead of CONTACTER
    - Update existing records with old value to new value
    - This fixes the display issue where "contacter" showed instead of "contacté"

  3. Security
    - Only Admins can delete users (maintains security)
    - All existing RLS policies remain intact
*/

-- Fix 1: Add DELETE policy for users table
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies 
    WHERE tablename = 'users' 
    AND policyname = 'Admins can delete users'
  ) THEN
    CREATE POLICY "Admins can delete users"
      ON users FOR DELETE
      TO authenticated
      USING (
        EXISTS (
          SELECT 1 FROM users u
          WHERE u.id = auth.uid()
          AND u.role_system = 'Admin'
        )
      );
  END IF;
END $$;

-- Fix 2: Update CV status constraint and data
-- First, drop the existing constraint if it exists
DO $$
BEGIN
  ALTER TABLE cv_files DROP CONSTRAINT IF EXISTS cv_files_cv_status_check;
EXCEPTION
  WHEN undefined_object THEN NULL;
END $$;

-- Update existing data from CONTACTER to CONTACTE
UPDATE cv_files 
SET cv_status = 'CONTACTE' 
WHERE cv_status = 'CONTACTER';

-- Add new constraint with correct values
ALTER TABLE cv_files 
ADD CONSTRAINT cv_files_cv_status_check 
CHECK (cv_status IN ('A_CONTACTER', 'CONTACTE', 'SANS_REPONSE'));

-- Update default value for new records
ALTER TABLE cv_files 
ALTER COLUMN cv_status SET DEFAULT 'A_CONTACTER';