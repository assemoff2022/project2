/*
  # Fix CV Files RLS - Remove Old Policies
  
  1. RLS Policy Updates
    - Drop old "Staff can manage CV database" policy that references role_system
    - Ensure only permission-based policies remain active
    
  2. Security Notes
    - The permission-based policies were already created in a previous migration
    - This migration just ensures no conflicting old policies remain
*/

-- Drop the old role_system-based policy if it still exists
DROP POLICY IF EXISTS "Staff can manage CV database" ON cv_files;
