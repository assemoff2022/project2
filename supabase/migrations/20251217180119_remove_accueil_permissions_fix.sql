/*
  # Remove Accueil Permissions (Fix)
  
  This migration removes all permissions related to the "Accueil" module since it's no longer
  a navigable tab in the application. The previous migration used 'home' but the actual
  module name is 'Accueil'.
  
  1. Changes
    - Delete all user_permissions entries for the 'Accueil' module
    - Delete all permissions entries for the 'Accueil' module
*/

-- Delete user permissions for Accueil module
DELETE FROM user_permissions
WHERE permission_id IN (
  SELECT id FROM permissions WHERE module_name = 'Accueil'
);

-- Delete permissions for Accueil module
DELETE FROM permissions
WHERE module_name = 'Accueil';
