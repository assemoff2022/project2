/*
  # Fix Candidates Table - Make email nullable
  
  1. Changes
    - Remove NOT NULL constraint from email field
    - Remove UNIQUE constraint from email field temporarily
    - Add new UNIQUE constraint that allows multiple NULLs
  
  2. Reason
    - CVs uploaded may not have email addresses
    - Need to allow creating candidates without email initially
    - Multiple candidates can have NULL emails, but non-NULL emails must be unique
*/

-- Drop existing unique constraint on email
ALTER TABLE candidates DROP CONSTRAINT IF EXISTS candidates_email_key;

-- Make email nullable
ALTER TABLE candidates ALTER COLUMN email DROP NOT NULL;

-- Add a unique constraint that allows multiple NULLs
-- This uses a unique index with a WHERE clause to only enforce uniqueness for non-NULL values
CREATE UNIQUE INDEX IF NOT EXISTS candidates_email_unique_idx 
ON candidates (email) 
WHERE email IS NOT NULL AND email != '';
