/*
  # Add Candidate Archive and Blacklist System

  1. Changes
    - Add `archive_status` column to `candidates` table
      - Values: 'ACTIVE', 'ARCHIVED', 'BLACKLISTED'
      - Default: 'ACTIVE'
    
    - Add `archived_at` timestamp column
    - Add `archived_reason` text column for notes

  2. Purpose
    - Allow candidates to be archived instead of permanently deleted
    - Track blacklisted candidates for reference
    - Maintain data history while keeping database organized
*/

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'candidates' AND column_name = 'archive_status'
  ) THEN
    ALTER TABLE candidates ADD COLUMN archive_status text DEFAULT 'ACTIVE' 
    CHECK (archive_status IN ('ACTIVE', 'ARCHIVED', 'BLACKLISTED'));
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'candidates' AND column_name = 'archived_at'
  ) THEN
    ALTER TABLE candidates ADD COLUMN archived_at timestamptz;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'candidates' AND column_name = 'archived_reason'
  ) THEN
    ALTER TABLE candidates ADD COLUMN archived_reason text;
  END IF;
END $$;