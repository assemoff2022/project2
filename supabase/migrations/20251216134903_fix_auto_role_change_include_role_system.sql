/*
  # Fix auto-change role to include role_system field

  1. Changes
    - Updates trigger function to set all three role fields
    - Sets role, role_id, AND role_system to 'Employé'
    - Ensures complete role change when user is approved
  
  2. Security
    - Function runs with SECURITY DEFINER to bypass RLS
*/

-- Update function to also set role_system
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
    
    -- Update all role fields to Employé
    IF employe_role_id IS NOT NULL THEN
      NEW.role_id := employe_role_id;
      NEW.role := 'Employé';
      NEW.role_system := 'Employé';
    END IF;
  END IF;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
