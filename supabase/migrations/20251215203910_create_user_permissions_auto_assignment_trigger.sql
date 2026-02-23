/*
  # Create User Permissions Auto-Assignment Trigger

  ## Overview
  This migration creates a trigger that automatically assigns role-based permissions
  to newly created users by copying from role_permissions to user_permissions.

  ## Components
  1. Function: assign_role_permissions_to_new_user()
     - Executes when a new user is created
     - Copies all role_permissions for the user's role to user_permissions
     - Uses ON CONFLICT to handle duplicates
  
  2. Trigger: trigger_assign_user_permissions
     - Fires AFTER INSERT on users table
     - Calls the assignment function

  ## Security
  - Function is SECURITY DEFINER to allow permission assignment
  - Sets search_path to public for security
*/

-- Drop existing trigger and function if they exist
DROP TRIGGER IF EXISTS trigger_assign_user_permissions ON users;
DROP FUNCTION IF EXISTS assign_role_permissions_to_new_user();

-- Create function to assign role permissions to new user
CREATE OR REPLACE FUNCTION assign_role_permissions_to_new_user()
RETURNS TRIGGER
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Insert user permissions based on role permissions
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
  WHERE r.name = NEW.role_system
  ON CONFLICT (user_id, permission_id) DO UPDATE SET
    can_view = EXCLUDED.can_view,
    can_create = EXCLUDED.can_create,
    can_edit = EXCLUDED.can_edit,
    can_delete = EXCLUDED.can_delete,
    updated_at = now();
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create trigger to assign permissions on user creation
CREATE TRIGGER trigger_assign_user_permissions
  AFTER INSERT ON users
  FOR EACH ROW
  EXECUTE FUNCTION assign_role_permissions_to_new_user();

-- Also create a trigger for role changes
CREATE OR REPLACE FUNCTION update_user_permissions_on_role_change()
RETURNS TRIGGER
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Only update if role changed
  IF OLD.role_system IS DISTINCT FROM NEW.role_system THEN
    -- Delete existing permissions
    DELETE FROM user_permissions WHERE user_id = NEW.id;
    
    -- Insert new permissions based on new role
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
    WHERE r.name = NEW.role_system;
  END IF;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create trigger for role updates
DROP TRIGGER IF EXISTS trigger_update_user_permissions_on_role_change ON users;
CREATE TRIGGER trigger_update_user_permissions_on_role_change
  AFTER UPDATE ON users
  FOR EACH ROW
  EXECUTE FUNCTION update_user_permissions_on_role_change();
