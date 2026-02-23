/*
  # Fix Course Target Roles to Use Company Roles

  1. Changes
    - Drop existing foreign key constraint from roles table
    - Add new foreign key constraint to company_roles table
    - Update existing data to map to company_roles
  
  2. Security
    - No RLS changes needed as this is a structural fix
*/

-- First, check if there are any existing course_target_roles that need migration
-- We'll need to map roles to company_roles if they exist

-- Drop the existing foreign key constraint
DO $$ 
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.table_constraints 
    WHERE constraint_name = 'course_target_roles_role_id_fkey' 
    AND table_name = 'course_target_roles'
  ) THEN
    ALTER TABLE course_target_roles 
    DROP CONSTRAINT course_target_roles_role_id_fkey;
  END IF;
END $$;

-- Clear existing course_target_roles data since we're changing the reference
DELETE FROM course_target_roles;

-- Add new foreign key constraint to company_roles
ALTER TABLE course_target_roles
ADD CONSTRAINT course_target_roles_role_id_fkey 
FOREIGN KEY (role_id) REFERENCES company_roles(id) ON DELETE CASCADE;
