/*
  # Add Display Order to Sub Roles

  1. Changes
    - Add `display_order` column to sub_roles table
    - Set initial values based on current order
    - Add index for ordering queries
    
  2. Purpose
    - Allow custom ordering of sub-roles in the UI
    - Maintain consistent order across sessions
*/

-- Add display_order column
ALTER TABLE sub_roles ADD COLUMN IF NOT EXISTS display_order integer;

-- Set initial order based on current name order
DO $$
DECLARE
  role_record RECORD;
  counter INTEGER := 0;
BEGIN
  FOR role_record IN 
    SELECT id FROM sub_roles ORDER BY name
  LOOP
    counter := counter + 1;
    UPDATE sub_roles SET display_order = counter WHERE id = role_record.id;
  END LOOP;
END $$;

-- Make display_order NOT NULL with default
ALTER TABLE sub_roles ALTER COLUMN display_order SET NOT NULL;
ALTER TABLE sub_roles ALTER COLUMN display_order SET DEFAULT 0;

-- Create index for faster ordering
CREATE INDEX IF NOT EXISTS idx_sub_roles_display_order ON sub_roles(display_order);
