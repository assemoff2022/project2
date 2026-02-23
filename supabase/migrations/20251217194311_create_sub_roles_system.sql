/*
  # Create Sub-Roles System for Participant and Employé

  1. New Tables
    - `sub_roles` - Stores sub-roles for Participant and Employé users
      - `id` (uuid, primary key)
      - `name` (text, unique)
      - `display_name` (text)
      - `created_at` (timestamptz)
  
  2. Changes to Users Table
    - Add `sub_role_id` column - references sub_roles table
    - Remove `role_id` column (company_roles reference)
  
  3. Changes to Candidates Table
    - Add `sub_role_id` column - references sub_roles table
    - Keep `assigned_role_id` for backward compatibility during transition
  
  4. Data Migration
    - Migrate company_roles to sub_roles
    - Migrate user role_id to sub_role_id for Participant and Employé users
    - Migrate candidate assigned_role_id to sub_role_id
  
  5. Security
    - Enable RLS on sub_roles table
    - Add policies for authenticated users to read
    - Add policies for admins to manage
*/

-- Create sub_roles table
CREATE TABLE IF NOT EXISTS sub_roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text UNIQUE NOT NULL,
  display_name text NOT NULL,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE sub_roles ENABLE ROW LEVEL SECURITY;

-- Policies for sub_roles
CREATE POLICY "Anyone can view sub roles"
  ON sub_roles FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Admins can manage sub roles"
  ON sub_roles FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM users
      WHERE users.id = auth.uid()
      AND users.role_system = 'Admin'
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM users
      WHERE users.id = auth.uid()
      AND users.role_system = 'Admin'
    )
  );

-- Migrate data from company_roles to sub_roles
INSERT INTO sub_roles (id, name, display_name, created_at)
SELECT id, name, display_name, created_at
FROM company_roles
ON CONFLICT (name) DO NOTHING;

-- Add sub_role_id to users table
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'users' AND column_name = 'sub_role_id'
  ) THEN
    ALTER TABLE users ADD COLUMN sub_role_id uuid REFERENCES sub_roles(id) ON DELETE SET NULL;
    CREATE INDEX IF NOT EXISTS idx_users_sub_role ON users(sub_role_id);
  END IF;
END $$;

-- Migrate role_id to sub_role_id for Participant and Employé users
UPDATE users
SET sub_role_id = role_id
WHERE role_system IN ('Participant', 'Employé')
AND role_id IS NOT NULL
AND sub_role_id IS NULL;

-- Add sub_role_id to candidates table
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'candidates' AND column_name = 'sub_role_id'
  ) THEN
    ALTER TABLE candidates ADD COLUMN sub_role_id uuid REFERENCES sub_roles(id) ON DELETE SET NULL;
    CREATE INDEX IF NOT EXISTS idx_candidates_sub_role ON candidates(sub_role_id);
  END IF;
END $$;

-- Migrate assigned_role_id to sub_role_id for candidates
UPDATE candidates
SET sub_role_id = assigned_role_id
WHERE assigned_role_id IS NOT NULL
AND sub_role_id IS NULL;

-- Remove role_id from users table (only for Participant/Employé as it's no longer needed)
UPDATE users
SET role_id = NULL
WHERE role_system IN ('Participant', 'Employé');
