/*
  # Auto-Add Category to Enum Trigger

  1. Function
    - `add_category_to_enum()` - Automatically adds category_key to quiz_category enum when creating/updating sub_roles
    - Checks if the enum value already exists before adding to prevent duplicates
    - Uses dynamic SQL to safely add enum values

  2. Trigger
    - `trigger_add_category_to_enum` - Fires BEFORE INSERT OR UPDATE on sub_roles
    - Ensures category_key exists in quiz_category enum before the row is committed
    - Prevents constraint violations when new sub-roles are created

  3. Security
    - Function runs with SECURITY DEFINER to allow enum modification
    - Only affects quiz_category enum, no other data access
*/

-- Create function to add category to enum if it doesn't exist
CREATE OR REPLACE FUNCTION add_category_to_enum()
RETURNS TRIGGER
SECURITY DEFINER
AS $$
BEGIN
  -- Check if the enum value already exists
  IF NOT EXISTS (
    SELECT 1
    FROM pg_enum e
    JOIN pg_type t ON e.enumtypid = t.oid
    WHERE t.typname = 'quiz_category'
    AND e.enumlabel = NEW.category_key
  ) THEN
    -- Add the new enum value
    EXECUTE format('ALTER TYPE quiz_category ADD VALUE IF NOT EXISTS %L', NEW.category_key);
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create trigger that fires before insert or update
DROP TRIGGER IF EXISTS trigger_add_category_to_enum ON sub_roles;

CREATE TRIGGER trigger_add_category_to_enum
  BEFORE INSERT OR UPDATE OF category_key ON sub_roles
  FOR EACH ROW
  EXECUTE FUNCTION add_category_to_enum();
