/*
  # Fix evaluation_requests to allow archived status
  
  1. Changes
    - Drop the old CHECK constraint on status column
    - Add new CHECK constraint that includes 'archived' status
  
  2. Notes
    - This allows archiving evaluation requests
    - Archived requests can be re-approved later
*/

-- Drop the old constraint if it exists
DO $$ 
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.constraint_column_usage 
    WHERE table_name = 'evaluation_requests' 
    AND column_name = 'status'
  ) THEN
    ALTER TABLE evaluation_requests 
    DROP CONSTRAINT IF EXISTS evaluation_requests_status_check;
  END IF;
END $$;

-- Add new constraint with archived status
ALTER TABLE evaluation_requests 
ADD CONSTRAINT evaluation_requests_status_check 
CHECK (status IN ('pending', 'approved', 'rejected', 'archived'));