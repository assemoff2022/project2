/*
  # Auto-change role from Participant to Employé on approval

  1. Changes
    - Creates a trigger function to automatically update user role
    - When user_status changes from TRAINEE to CONFIRMED
    - Automatically changes role from "Participant" to "Employé"
    - Updates both role and role_id fields
  
  2. Security
    - Function runs with SECURITY DEFINER to bypass RLS
    - Only executes when status changes to CONFIRMED
*/

-- Create function to auto-update role on approval
CREATE OR REPLACE FUNCTION auto_update_role_on_approval()
RETURNS TRIGGER AS $$
DECLARE
  employe_role_id uuid;
BEGIN
  -- Check if user_status changed to CONFIRMED
  IF NEW.user_status = 'CONFIRMED' AND (OLD.user_status IS NULL OR OLD.user_status != 'CONFIRMED') THEN
    -- Get the Employé role ID
    SELECT id INTO employe_role_id
    FROM company_roles
    WHERE name = 'Employé'
    LIMIT 1;
    
    -- Update the user's role to Employé
    IF employe_role_id IS NOT NULL THEN
      NEW.role_id := employe_role_id;
      NEW.role := 'Employé';
    END IF;
  END IF;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Create trigger on users table
DROP TRIGGER IF EXISTS trigger_auto_update_role_on_approval ON users;
CREATE TRIGGER trigger_auto_update_role_on_approval
  BEFORE UPDATE ON users
  FOR EACH ROW
  EXECUTE FUNCTION auto_update_role_on_approval();
