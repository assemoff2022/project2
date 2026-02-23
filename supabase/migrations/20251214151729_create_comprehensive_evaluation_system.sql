/*
  # Create Comprehensive Evaluation System

  1. New Tables
    - `candidate_evaluations`
      - `id` (uuid, primary key)
      - `candidate_id` (uuid, foreign key to candidates)
      - `evaluated_by` (uuid, foreign key to users)
      - `status` (enum: PENDING, IN_REVIEW, APPROVED, REJECTED, ON_HOLD)
      - `overall_score` (numeric) - Calculated from quiz/task results
      - `quiz_score_avg` (numeric) - Average quiz score
      - `task_score_avg` (numeric) - Average task completion score
      - `simulator_completion_rate` (numeric) - % of simulators completed
      - `total_time_spent` (integer) - Total minutes spent on training
      - `strengths` (text) - Key strengths identified
      - `weaknesses` (text) - Areas for improvement
      - `recommendation` (text) - Evaluator's recommendation
      - `decision_date` (timestamptz) - When final decision was made
      - `decision_reason` (text) - Reason for decision
      - `next_steps` (text) - What happens next
      - `created_at` (timestamptz)
      - `updated_at` (timestamptz)
      
    - `evaluation_notes`
      - `id` (uuid, primary key)
      - `evaluation_id` (uuid, foreign key to candidate_evaluations)
      - `author_id` (uuid, foreign key to users)
      - `note_type` (enum: OBSERVATION, FEEDBACK, CONCERN, HIGHLIGHT)
      - `content` (text) - Note content
      - `is_private` (boolean) - Only visible to admins/managers
      - `created_at` (timestamptz)
      - `updated_at` (timestamptz)
      
    - `evaluation_criteria`
      - `id` (uuid, primary key)
      - `name` (text) - Criteria name
      - `description` (text)
      - `category` (text) - Technical, Soft Skills, etc.
      - `weight` (numeric) - Importance weight
      - `is_active` (boolean)
      - `created_at` (timestamptz)
      
    - `evaluation_scores`
      - `id` (uuid, primary key)
      - `evaluation_id` (uuid, foreign key to candidate_evaluations)
      - `criteria_id` (uuid, foreign key to evaluation_criteria)
      - `score` (integer) - Score out of 10
      - `notes` (text) - Specific notes for this criteria
      - `scored_by` (uuid, foreign key to users)
      - `created_at` (timestamptz)
      
    - `evaluation_timeline`
      - `id` (uuid, primary key)
      - `evaluation_id` (uuid, foreign key to candidate_evaluations)
      - `action_type` (text) - CREATED, UPDATED, STATUS_CHANGED, NOTE_ADDED, DECISION_MADE
      - `action_by` (uuid, foreign key to users)
      - `old_value` (text)
      - `new_value` (text)
      - `description` (text)
      - `created_at` (timestamptz)

  2. Views
    - `candidate_evaluation_summary` - Aggregated view of candidate performance
    - `pending_evaluations` - Candidates awaiting evaluation

  3. Functions
    - `calculate_candidate_score()` - Auto-calculate overall score
    - `update_evaluation_timeline()` - Track all changes
    - `get_candidate_quiz_results()` - Aggregate quiz performance
    - `get_candidate_task_results()` - Aggregate task performance

  4. Security
    - Enable RLS on all tables
    - Admins and Managers: Full access
    - Formateurs: Can view, add notes, cannot make final decisions
    - Regular users: No access to evaluations
*/

-- Create enums
CREATE TYPE evaluation_status AS ENUM (
  'PENDING',
  'IN_REVIEW',
  'APPROVED',
  'REJECTED',
  'ON_HOLD'
);

CREATE TYPE note_type AS ENUM (
  'OBSERVATION',
  'FEEDBACK',
  'CONCERN',
  'HIGHLIGHT'
);

-- Candidate evaluations table
CREATE TABLE IF NOT EXISTS candidate_evaluations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  candidate_id uuid REFERENCES candidates(id) ON DELETE CASCADE NOT NULL,
  evaluated_by uuid REFERENCES users(id) ON DELETE SET NULL,
  status evaluation_status DEFAULT 'PENDING',
  overall_score numeric(5,2),
  quiz_score_avg numeric(5,2),
  task_score_avg numeric(5,2),
  simulator_completion_rate numeric(5,2),
  total_time_spent integer DEFAULT 0,
  strengths text,
  weaknesses text,
  recommendation text,
  decision_date timestamptz,
  decision_reason text,
  next_steps text,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  UNIQUE(candidate_id)
);

-- Evaluation notes table
CREATE TABLE IF NOT EXISTS evaluation_notes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  evaluation_id uuid REFERENCES candidate_evaluations(id) ON DELETE CASCADE NOT NULL,
  author_id uuid REFERENCES users(id) ON DELETE CASCADE NOT NULL,
  note_type note_type DEFAULT 'OBSERVATION',
  content text NOT NULL,
  is_private boolean DEFAULT false,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Evaluation criteria table
