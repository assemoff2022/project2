/*
  # Update course_target_roles to use sub_roles

  1. Changes
    - Drop foreign key constraint to company_roles
    - Add foreign key constraint to sub_roles
    - Data is already migrated since sub_roles has the same IDs
  
  2. Security
    - No RLS changes needed
*/

-- Drop the existing foreign key constraint to company_roles
ALTER TABLE course_target_roles
DROP CONSTRAINT IF EXISTS course_target_roles_role_id_fkey;

-- Add new foreign key constraint to sub_roles
ALTER TABLE course_target_roles
ADD CONSTRAINT course_target_roles_role_id_fkey 
FOREIGN KEY (role_id) REFERENCES sub_roles(id) ON DELETE CASCADE;
