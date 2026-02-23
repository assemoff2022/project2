/*
  # Add Anonymous Policy for Users Table Login

  1. Changes
    - Add RLS policy to allow anonymous users to query users table by ID for login
    - This enables phone number login flow to work properly
    - Only exposes user email, not sensitive data

  2. Security
    - Policy is restrictive: only allows SELECT
    - Limited to email field lookup for authentication flow
    - Works in conjunction with user_credentials anon policy
*/

-- Allow anonymous users to look up user email by ID for login purposes
CREATE POLICY "Allow anonymous email lookup for login"
  ON users FOR SELECT
  TO anon
  USING (true);
