/*
  # Update Roles Table Structure

  1. Changes Made
    - Add `role_general` column - general company role (e.g., "closer", "manager")
    - Remove `hierarchy_level` column - no longer needed
    - Remove `description` column - no longer needed
  
  2. Migration Details
    - Preserves existing role data (name and display_name)
    - Adds nullable role_general for backward compatibility
    - Uses safe DROP IF EXISTS for removed columns
*/

-- Add the new role_general column
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'roles' AND column_name = 'role_general'
  ) THEN
    ALTER TABLE roles ADD COLUMN role_general text;
  END IF;
END $$;

-- Remove hierarchy_level column if it exists
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'roles' AND column_name = 'hierarchy_level'
  ) THEN
    ALTER TABLE roles DROP COLUMN hierarchy_level;
  END IF;
END $$;

-- Remove description column if it exists
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'roles' AND column_name = 'description'
  ) THEN
    ALTER TABLE roles DROP COLUMN description;
  END IF;
END $$;
