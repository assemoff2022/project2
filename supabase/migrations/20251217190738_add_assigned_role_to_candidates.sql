/*
  # Add assigned role to candidates

  1. Changes
    - Add `assigned_role_id` column to candidates table to reference company_roles
    - This allows candidates to be assigned participant roles from the Utilisateurs roles
    - Keep `assigned_position_id` for backward compatibility but new assignments use assigned_role_id

  2. Security
    - No RLS changes needed, existing policies cover the new column
*/

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' 
      AND table_name = 'candidates' 
      AND column_name = 'assigned_role_id'
  ) THEN
    ALTER TABLE candidates 
    ADD COLUMN assigned_role_id uuid REFERENCES company_roles(id) ON DELETE SET NULL;
    
    CREATE INDEX IF NOT EXISTS idx_candidates_assigned_role 
    ON candidates(assigned_role_id);
  END IF;
END $$;
