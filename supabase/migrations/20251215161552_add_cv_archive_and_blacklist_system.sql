/*
  # Add CV Archive and Blacklist System

  1. Changes
    - Add `archive_status` column to `cv_files` table
      - Values: 'ACTIVE', 'ARCHIVED', 'BLACKLISTED'
      - Default: 'ACTIVE'
    
    - Add `archived_at` timestamp column
    - Add `archived_reason` text column for notes

  2. Purpose
    - Allow CVs to be archived instead of permanently deleted
    - Track blacklisted CVs for reference
    - Maintain data history while keeping database organized

  3. Security
    - Existing RLS policies apply
    - No changes to permissions needed
*/

-- Add archive status column if not exists
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'cv_files' AND column_name = 'archive_status'
  ) THEN
    ALTER TABLE cv_files ADD COLUMN archive_status text DEFAULT 'ACTIVE' 
    CHECK (archive_status IN ('ACTIVE', 'ARCHIVED', 'BLACKLISTED'));
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'cv_files' AND column_name = 'archived_at'
  ) THEN
    ALTER TABLE cv_files ADD COLUMN archived_at timestamptz;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'cv_files' AND column_name = 'archived_reason'
  ) THEN
    ALTER TABLE cv_files ADD COLUMN archived_reason text;
  END IF;
END $$;