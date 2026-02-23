/*
  # Remove Accueil (Home) Permissions
  
  This migration removes all permissions related to the "home" module since it's no longer
  a navigable tab in the application.
  
  1. Changes
    - Delete all user_permissions entries for the 'home' module
    - Delete all permissions entries for the 'home' module
*/

-- Delete user permissions for home module
DELETE FROM user_permissions
WHERE permission_id IN (
  SELECT id FROM permissions WHERE module_name = 'home'
);

-- Delete permissions for home module
DELETE FROM permissions
WHERE module_name = 'home';
