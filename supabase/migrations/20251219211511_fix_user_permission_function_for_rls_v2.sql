/*
  # Fix User Permission Function for RLS Context

  1. Problem
    - The current user_has_permission function doesn't properly handle auth.uid() in RLS context
    - Manager users with can_edit=true on simulators are blocked from inserting assignments
    - Function returns false even when permissions are set correctly

  2. Solution
    - Recreate the permission check function with explicit user ID handling
    - Store auth.uid() in a variable to ensure it's evaluated correctly
    - Keep SECURITY DEFINER but improve the implementation

  3. Security
    - Functions still properly check user permissions
    - More reliable in RLS policy evaluation context
*/

-- Recreate the core permission checking function with improved handling
CREATE OR REPLACE FUNCTION user_has_permission(module_key text, action text)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  has_perm boolean;
  current_user_id uuid;
BEGIN
  -- Get current user ID explicitly
  current_user_id := auth.uid();
  
  -- If no user is authenticated, return false
  IF current_user_id IS NULL THEN
    RETURN false;
  END IF;
  
  -- Check permission based on action
  SELECT 
    CASE 
      WHEN action = 'view' THEN up.can_view
      WHEN action = 'create' THEN up.can_create
      WHEN action = 'edit' THEN up.can_edit
      WHEN action = 'delete' THEN up.can_delete
      ELSE false
    END INTO has_perm
  FROM user_permissions up
  JOIN permissions p ON p.id = up.permission_id
  WHERE up.user_id = current_user_id
    AND p.module_key = user_has_permission.module_key;
  
  RETURN COALESCE(has_perm, false);
END;
$$;

-- Recreate convenience functions with same approach
CREATE OR REPLACE FUNCTION user_can_view(module_key text)
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT user_has_permission(module_key, 'view');
$$;

CREATE OR REPLACE FUNCTION user_can_create(module_key text)
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT user_has_permission(module_key, 'create');
$$;

CREATE OR REPLACE FUNCTION user_can_edit(module_key text)
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT user_has_permission(module_key, 'edit');
$$;

CREATE OR REPLACE FUNCTION user_can_delete(module_key text)
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT user_has_permission(module_key, 'delete');
$$;
