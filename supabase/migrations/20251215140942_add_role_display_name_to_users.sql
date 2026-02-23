/*
  # Add role display name to users

  1. Changes
    - Add `role` text column to users table for display purposes
    - This will store values like "Employé Closer", "Employé Setter", etc.
    - Default to role_system value for existing users

  2. Security
    - No RLS changes needed
*/

-- Add role column to users table
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' 
      AND table_name = 'users' 
      AND column_name = 'role'
  ) THEN
    ALTER TABLE users ADD COLUMN role text;
    
    -- Set default values for existing users based on role_system
    UPDATE users SET role = role_system::text WHERE role IS NULL;
  END IF;
END $$;
