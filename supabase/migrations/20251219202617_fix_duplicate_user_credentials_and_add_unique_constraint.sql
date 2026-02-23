/*
  # Fix Duplicate User Credentials and Add Unique Constraint

  1. Changes
    - Delete old duplicate credentials, keeping only the most recent one per candidate
    - Add unique constraint on candidate_id to prevent future duplicates
  
  2. Security
    - Ensures each candidate has only one set of credentials
    - Prevents confusion and errors from duplicate entries
*/

-- Delete old duplicate credentials, keeping only the most recent one
DELETE FROM user_credentials
WHERE id IN (
  SELECT uc1.id
  FROM user_credentials uc1
  INNER JOIN (
    SELECT 
      candidate_id,
      MAX(created_at) as max_created_at
    FROM user_credentials
    WHERE candidate_id IS NOT NULL
    GROUP BY candidate_id
    HAVING COUNT(*) > 1
  ) uc2 ON uc1.candidate_id = uc2.candidate_id
  WHERE uc1.created_at < uc2.max_created_at
);

-- Add unique constraint on candidate_id (allowing NULL for non-candidate users)
DO $$ 
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint 
    WHERE conname = 'user_credentials_candidate_id_key'
  ) THEN
    ALTER TABLE user_credentials 
    ADD CONSTRAINT user_credentials_candidate_id_key 
    UNIQUE (candidate_id);
  END IF;
END $$;
