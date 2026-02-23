/*
  # Create Global Formation Dates System

  1. New Tables
    - `formation_dates` - Store global formation/training dates
      - `id` (uuid, primary key)
      - `date` (date, unique)
      - `description` (text)
      - `capacity` (integer) - max number of participants
      - `is_active` (boolean) - whether date is available for selection
      - `created_by` (uuid, references users)
      - `created_at` (timestamptz)

  2. Security
    - Enable RLS on formation_dates table
    - Staff can manage all formation dates
    - All authenticated users can view active dates

  3. Purpose
    - Centralized management of training dates
    - Admin adds dates in Candidate tab
    - These dates are selectable when adding CV to formation
*/

-- Create formation_dates table
CREATE TABLE IF NOT EXISTS formation_dates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  date date NOT NULL UNIQUE,
  description text,
  capacity integer DEFAULT 20,
  is_active boolean DEFAULT true,
  created_by uuid REFERENCES users(id) ON DELETE SET NULL,
  created_at timestamptz DEFAULT now()
);

-- Enable RLS
ALTER TABLE formation_dates ENABLE ROW LEVEL SECURITY;

-- Create index for faster lookups
CREATE INDEX IF NOT EXISTS idx_formation_dates_date 
  ON formation_dates(date) WHERE is_active = true;
CREATE INDEX IF NOT EXISTS idx_formation_dates_active 
  ON formation_dates(is_active);

-- RLS Policies
CREATE POLICY "Staff can manage formation dates"
  ON formation_dates FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM users
      WHERE users.id = auth.uid()
      AND users.role_system IN ('Admin', 'Formateur', 'Manager')
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM users
      WHERE users.id = auth.uid()
      AND users.role_system IN ('Admin', 'Formateur', 'Manager')
    )
  );

CREATE POLICY "All authenticated users can view active formation dates"
  ON formation_dates FOR SELECT
  TO authenticated
  USING (is_active = true);