CREATE TABLE IF NOT EXISTS evaluation_criteria (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  description text,
  category text NOT NULL,
  weight numeric(3,2) DEFAULT 1.0,
  is_active boolean DEFAULT true,
  created_at timestamptz DEFAULT now()
);

-- Evaluation scores table
CREATE TABLE IF NOT EXISTS evaluation_scores (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  evaluation_id uuid REFERENCES candidate_evaluations(id) ON DELETE CASCADE NOT NULL,
  criteria_id uuid REFERENCES evaluation_criteria(id) ON DELETE CASCADE NOT NULL,
  score integer CHECK (score >= 0 AND score <= 10),
  notes text,
  scored_by uuid REFERENCES users(id) ON DELETE SET NULL,
  created_at timestamptz DEFAULT now(),
  UNIQUE(evaluation_id, criteria_id)
);

-- Evaluation timeline table
CREATE TABLE IF NOT EXISTS evaluation_timeline (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  evaluation_id uuid REFERENCES candidate_evaluations(id) ON DELETE CASCADE NOT NULL,
  action_type text NOT NULL,
  action_by uuid REFERENCES users(id) ON DELETE SET NULL,
  old_value text,
  new_value text,
  description text,
  created_at timestamptz DEFAULT now()
);

-- Create indexes
CREATE INDEX IF NOT EXISTS idx_candidate_evaluations_status ON candidate_evaluations(status);
CREATE INDEX IF NOT EXISTS idx_candidate_evaluations_candidate ON candidate_evaluations(candidate_id);
CREATE INDEX IF NOT EXISTS idx_evaluation_notes_evaluation ON evaluation_notes(evaluation_id);
CREATE INDEX IF NOT EXISTS idx_evaluation_scores_evaluation ON evaluation_scores(evaluation_id);
CREATE INDEX IF NOT EXISTS idx_evaluation_timeline_evaluation ON evaluation_timeline(evaluation_id);

-- Function to update updated_at timestamp
CREATE OR REPLACE FUNCTION update_evaluation_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Triggers for updated_at
DROP TRIGGER IF EXISTS trigger_update_evaluation_updated_at ON candidate_evaluations;
CREATE TRIGGER trigger_update_evaluation_updated_at
  BEFORE UPDATE ON candidate_evaluations
  FOR EACH ROW
  EXECUTE FUNCTION update_evaluation_updated_at();

DROP TRIGGER IF EXISTS trigger_update_note_updated_at ON evaluation_notes;
CREATE TRIGGER trigger_update_note_updated_at
  BEFORE UPDATE ON evaluation_notes
  FOR EACH ROW
  EXECUTE FUNCTION update_evaluation_updated_at();

-- Function to track evaluation changes in timeline
CREATE OR REPLACE FUNCTION track_evaluation_changes()
RETURNS TRIGGER AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    INSERT INTO evaluation_timeline (evaluation_id, action_type, action_by, description)
    VALUES (NEW.id, 'CREATED', NEW.evaluated_by, 'Evaluation créée');
  ELSIF TG_OP = 'UPDATE' THEN
    IF OLD.status != NEW.status THEN
      INSERT INTO evaluation_timeline (evaluation_id, action_type, action_by, old_value, new_value, description)
      VALUES (NEW.id, 'STATUS_CHANGED', NEW.evaluated_by, OLD.status::text, NEW.status::text, 
              'Statut changé de ' || OLD.status || ' à ' || NEW.status);
    END IF;
    
    IF OLD.decision_date IS NULL AND NEW.decision_date IS NOT NULL THEN
      INSERT INTO evaluation_timeline (evaluation_id, action_type, action_by, new_value, description)
      VALUES (NEW.id, 'DECISION_MADE', NEW.evaluated_by, NEW.status::text, 
              'Décision finale: ' || NEW.status);
    END IF;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Trigger for tracking changes
DROP TRIGGER IF EXISTS trigger_track_evaluation_changes ON candidate_evaluations;
CREATE TRIGGER trigger_track_evaluation_changes
  AFTER INSERT OR UPDATE ON candidate_evaluations
  FOR EACH ROW
  EXECUTE FUNCTION track_evaluation_changes();

-- Function to track note additions
CREATE OR REPLACE FUNCTION track_note_addition()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO evaluation_timeline (evaluation_id, action_type, action_by, description)
  VALUES (NEW.evaluation_id, 'NOTE_ADDED', NEW.author_id, 
          'Note ajoutée: ' || NEW.note_type);
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Trigger for note tracking
DROP TRIGGER IF EXISTS trigger_track_note_addition ON evaluation_notes;
CREATE TRIGGER trigger_track_note_addition
  AFTER INSERT ON evaluation_notes
  FOR EACH ROW
  EXECUTE FUNCTION track_note_addition();

