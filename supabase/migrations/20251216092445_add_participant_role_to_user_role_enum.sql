/*
  # Add Participant Role to User Role Enum

  1. Changes
    - Add 'Participant' to the user_role enum type
    - This role will be used for users who are assigned positions during candidate recruitment
  
  2. Notes
    - Participant role inherits permissions from the default participant role permissions
    - When a candidate is assigned a position, they become a Participant with a specific company role
*/

-- Add 'Participant' to user_role enum if it doesn't exist
DO $$ 
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_enum 
    WHERE enumlabel = 'Participant' 
    AND enumtypid = (SELECT oid FROM pg_type WHERE typname = 'user_role')
  ) THEN
    ALTER TYPE user_role ADD VALUE 'Participant';
  END IF;
END $$;
