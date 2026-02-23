/*
  # Create CM Mission Assignments System

  ## Summary
  This migration creates a system to assign Community Manager missions to specific participants.

  ## New Tables

  ### 1. `cm_mission_assignments`
  Tracks which Community Manager trainees are assigned to which missions
  - `id` (uuid, primary key)
  - `mission_id` (uuid) - References cm_missions
  - `user_id` (uuid) - References users (the trainee)
  - `assigned_by` (uuid) - References users (the formateur/admin who assigned)
  - `assigned_at` (timestamptz) - When the assignment was made
  - `completed_at` (timestamptz, nullable) - When the mission was completed
  - `status` (text) - assigned/in_progress/completed

  ## Security
  - Enable RLS on cm_mission_assignments table
  - Admins and Formateurs can manage all assignments
  - Community Manager trainees can view their own assignments

  ## Indexes
  - Index on mission_id for faster lookups
  - Index on user_id for participant queries
  - Composite unique index on (mission_id, user_id) to prevent duplicate assignments
*/

-- Create cm_mission_assignments table
CREATE TABLE IF NOT EXISTS cm_mission_assignments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  mission_id uuid NOT NULL REFERENCES cm_missions(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  assigned_by uuid REFERENCES users(id),
  assigned_at timestamptz DEFAULT now(),
  completed_at timestamptz,
  status text DEFAULT 'assigned' CHECK (status IN ('assigned', 'in_progress', 'completed')),
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Create indexes
CREATE INDEX IF NOT EXISTS idx_cm_mission_assignments_mission_id ON cm_mission_assignments(mission_id);
CREATE INDEX IF NOT EXISTS idx_cm_mission_assignments_user_id ON cm_mission_assignments(user_id);
CREATE UNIQUE INDEX IF NOT EXISTS idx_cm_mission_assignments_unique ON cm_mission_assignments(mission_id, user_id);

-- Enable RLS
ALTER TABLE cm_mission_assignments ENABLE ROW LEVEL SECURITY;

-- Policy: Admins and Formateurs can view all assignments
CREATE POLICY "Admins and Formateurs can view all cm mission assignments"
  ON cm_mission_assignments
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM users
      WHERE users.id = auth.uid()
      AND users.role_system IN ('Admin', 'Formateur')
    )
    OR user_id = auth.uid()
  );

-- Policy: Admins and Formateurs can insert assignments
CREATE POLICY "Admins and Formateurs can insert cm mission assignments"
  ON cm_mission_assignments
  FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM users
      WHERE users.id = auth.uid()
      AND users.role_system IN ('Admin', 'Formateur')
    )
  );

-- Policy: Admins and Formateurs can update assignments
CREATE POLICY "Admins and Formateurs can update cm mission assignments"
  ON cm_mission_assignments
  FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM users
      WHERE users.id = auth.uid()
      AND users.role_system IN ('Admin', 'Formateur')
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM users
      WHERE users.id = auth.uid()
      AND users.role_system IN ('Admin', 'Formateur')
    )
  );

-- Policy: Admins and Formateurs can delete assignments
CREATE POLICY "Admins and Formateurs can delete cm mission assignments"
  ON cm_mission_assignments
  FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM users
      WHERE users.id = auth.uid()
      AND users.role_system IN ('Admin', 'Formateur')
    )
  );

-- Policy: Community Manager trainees can update their own assignment status
CREATE POLICY "CM trainees can update own assignment status"
  ON cm_mission_assignments
  FOR UPDATE
  TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());
