/*
  # Add Quiz Type System to Sub Roles

  1. Changes
    - Add `quiz_type` enum column to sub_roles table (using existing enum with values: closer_quiz, general_quiz)
    - Add `category_key` for mapping to existing quiz categories
    - Set default values for existing sub roles:
      * Closer → 'closer_quiz' type
      * Communité Manager → 'general_quiz' type  
      * Assistant Technique → 'general_quiz' type
      * Setter → 'general_quiz' type
    
  2. Purpose
    - Each sub role can now have its own quiz type (closer_quiz or general_quiz)
    - Simulator tabs will be dynamically generated based on sub roles
    - New sub roles will automatically get their own simulator tab
*/

-- Add columns without defaults first
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'sub_roles' AND column_name = 'quiz_type'
  ) THEN
    ALTER TABLE sub_roles ADD COLUMN quiz_type quiz_type;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'sub_roles' AND column_name = 'category_key'
  ) THEN
    ALTER TABLE sub_roles ADD COLUMN category_key text;
  END IF;
END $$;

-- Set quiz types for existing sub roles
UPDATE sub_roles 
SET 
  quiz_type = 'closer_quiz',
  category_key = 'closer'
WHERE name = 'Closer';

UPDATE sub_roles 
SET 
  quiz_type = 'general_quiz',
  category_key = 'community_manager'
WHERE name = 'Communité Manager';

UPDATE sub_roles 
SET 
  quiz_type = 'general_quiz',
  category_key = 'assistant_technique'
WHERE name = 'Assistant Technique';

UPDATE sub_roles 
SET 
  quiz_type = 'general_quiz',
  category_key = 'setter'
WHERE name = 'Setter';

-- Set default for future rows
ALTER TABLE sub_roles ALTER COLUMN quiz_type SET DEFAULT 'general_quiz';

-- Make quiz_type NOT NULL after setting all values
ALTER TABLE sub_roles ALTER COLUMN quiz_type SET NOT NULL;

-- Create index for faster lookups
CREATE INDEX IF NOT EXISTS idx_sub_roles_quiz_type ON sub_roles(quiz_type);
