/*
  # Add Participant and Employé Company Roles
  
  1. Changes
    - Add "Participant" company role for trainees
    - Add "Employé" company role for approved employees
  
  2. Notes
    - These roles represent the application/company status
    - Participant = in training
    - Employé = approved and working
*/

-- Insert Participant and Employé company roles
INSERT INTO company_roles (name, display_name) VALUES
  ('Participant', 'Participant'),
  ('Employé', 'Employé')
ON CONFLICT (name) DO NOTHING;