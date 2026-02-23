/*
  # Sync All Existing User Permissions (Correct Version)
  
  1. Problem
    - Users have no permissions assigned in user_permissions table
    - Previous sync used role_id (wrong table)
    
  2. Solution
    - Clear all existing user_permissions
    - Rebuild them based on role_system matching roles.name
    - This maps users to correct permission templates
    
  3. Mapping
    - Users with role_system 'Admin' -> Admin permissions
    - Users with role_system 'Manager' -> Manager permissions
    - Users with role_system 'Formateur' -> Formateur permissions
    - Users with role_system 'Employé' -> Employé permissions
    - Users with role_system 'Participant' -> Participant permissions
*/

-- Clear all existing user permissions
TRUNCATE user_permissions;

-- Rebuild permissions for all users based on their role_system
INSERT INTO user_permissions (user_id, permission_id, can_view, can_create, can_edit, can_delete)
SELECT 
  u.id as user_id,
  rp.permission_id,
  rp.can_view,
  rp.can_create,
  rp.can_edit,
  rp.can_delete
FROM users u
INNER JOIN roles r ON r.name = u.role_system::text
INNER JOIN role_permissions rp ON rp.role_id = r.id
ON CONFLICT (user_id, permission_id) DO UPDATE SET
  can_view = EXCLUDED.can_view,
  can_create = EXCLUDED.can_create,
  can_edit = EXCLUDED.can_edit,
  can_delete = EXCLUDED.can_delete,
  updated_at = now();
