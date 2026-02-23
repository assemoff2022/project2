/*
  # Fix User Permissions Trigger to Use role_id
  
  1. Problem
    - Current trigger uses role_system (enum: Closer, Setter, etc.)
    - Tries to match r.name which has values like 'Admin', 'Manager', etc.
    - These never match, so permissions are never assigned
    
  2. Solution
    - Update triggers to use role_id field instead
    - Directly join on role_id FK relationship
    - This ensures permissions are properly assigned when users are created/updated
    
  3. Impact
    - New users will get permissions based on their role_id
    - Existing users need permissions manually synced (see next step)
*/

-- Drop existing triggers
DROP TRIGGER IF EXISTS trigger_assign_user_permissions ON users;
DROP TRIGGER IF EXISTS trigger_update_user_permissions_on_role_change ON users;

-- Recreate function to assign role permissions using role_id
CREATE OR REPLACE FUNCTION assign_role_permissions_to_new_user()
RETURNS TRIGGER
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Only proceed if user has a role_id
  IF NEW.role_id IS NOT NULL THEN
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
    WHERE rp.role_id = NEW.role_id
    ON CONFLICT (user_id, permission_id) DO UPDATE SET
      can_view = EXCLUDED.can_view,
      can_create = EXCLUDED.can_create,
      can_edit = EXCLUDED.can_edit,
      can_delete = EXCLUDED.can_delete,
      updated_at = now();
  END IF;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Recreate trigger to assign permissions on user creation
CREATE TRIGGER trigger_assign_user_permissions
  AFTER INSERT ON users
  FOR EACH ROW
  EXECUTE FUNCTION assign_role_permissions_to_new_user();

-- Recreate function for role changes using role_id
CREATE OR REPLACE FUNCTION update_user_permissions_on_role_change()
RETURNS TRIGGER
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Only update if role_id changed
  IF OLD.role_id IS DISTINCT FROM NEW.role_id THEN
    -- Delete existing permissions
    DELETE FROM user_permissions WHERE user_id = NEW.id;
    
    -- Insert new permissions based on new role_id
    IF NEW.role_id IS NOT NULL THEN
      INSERT INTO user_permissions (user_id, permission_id, can_view, can_create, can_edit, can_delete)
      SELECT 
        NEW.id,
        rp.permission_id,
        rp.can_view,
        rp.can_create,
        rp.can_edit,
        rp.can_delete
      FROM role_permissions rp
      WHERE rp.role_id = NEW.role_id;
    END IF;
  END IF;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Recreate trigger for role updates
CREATE TRIGGER trigger_update_user_permissions_on_role_change
  AFTER UPDATE ON users
  FOR EACH ROW
  EXECUTE FUNCTION update_user_permissions_on_role_change();
