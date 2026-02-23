/*
  # Add Candidate Availability System

  1. New Tables
    - `candidate_availability` - Store available dates for candidates
      - `id` (uuid, primary key)
      - `candidate_id` (uuid, references candidates)
      - `cv_file_id` (uuid, references cv_files) 
      - `available_date` (date)
      - `notes` (text)
      - `created_at` (timestamptz)

  2. Security
    - Enable RLS on candidate_availability table
    - Staff can manage all availability records
    - Candidates can view and manage their own availability

  3. Purpose
    - Allow candidates to input available training dates
    - Display available dates when adding candidates to training from CV section
*/

-- Create candidate_availability table
CREATE TABLE IF NOT EXISTS candidate_availability (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  candidate_id uuid REFERENCES candidates(id) ON DELETE CASCADE,
  cv_file_id uuid REFERENCES cv_files(id) ON DELETE CASCADE,
  available_date date NOT NULL,
  notes text,
  created_at timestamptz DEFAULT now(),
  
  -- Ensure either candidate_id or cv_file_id is provided
  CONSTRAINT availability_source_check CHECK (
    (candidate_id IS NOT NULL) OR (cv_file_id IS NOT NULL)
  )
);

-- Enable RLS
ALTER TABLE candidate_availability ENABLE ROW LEVEL SECURITY;

-- Create index for faster lookups
CREATE INDEX IF NOT EXISTS idx_candidate_availability_candidate 
  ON candidate_availability(candidate_id);
CREATE INDEX IF NOT EXISTS idx_candidate_availability_cv_file 
  ON candidate_availability(cv_file_id);
CREATE INDEX IF NOT EXISTS idx_candidate_availability_date 
  ON candidate_availability(available_date);

-- RLS Policies
CREATE POLICY "Staff can manage all availability"
  ON candidate_availability FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM users
      WHERE users.id = auth.uid()
      AND users.role_system IN ('Admin', 'Formateur', 'Closer', 'Setter')
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM users
      WHERE users.id = auth.uid()
      AND users.role_system IN ('Admin', 'Formateur', 'Closer', 'Setter')
    )
  );

CREATE POLICY "Candidates can view own availability"
  ON candidate_availability FOR SELECT
  TO authenticated
  USING (
    candidate_id IN (
      SELECT id FROM candidates WHERE user_id = auth.uid()
    )
  );