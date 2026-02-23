/*
  # Fix Evaluation System Enums

  1. Changes
    - Create evaluation enums only if they don't already exist
    - Ensures evaluation system works correctly

  2. Security
    - No changes to RLS policies
*/

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'evaluation_status') THEN
    CREATE TYPE evaluation_status AS ENUM (
      'PENDING',
      'IN_REVIEW',
      'APPROVED',
      'REJECTED',
      'ON_HOLD'
    );
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'note_type') THEN
    CREATE TYPE note_type AS ENUM (
      'OBSERVATION',
      'FEEDBACK',
      'CONCERN',
      'HIGHLIGHT'
    );
  END IF;
END $$;
