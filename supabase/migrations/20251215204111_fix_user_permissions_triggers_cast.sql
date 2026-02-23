/*
  # Fix User Permissions Triggers with Type Cast

  ## Overview
  Updates the trigger functions to properly cast user_role enum to text when joining with roles table.

  ## Changes
  - Updates assign_role_permissions_to_new_user() to cast role_system
  - Updates update_user_permissions_on_role_change() to cast role_system
*/

-- Update function to assign role permissions to new user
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
  INNER JOIN roles r ON r.name = NEW.role_system::text
  WHERE r.id = rp.role_id
  ON CONFLICT (user_id, permission_id) DO UPDATE SET
    can_view = EXCLUDED.can_view,
    can_create = EXCLUDED.can_create,
    can_edit = EXCLUDED.can_edit,
    can_delete = EXCLUDED.can_delete,
    updated_at = now();
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Update function for role changes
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
    INNER JOIN roles r ON r.name = NEW.role_system::text
    WHERE r.id = rp.role_id;
  END IF;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;
