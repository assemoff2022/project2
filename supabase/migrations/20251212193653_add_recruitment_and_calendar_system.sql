/*
  # Système de Recrutement et Calendrier

  ## 1. Nouvelles Tables
  
  ### training_calendar
  Calendrier des sessions de formation
  - `id` (uuid, primary key)
  - `training_id` (uuid, référence trainings)
  - `title` (text)
  - `description` (text)
  - `start_date` (timestamp)
  - `end_date` (timestamp)
  - `max_participants` (integer)
  - `location` (text)
  - `is_online` (boolean)
  - `created_by` (uuid, référence users)
  - `created_at`, `updated_at` (timestamps)
  
  ### calendar_participants
  Participants inscrits aux sessions
  - `id` (uuid, primary key)
  - `calendar_id` (uuid, référence training_calendar)
  - `user_id` (uuid, référence users)
  - `status` (enum: REGISTERED, CONFIRMED, CANCELLED, COMPLETED)
  - `registered_at` (timestamp)
  
  ### recruitment_pipeline
  États du pipeline de recrutement
  - `id` (uuid, primary key)
  - `candidate_id` (uuid, référence candidates)
  - `stage` (enum: NEW, SCREENING, INTERVIEW, TEST, OFFER, HIRED, REJECTED)
  - `notes` (text)
  - `changed_by` (uuid, référence users)
  - `changed_at` (timestamp)

  ## 2. Sécurité
  - RLS activé sur toutes les tables
  - Policies pour staff et participants
*/

-- Types énumérés
CREATE TYPE participant_status AS ENUM ('REGISTERED', 'CONFIRMED', 'CANCELLED', 'COMPLETED');
CREATE TYPE recruitment_stage AS ENUM ('NEW', 'SCREENING', 'INTERVIEW', 'TEST', 'OFFER', 'HIRED', 'REJECTED');

-- Table: training_calendar
CREATE TABLE IF NOT EXISTS training_calendar (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  training_id uuid REFERENCES trainings(id) ON DELETE CASCADE,
  title text NOT NULL,
  description text,
  start_date timestamptz NOT NULL,
  end_date timestamptz NOT NULL,
  max_participants integer DEFAULT 20,
  location text,
  is_online boolean DEFAULT false,
  created_by uuid REFERENCES users(id) ON DELETE SET NULL,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

CREATE INDEX idx_training_calendar_training ON training_calendar(training_id);
CREATE INDEX idx_training_calendar_dates ON training_calendar(start_date, end_date);

-- Table: calendar_participants
CREATE TABLE IF NOT EXISTS calendar_participants (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  calendar_id uuid NOT NULL REFERENCES training_calendar(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  status participant_status NOT NULL DEFAULT 'REGISTERED',
  registered_at timestamptz DEFAULT now(),
  UNIQUE(calendar_id, user_id)
);

CREATE INDEX idx_calendar_participants_calendar ON calendar_participants(calendar_id);
CREATE INDEX idx_calendar_participants_user ON calendar_participants(user_id);

-- Table: recruitment_pipeline
CREATE TABLE IF NOT EXISTS recruitment_pipeline (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  candidate_id uuid NOT NULL REFERENCES candidates(id) ON DELETE CASCADE,
  stage recruitment_stage NOT NULL DEFAULT 'NEW',
  notes text,
  changed_by uuid REFERENCES users(id) ON DELETE SET NULL,
  changed_at timestamptz DEFAULT now()
);

CREATE INDEX idx_recruitment_pipeline_candidate ON recruitment_pipeline(candidate_id);
CREATE INDEX idx_recruitment_pipeline_stage ON recruitment_pipeline(stage);

-- RLS
ALTER TABLE training_calendar ENABLE ROW LEVEL SECURITY;
ALTER TABLE calendar_participants ENABLE ROW LEVEL SECURITY;
ALTER TABLE recruitment_pipeline ENABLE ROW LEVEL SECURITY;

-- Politiques training_calendar
CREATE POLICY "All authenticated users can view training calendar"
  ON training_calendar FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Staff can manage training calendar"
  ON training_calendar FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM users
      WHERE users.id = auth.uid()
      AND users.role_system = ANY (ARRAY['Admin'::user_role, 'Manager'::user_role, 'Formateur'::user_role])
    )
  );

-- Politiques calendar_participants
CREATE POLICY "Users can view own registrations"
  ON calendar_participants FOR SELECT
  TO authenticated
  USING (user_id = auth.uid());

CREATE POLICY "Users can register for sessions"
  ON calendar_participants FOR INSERT
  TO authenticated
  WITH CHECK (user_id = auth.uid());

CREATE POLICY "Users can update own registrations"
  ON calendar_participants FOR UPDATE
  TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

CREATE POLICY "Staff can view all registrations"
  ON calendar_participants FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM users
      WHERE users.id = auth.uid()
      AND users.role_system = ANY (ARRAY['Admin'::user_role, 'Manager'::user_role, 'Formateur'::user_role])
    )
  );

CREATE POLICY "Staff can manage registrations"
  ON calendar_participants FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM users
      WHERE users.id = auth.uid()
      AND users.role_system = ANY (ARRAY['Admin'::user_role, 'Manager'::user_role, 'Formateur'::user_role])
    )
  );

-- Politiques recruitment_pipeline
CREATE POLICY "Staff can view recruitment pipeline"
  ON recruitment_pipeline FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM users
      WHERE users.id = auth.uid()
      AND users.role_system = ANY (ARRAY['Admin'::user_role, 'Manager'::user_role])
    )
  );

CREATE POLICY "Staff can manage recruitment pipeline"
  ON recruitment_pipeline FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM users
      WHERE users.id = auth.uid()
      AND users.role_system = ANY (ARRAY['Admin'::user_role, 'Manager'::user_role])
    )
  );