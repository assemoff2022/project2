/*
  # Add User Credentials System for Position Assignments

  1. New Tables
    - `user_credentials`
      - `id` (uuid, primary key)
      - `user_id` (uuid, references auth.users)
      - `candidate_id` (uuid, references candidates)
      - `position_id` (uuid, references positions)
      - `username` (text, unique) - Random number for login
      - `password_hash` (text) - Hashed password
      - `password_plain` (text) - Plain text password for display (temporary storage)
      - `created_at` (timestamptz)
      - `updated_at` (timestamptz)

  2. Security
    - Enable RLS on `user_credentials` table
    - Add policy for admins and managers to view credentials
    - Add policy for users to view their own credentials

  3. Notes
    - This system allows position-assigned candidates to login with a random number instead of email
    - The plain password is stored temporarily for display purposes only
    - Username format: random 8-digit number
    - Password format: random 12-character string
*/

CREATE TABLE IF NOT EXISTS user_credentials (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE,
  candidate_id uuid REFERENCES candidates(id) ON DELETE CASCADE,
  position_id uuid REFERENCES positions(id) ON DELETE SET NULL,
  username text UNIQUE NOT NULL,
  password_hash text NOT NULL,
  password_plain text NOT NULL,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

ALTER TABLE user_credentials ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins and managers can view all credentials"
  ON user_credentials
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM users
      WHERE users.id = auth.uid()
      AND users.role_system IN ('Admin', 'Manager', 'Formateur')
    )
  );

CREATE POLICY "Users can view own credentials"
  ON user_credentials
  FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE INDEX IF NOT EXISTS idx_user_credentials_user_id ON user_credentials(user_id);
CREATE INDEX IF NOT EXISTS idx_user_credentials_candidate_id ON user_credentials(candidate_id);
CREATE INDEX IF NOT EXISTS idx_user_credentials_username ON user_credentials(username);