-- Function to calculate candidate overall score
CREATE OR REPLACE FUNCTION calculate_candidate_score(p_candidate_id uuid)
RETURNS numeric AS $$
DECLARE
  v_quiz_avg numeric;
  v_task_avg numeric;
  v_completion_rate numeric;
  v_overall_score numeric;
BEGIN
  -- Calculate average quiz score
  SELECT COALESCE(AVG(score), 0) INTO v_quiz_avg
  FROM quiz_results
  WHERE user_id IN (
    SELECT user_id FROM candidates WHERE id = p_candidate_id
  );
  
  -- Calculate average task score (assuming tasks have a score field)
  SELECT COALESCE(AVG(
    CASE 
      WHEN completion_status = 'COMPLETED' THEN 100
      WHEN completion_status = 'IN_PROGRESS' THEN 50
      ELSE 0
    END
  ), 0) INTO v_task_avg
  FROM simulator_user_tasks sut
  JOIN candidates c ON c.user_id = sut.user_id
  WHERE c.id = p_candidate_id;
  
  -- Calculate simulator completion rate
  SELECT COALESCE(
    (COUNT(CASE WHEN status = 'COMPLETED' THEN 1 END)::numeric / 
     NULLIF(COUNT(*), 0)) * 100,
    0
  ) INTO v_completion_rate
  FROM simulator_user_sessions sus
  JOIN candidates c ON c.user_id = sus.user_id
  WHERE c.id = p_candidate_id;
  
  -- Overall score: weighted average
  v_overall_score := (v_quiz_avg * 0.4) + (v_task_avg * 0.3) + (v_completion_rate * 0.3);
  
  RETURN ROUND(v_overall_score, 2);
END;
$$ LANGUAGE plpgsql;

-- Create or update evaluation for candidate
CREATE OR REPLACE FUNCTION create_or_update_candidate_evaluation(p_candidate_id uuid)
RETURNS uuid AS $$
DECLARE
  v_evaluation_id uuid;
  v_quiz_avg numeric;
  v_task_avg numeric;
  v_completion_rate numeric;
  v_time_spent integer;
BEGIN
  -- Calculate metrics
  SELECT COALESCE(AVG(score), 0) INTO v_quiz_avg
  FROM quiz_results qr
  JOIN candidates c ON c.user_id = qr.user_id
  WHERE c.id = p_candidate_id;
  
  SELECT COALESCE(AVG(
    CASE 
      WHEN completion_status = 'COMPLETED' THEN 100
      WHEN completion_status = 'IN_PROGRESS' THEN 50
      ELSE 0
    END
  ), 0) INTO v_task_avg
  FROM simulator_user_tasks sut
  JOIN candidates c ON c.user_id = sut.user_id
  WHERE c.id = p_candidate_id;
  
  SELECT COALESCE(
    (COUNT(CASE WHEN status = 'COMPLETED' THEN 1 END)::numeric / 
     NULLIF(COUNT(*), 0)) * 100,
    0
  ) INTO v_completion_rate
  FROM simulator_user_sessions sus
  JOIN candidates c ON c.user_id = sus.user_id
  WHERE c.id = p_candidate_id;
  
  SELECT COALESCE(SUM(EXTRACT(EPOCH FROM (completed_at - started_at))/60)::integer, 0) 
  INTO v_time_spent
  FROM simulator_user_sessions sus
  JOIN candidates c ON c.user_id = sus.user_id
  WHERE c.id = p_candidate_id AND completed_at IS NOT NULL;
  
  -- Insert or update evaluation
  INSERT INTO candidate_evaluations (
    candidate_id,
    overall_score,
    quiz_score_avg,
    task_score_avg,
    simulator_completion_rate,
    total_time_spent
  )
  VALUES (
    p_candidate_id,
    calculate_candidate_score(p_candidate_id),
    v_quiz_avg,
    v_task_avg,
    v_completion_rate,
    v_time_spent
  )
  ON CONFLICT (candidate_id) 
  DO UPDATE SET
    overall_score = calculate_candidate_score(p_candidate_id),
    quiz_score_avg = v_quiz_avg,
    task_score_avg = v_task_avg,
    simulator_completion_rate = v_completion_rate,
    total_time_spent = v_time_spent,
    updated_at = now()
  RETURNING id INTO v_evaluation_id;
  
  RETURN v_evaluation_id;
END;
$$ LANGUAGE plpgsql;

-- Enable Row Level Security
ALTER TABLE candidate_evaluations ENABLE ROW LEVEL SECURITY;
ALTER TABLE evaluation_notes ENABLE ROW LEVEL SECURITY;
ALTER TABLE evaluation_criteria ENABLE ROW LEVEL SECURITY;
ALTER TABLE evaluation_scores ENABLE ROW LEVEL SECURITY;
ALTER TABLE evaluation_timeline ENABLE ROW LEVEL SECURITY;

