/*
  # Update approval trigger to use sub_roles

  1. Changes
    - Update auto role change trigger to use sub_role_id instead of role_id
    - Auto-assign Employé sub-role when participants are approved
  
  2. Security
    - No RLS changes needed
*/

-- Drop existing trigger
DROP TRIGGER IF EXISTS auto_role_change_on_approval ON users;
DROP FUNCTION IF EXISTS auto_role_change_on_approval();

-- Create updated function that uses sub_role_id
CREATE OR REPLACE FUNCTION auto_role_change_on_approval()
RETURNS TRIGGER AS $$
DECLARE
  employe_subrole_id uuid;
BEGIN
  IF OLD.user_status = 'TRAINEE' AND NEW.user_status = 'APPROVED' THEN
    -- Get the Employé sub-role ID
    SELECT id INTO employe_subrole_id
    FROM sub_roles
    WHERE name = 'Employé'
    LIMIT 1;
    
    -- Update the user's role_system and sub_role_id
    NEW.role_system := 'Employé';
    NEW.sub_role_id := employe_subrole_id;
  END IF;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Create trigger
CREATE TRIGGER auto_role_change_on_approval
  BEFORE UPDATE OF user_status ON users
  FOR EACH ROW
  EXECUTE FUNCTION auto_role_change_on_approval();
