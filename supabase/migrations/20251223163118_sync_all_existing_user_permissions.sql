/*
  # Sync All Existing User Permissions
  
  1. Problem
    - Previous trigger was broken and didn't assign permissions properly
    - Existing users may have no or incorrect permissions in user_permissions table
    
  2. Solution
    - Clear all existing user_permissions
    - Rebuild them based on current role_id for all users
    - This ensures everyone has the correct permissions for their role
    
  3. Impact
    - All users will have fresh, correct permissions based on their role
    - Fixes issue where managers couldn't upload CVs due to missing permissions
*/

-- Clear all existing user permissions
TRUNCATE user_permissions;

-- Rebuild permissions for all users based on their current role_id
INSERT INTO user_permissions (user_id, permission_id, can_view, can_create, can_edit, can_delete)
SELECT 
  u.id as user_id,
  rp.permission_id,
  rp.can_view,
  rp.can_create,
  rp.can_edit,
  rp.can_delete
FROM users u
INNER JOIN role_permissions rp ON rp.role_id = u.role_id
WHERE u.role_id IS NOT NULL
ON CONFLICT (user_id, permission_id) DO UPDATE SET
  can_view = EXCLUDED.can_view,
  can_create = EXCLUDED.can_create,
  can_edit = EXCLUDED.can_edit,
  can_delete = EXCLUDED.can_delete,
  updated_at = now();
