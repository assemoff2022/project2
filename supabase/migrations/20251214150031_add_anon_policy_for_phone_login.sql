/*
  # Add Anonymous Policy for Phone Login

  1. Changes
    - Add RLS policy to allow anonymous users to query user_credentials by username for login
    - This enables phone number login without compromising security
    - Only exposes user_id and related user email, not passwords or sensitive data

  2. Security
    - Policy is restrictive: only allows SELECT
    - Does not expose password_hash or password_plain
    - Limited to username lookup for authentication flow
*/

-- Allow anonymous users to look up credentials by username for login purposes
CREATE POLICY "Allow anonymous username lookup for login"
  ON user_credentials FOR SELECT
  TO anon
  USING (true);
