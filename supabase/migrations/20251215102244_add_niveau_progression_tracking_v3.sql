/*
  # Add Niveau Progression Tracking for Closer Quizzes

  1. New Tables
    - `closer_niveau_progress` - Tracks which niveau each Closer has unlocked
      - `id` (uuid, primary key)
      - `user_id` (uuid, references auth.users)
      - `current_niveau` (integer) - The current niveau the Closer has unlocked (1-5)
      - `niveau_1_validated` (boolean) - Whether niveau 1 has been validated
      - `niveau_2_validated` (boolean) - Whether niveau 2 has been validated
      - `niveau_3_validated` (boolean) - Whether niveau 3 has been validated
      - `niveau_4_validated` (boolean) - Whether niveau 4 has been validated
      - `niveau_5_validated` (boolean) - Whether niveau 5 has been validated
      - `created_at` (timestamptz)
      - `updated_at` (timestamptz)

  2. Security
    - Enable RLS on `closer_niveau_progress` table
    - Add policies for authenticated users to manage progress
*/

-- Create closer_niveau_progress table if it doesn't exist
CREATE TABLE IF NOT EXISTS closer_niveau_progress (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  current_niveau integer DEFAULT 1 CHECK (current_niveau >= 1 AND current_niveau <= 5),
  niveau_1_validated boolean DEFAULT false,
  niveau_2_validated boolean DEFAULT false,
  niveau_3_validated boolean DEFAULT false,
  niveau_4_validated boolean DEFAULT false,
  niveau_5_validated boolean DEFAULT false,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  UNIQUE(user_id)
);

-- Enable RLS
ALTER TABLE closer_niveau_progress ENABLE ROW LEVEL SECURITY;

-- Drop existing policies if they exist
DROP POLICY IF EXISTS "Users can view own progress" ON closer_niveau_progress;
DROP POLICY IF EXISTS "Users can insert own progress" ON closer_niveau_progress;
DROP POLICY IF EXISTS "Authenticated users can update progress" ON closer_niveau_progress;

-- Policy for users to read their own progress
CREATE POLICY "Users can view own progress"
  ON closer_niveau_progress
  FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

-- Policy for users to insert their own progress
CREATE POLICY "Users can insert own progress"
  ON closer_niveau_progress
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

-- Policy for authenticated users to update progress (will be refined later based on roles)
CREATE POLICY "Authenticated users can update progress"
  ON closer_niveau_progress
  FOR UPDATE
  TO authenticated
  USING (true)
  WITH CHECK (true);

-- Function to update updated_at timestamp
CREATE OR REPLACE FUNCTION update_closer_niveau_progress_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Trigger to automatically update updated_at
DROP TRIGGER IF EXISTS update_closer_niveau_progress_updated_at_trigger ON closer_niveau_progress;
CREATE TRIGGER update_closer_niveau_progress_updated_at_trigger
  BEFORE UPDATE ON closer_niveau_progress
  FOR EACH ROW
  EXECUTE FUNCTION update_closer_niveau_progress_updated_at();
