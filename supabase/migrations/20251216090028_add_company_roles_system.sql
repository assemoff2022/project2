/*
  # Add Company Roles System

  1. New Tables
    - `company_roles` - Stores company-specific roles (Closer, CM, etc.)
      - `id` (uuid, primary key)
      - `name` (text, unique)
      - `display_name` (text)
      - `created_at` (timestamptz)
  
  2. Changes to Users Table
    - Add `role_id` column - references company_roles table
  
  3. Security
    - Enable RLS on company_roles table
    - Add policies for authenticated users to read
    - Add policies for admins to manage
*/

-- Create company_roles table
CREATE TABLE IF NOT EXISTS company_roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text UNIQUE NOT NULL,
  display_name text NOT NULL,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE company_roles ENABLE ROW LEVEL SECURITY;

-- Policies for company_roles
CREATE POLICY "Anyone can view company roles"
  ON company_roles FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Admins can manage company roles"
  ON company_roles FOR ALL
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

-- Add role_id to users table
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'users' AND column_name = 'role_id'
  ) THEN
    ALTER TABLE users ADD COLUMN role_id uuid REFERENCES company_roles(id);
  END IF;
END $$;

-- Insert some default company roles
INSERT INTO company_roles (name, display_name) VALUES
  ('Closer', 'Closer'),
  ('Community Manager', 'Community Manager'),
  ('Assistant Technique', 'Assistant Technique'),
  ('Setter', 'Setter')
ON CONFLICT (name) DO NOTHING;
