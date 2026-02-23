/*
  # Add Closer and Setter Roles to user_role Enum

  ## Changes
  Adds missing role values to the user_role enum type:
  - Closer: Sales closer role
  - Setter: Appointment setter role

  ## Why This Is Needed
  The Edge Function and frontend support Closer and Setter roles,
  but these values were missing from the database enum definition.

  ## Security
  - No data changes, only enum extension
  - Existing RLS policies remain unchanged
*/

-- Add Closer role if it doesn't exist
DO $$ 
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_enum 
    WHERE enumlabel = 'Closer' 
    AND enumtypid = (SELECT oid FROM pg_type WHERE typname = 'user_role')
  ) THEN
    ALTER TYPE user_role ADD VALUE 'Closer';
  END IF;
END $$;

-- Add Setter role if it doesn't exist
DO $$ 
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_enum 
    WHERE enumlabel = 'Setter' 
    AND enumtypid = (SELECT oid FROM pg_type WHERE typname = 'user_role')
  ) THEN
    ALTER TYPE user_role ADD VALUE 'Setter';
  END IF;
END $$;
