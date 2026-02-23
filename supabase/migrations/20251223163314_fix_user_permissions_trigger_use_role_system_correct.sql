/*
  # Fix User Permissions Trigger to Use role_system (Correct Fix)
  
  1. Problem
    - Previous fix used role_id which points to company_roles (Closer, Setter, etc.)
    - Permission system uses 'roles' table (Admin, Manager, Formateur, etc.)
    - Users have role_system enum that matches roles.name
    
  2. Solution
    - Update triggers to match users.role_system with roles.name
    - This properly connects users to their permission templates
    
  3. Note
    - role_id -> company_roles (job title: Closer, Setter, etc.)
    - role_system -> matches roles.name (permission level: Admin, Manager, etc.)
*/

-- Drop existing triggers
DROP TRIGGER IF EXISTS trigger_assign_user_permissions ON users;
DROP TRIGGER IF EXISTS trigger_update_user_permissions_on_role_change ON users;

-- Recreate function to assign role permissions using role_system
CREATE OR REPLACE FUNCTION assign_role_permissions_to_new_user()
RETURNS TRIGGER
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Insert user permissions based on role_system matching roles.name
  INSERT INTO user_permissions (user_id, permission_id, can_view, can_create, can_edit, can_delete)
  SELECT 
    NEW.id,
    rp.permission_id,
    rp.can_view,
    rp.can_create,
    rp.can_edit,
    rp.can_delete
  FROM role_permissions rp
  INNER JOIN roles r ON r.id = rp.role_id
  WHERE r.name = NEW.role_system::text
  ON CONFLICT (user_id, permission_id) DO UPDATE SET
    can_view = EXCLUDED.can_view,
    can_create = EXCLUDED.can_create,
    can_edit = EXCLUDED.can_edit,
    can_delete = EXCLUDED.can_delete,
    updated_at = now();
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Recreate trigger to assign permissions on user creation
CREATE TRIGGER trigger_assign_user_permissions
  AFTER INSERT ON users
  FOR EACH ROW
  EXECUTE FUNCTION assign_role_permissions_to_new_user();

-- Recreate function for role changes using role_system
CREATE OR REPLACE FUNCTION update_user_permissions_on_role_change()
RETURNS TRIGGER
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Only update if role_system changed
  IF OLD.role_system IS DISTINCT FROM NEW.role_system THEN
    -- Delete existing permissions
    DELETE FROM user_permissions WHERE user_id = NEW.id;
    
    -- Insert new permissions based on new role_system
    INSERT INTO user_permissions (user_id, permission_id, can_view, can_create, can_edit, can_delete)
    SELECT 
      NEW.id,
      rp.permission_id,
      rp.can_view,
      rp.can_create,
      rp.can_edit,
      rp.can_delete
    FROM role_permissions rp
    INNER JOIN roles r ON r.id = rp.role_id
    WHERE r.name = NEW.role_system::text;
  END IF;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Recreate trigger for role updates
CREATE TRIGGER trigger_update_user_permissions_on_role_change
  AFTER UPDATE ON users
  FOR EACH ROW
  EXECUTE FUNCTION update_user_permissions_on_role_change();
