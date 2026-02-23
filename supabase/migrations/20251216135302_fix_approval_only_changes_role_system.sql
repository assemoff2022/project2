/*
  # Fix approval to only change application role (role_system)

  1. Changes
    - Updates trigger to ONLY change role_system from Participant to Employé
    - Company role (role_id, role) stays unchanged
    - User keeps their Closer/Setter/CM role but gains Employé application status
  
  2. Security
    - Function runs with SECURITY DEFINER to bypass RLS
*/

-- Update function to only change role_system, not company role
CREATE OR REPLACE FUNCTION auto_update_role_on_approval()
RETURNS TRIGGER AS $$
BEGIN
  -- Check if user_status changed to CONFIRMED
  IF NEW.user_status = 'CONFIRMED' AND (OLD.user_status IS NULL OR OLD.user_status != 'CONFIRMED') THEN
    -- Only update role_system to Employé
    -- Keep role_id and role unchanged (company role stays the same)
    NEW.role_system := 'Employé';
  END IF;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
