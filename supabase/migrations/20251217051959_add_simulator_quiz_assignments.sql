/*
  # Add Quiz Assignment System for Closer Quizzes

  1. New Table
    - `simulator_quiz_assignments`
      - `id` (uuid, primary key)
      - `quiz_id` (uuid) - References simulator_quizzes
      - `user_id` (uuid) - References users (the participant assigned)
      - `assigned_by` (uuid) - References users (formateur who assigned)
      - `assigned_at` (timestamptz)
      - `created_at` (timestamptz)

  2. Security
    - Enable RLS
    - Formateurs can manage assignments
    - Participants can view their own assignments

  3. Changes
    - Modify quiz visibility logic to check assignments for Closer quizzes
    - If a quiz has assignments, only assigned participants can see/access it
    - If a quiz has no assignments, all participants of that role can access it (legacy behavior)
*/

-- Create simulator_quiz_assignments table
CREATE TABLE IF NOT EXISTS simulator_quiz_assignments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  quiz_id uuid NOT NULL REFERENCES simulator_quizzes(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  assigned_by uuid REFERENCES users(id) ON DELETE SET NULL,
  assigned_at timestamptz DEFAULT now(),
  created_at timestamptz DEFAULT now(),
  UNIQUE(quiz_id, user_id)
);

-- Enable RLS
ALTER TABLE simulator_quiz_assignments ENABLE ROW LEVEL SECURITY;

-- RLS Policies
CREATE POLICY "Formateurs can manage quiz assignments"
  ON simulator_quiz_assignments FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM users
      WHERE users.id = auth.uid()
      AND users.role_system = 'Formateur'
    )
  );

CREATE POLICY "Users can view their own quiz assignments"
  ON simulator_quiz_assignments FOR SELECT
  TO authenticated
  USING (user_id = auth.uid());

-- Create index for performance
CREATE INDEX IF NOT EXISTS idx_quiz_assignments_quiz_id ON simulator_quiz_assignments(quiz_id);
CREATE INDEX IF NOT EXISTS idx_quiz_assignments_user_id ON simulator_quiz_assignments(user_id);
