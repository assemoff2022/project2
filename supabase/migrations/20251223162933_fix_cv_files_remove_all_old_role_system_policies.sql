/*
  # Fix CV Files - Remove ALL Old role_system Policies
  
  1. Problem
    - There are duplicate policies on cv_files table
    - Old policies check for role_system values like 'Admin', 'Manager', 'Formateur'
    - These values no longer exist after migration to company roles
    - Users now have role_system like 'Closer', 'Setter', etc.
    
  2. Solution
    - Drop ALL old role_system-based policies
    - Keep only the permission-based policies that use user_can_* functions
    
  3. Security
    - Permission-based policies ensure proper access control
    - Users must have cv_database permissions to access cv_files
*/

-- Drop ALL old role_system-based policies
DROP POLICY IF EXISTS "Staff can upload CV files" ON cv_files;
DROP POLICY IF EXISTS "Staff can view CV files" ON cv_files;
DROP POLICY IF EXISTS "Staff can update CV files" ON cv_files;
DROP POLICY IF EXISTS "Staff can delete CV files" ON cv_files;
DROP POLICY IF EXISTS "Staff can manage CV database" ON cv_files;

-- The permission-based policies already exist and will remain:
-- - "Users with create permission can insert cv files"
-- - "Users with view permission can view cv files"
-- - "Users with edit permission can update cv files"
-- - "Users with delete permission can delete cv files"