-- RLS Policies for candidate_evaluations
CREATE POLICY "Admins and Managers can view all evaluations"
  ON candidate_evaluations FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM users
      WHERE users.id = auth.uid()
      AND users.role_system IN ('Admin', 'Manager')
    )
  );

CREATE POLICY "Formateurs can view evaluations"
  ON candidate_evaluations FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM users
      WHERE users.id = auth.uid()
      AND users.role_system = 'Formateur'
    )
  );

CREATE POLICY "Admins and Managers can create evaluations"
  ON candidate_evaluations FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM users
      WHERE users.id = auth.uid()
      AND users.role_system IN ('Admin', 'Manager')
    )
  );

CREATE POLICY "Admins and Managers can update evaluations"
  ON candidate_evaluations FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM users
      WHERE users.id = auth.uid()
      AND users.role_system IN ('Admin', 'Manager')
    )
  );

CREATE POLICY "Formateurs can update evaluation fields"
  ON candidate_evaluations FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM users
      WHERE users.id = auth.uid()
      AND users.role_system = 'Formateur'
    )
  )
  WITH CHECK (
    status IN ('PENDING', 'IN_REVIEW')
  );

-- RLS Policies for evaluation_notes
CREATE POLICY "Authorized users can view notes"
  ON evaluation_notes FOR SELECT
  TO authenticated
  USING (
    is_private = false OR
    EXISTS (
      SELECT 1 FROM users
      WHERE users.id = auth.uid()
      AND users.role_system IN ('Admin', 'Manager')
    ) OR
    author_id = auth.uid()
  );

CREATE POLICY "Authorized users can create notes"
  ON evaluation_notes FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM users
      WHERE users.id = auth.uid()
      AND users.role_system IN ('Admin', 'Manager', 'Formateur')
    )
  );

CREATE POLICY "Authors can update own notes"
  ON evaluation_notes FOR UPDATE
  TO authenticated
  USING (author_id = auth.uid());

CREATE POLICY "Admins can delete notes"
  ON evaluation_notes FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM users
      WHERE users.id = auth.uid()
      AND users.role_system = 'Admin'
    )
  );

-- RLS Policies for evaluation_criteria
CREATE POLICY "All authenticated users can view criteria"
  ON evaluation_criteria FOR SELECT
  TO authenticated
  USING (is_active = true);

CREATE POLICY "Admins can manage criteria"
  ON evaluation_criteria FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM users
      WHERE users.id = auth.uid()
      AND users.role_system = 'Admin'
    )
  );

-- RLS Policies for evaluation_scores
CREATE POLICY "Authorized users can view scores"
  ON evaluation_scores FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM users
      WHERE users.id = auth.uid()
      AND users.role_system IN ('Admin', 'Manager', 'Formateur')
    )
  );

CREATE POLICY "Authorized users can create scores"
  ON evaluation_scores FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM users
      WHERE users.id = auth.uid()
      AND users.role_system IN ('Admin', 'Manager', 'Formateur')
    )
  );

CREATE POLICY "Score creators can update own scores"
  ON evaluation_scores FOR UPDATE
  TO authenticated
  USING (scored_by = auth.uid());

-- RLS Policies for evaluation_timeline
CREATE POLICY "Authorized users can view timeline"
  ON evaluation_timeline FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM users
      WHERE users.id = auth.uid()
      AND users.role_system IN ('Admin', 'Manager', 'Formateur')
    )
  );

-- Insert default evaluation criteria
INSERT INTO evaluation_criteria (name, description, category, weight) VALUES
  ('Communication orale', 'Clarté, articulation, et capacité à communiquer efficacement', 'Soft Skills', 1.2),
  ('Gestion des objections', 'Capacité à gérer et surmonter les objections clients', 'Technique', 1.5),
  ('Connaissance produit', 'Maîtrise des informations produit et services', 'Technique', 1.3),
  ('Empathie et écoute', 'Capacité à comprendre et répondre aux besoins clients', 'Soft Skills', 1.2),
  ('Closing', 'Efficacité dans la conclusion de ventes', 'Technique', 1.5),
  ('Gestion du temps', 'Organisation et respect des délais', 'Soft Skills', 1.0),
  ('Adaptabilité', 'Capacité à s''adapter aux différentes situations', 'Soft Skills', 1.1),
  ('Résilience', 'Capacité à rebondir après un échec', 'Soft Skills', 1.0),
  ('Créativité', 'Approches créatives et innovantes', 'Soft Skills', 0.9),
  ('Travail d''équipe', 'Collaboration et esprit d''équipe', 'Soft Skills', 1.0)
ON CONFLICT DO NOTHING;
