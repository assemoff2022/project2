/*
  # Add Separate Quiz Categories
  
  1. Updates
    - Ensure quiz_category enum has: closer, community_manager, assistant_technique
    - These are the 3 distinct role-based categories
  
  2. Notes
    - We'll add the new enum values first
    - Data migration will happen after commit
*/

-- Add 'closer' enum value if it doesn't exist
DO $$ 
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_enum WHERE enumlabel = 'closer' AND enumtypid = 'quiz_category'::regtype) THEN
    ALTER TYPE quiz_category ADD VALUE IF NOT EXISTS 'closer';
  END IF;
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

-- Add 'community_manager' enum value if it doesn't exist
DO $$ 
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_enum WHERE enumlabel = 'community_manager' AND enumtypid = 'quiz_category'::regtype) THEN
    ALTER TYPE quiz_category ADD VALUE IF NOT EXISTS 'community_manager';
  END IF;
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;
