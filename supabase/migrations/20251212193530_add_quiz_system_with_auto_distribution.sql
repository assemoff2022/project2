/*
  # Système de Quiz avec Répartition Automatique et Validation

  ## 1. Nouvelles Tables
  
  ### question_bank
  Banque de questions pour tous les types de quiz
  - `id` (uuid, primary key)
  - `scope` (enum: GENERAL, POST_CHAT, CM_POSTS, CUSTOM)
  - `post_id` (uuid, nullable - référence au poste si scope = POST_*)
  - `level` (integer 1-5)
  - `content` (jsonb - question, options, expected_keywords, attachments)
  - `is_active` (boolean)
  - `created_by` (uuid, référence users)
  - `created_at`, `updated_at` (timestamps)
  
  ### quiz_sessions
  Sessions de quiz pour chaque utilisateur
  - `id` (uuid, primary key)
  - `user_id` (uuid, référence users)
  - `scope` (enum: GENERAL, POST_CHAT, CM_POSTS, CUSTOM)
  - `post_id` (uuid, nullable)
  - `current_level` (integer 1-5)
  - `status` (enum: IN_PROGRESS, WAITING_APPROVAL, APPROVED, REJECTED, COMPLETED)
  - `started_at`, `updated_at` (timestamps)
  
  ### quiz_session_items
  Questions distribuées pour une session spécifique
  - `id` (uuid, primary key)
  - `session_id` (uuid, référence quiz_sessions)
  - `question_id` (uuid, référence question_bank)
  - `order_index` (integer)
  - `user_answer` (jsonb)
  - `is_correct` (boolean, nullable)
  - `score` (decimal, nullable)
  - `answered_at` (timestamp, nullable)
  
  ### level_approvals
  Validations des niveaux par le staff
  - `id` (uuid, primary key)
  - `session_id` (uuid, référence quiz_sessions)
  - `level` (integer)
  - `approved_by` (uuid, référence users)
  - `decision` (enum: APPROVED, REJECTED)
  - `staff_notes` (text, optional)
  - `approved_at` (timestamp)
  
  ### quiz_settings
  Configuration globale du système de quiz
  - `id` (uuid, primary key)
  - `validation_mode` (enum: MANUAL, AUTO_SCORE, HYBRID)
  - `auto_approve_threshold` (decimal - ex: 70.0)
  - `hybrid_threshold` (decimal - ex: 85.0)
  - `questions_per_level` (integer - 0 = toutes)
  - `updated_by` (uuid)
  - `updated_at` (timestamp)

  ## 2. Sécurité
  - RLS activé sur toutes les tables
  - Politiques pour utilisateurs et staff
*/

-- Types énumérés
CREATE TYPE quiz_scope AS ENUM ('GENERAL', 'POST_CHAT', 'CM_POSTS', 'CUSTOM');
CREATE TYPE session_status AS ENUM ('IN_PROGRESS', 'WAITING_APPROVAL', 'APPROVED', 'REJECTED', 'COMPLETED');
CREATE TYPE approval_decision AS ENUM ('APPROVED', 'REJECTED');
CREATE TYPE validation_mode AS ENUM ('MANUAL', 'AUTO_SCORE', 'HYBRID');

-- Table: question_bank
CREATE TABLE IF NOT EXISTS question_bank (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  scope quiz_scope NOT NULL DEFAULT 'GENERAL',
  post_id uuid REFERENCES positions(id) ON DELETE CASCADE,
  level integer NOT NULL CHECK (level >= 1 AND level <= 5),
  content jsonb NOT NULL DEFAULT '{}',
  is_active boolean DEFAULT true,
  created_by uuid REFERENCES users(id) ON DELETE SET NULL,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

CREATE INDEX idx_question_bank_scope_level ON question_bank(scope, level);
CREATE INDEX idx_question_bank_post_level ON question_bank(post_id, level) WHERE post_id IS NOT NULL;

-- Table: quiz_sessions
CREATE TABLE IF NOT EXISTS quiz_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  scope quiz_scope NOT NULL DEFAULT 'GENERAL',
  post_id uuid REFERENCES positions(id) ON DELETE CASCADE,
  current_level integer NOT NULL DEFAULT 1 CHECK (current_level >= 1 AND current_level <= 5),
  status session_status NOT NULL DEFAULT 'IN_PROGRESS',
  started_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

CREATE INDEX idx_quiz_sessions_user ON quiz_sessions(user_id);
CREATE INDEX idx_quiz_sessions_status ON quiz_sessions(status);

-- Table: quiz_session_items
CREATE TABLE IF NOT EXISTS quiz_session_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id uuid NOT NULL REFERENCES quiz_sessions(id) ON DELETE CASCADE,
  question_id uuid NOT NULL REFERENCES question_bank(id) ON DELETE CASCADE,
  order_index integer NOT NULL,
  user_answer jsonb DEFAULT '{}',
  is_correct boolean,
  score decimal(5,2),
  answered_at timestamptz
);

CREATE INDEX idx_quiz_session_items_session ON quiz_session_items(session_id);

-- Table: level_approvals
CREATE TABLE IF NOT EXISTS level_approvals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id uuid NOT NULL REFERENCES quiz_sessions(id) ON DELETE CASCADE,
  level integer NOT NULL CHECK (level >= 1 AND level <= 5),
  approved_by uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  decision approval_decision NOT NULL,
  staff_notes text,
  approved_at timestamptz DEFAULT now()
);

CREATE INDEX idx_level_approvals_session ON level_approvals(session_id);

-- Table: quiz_settings
CREATE TABLE IF NOT EXISTS quiz_settings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  validation_mode validation_mode NOT NULL DEFAULT 'MANUAL',
  auto_approve_threshold decimal(5,2) DEFAULT 70.0,
  hybrid_threshold decimal(5,2) DEFAULT 85.0,
  questions_per_level integer DEFAULT 0,
  updated_by uuid REFERENCES users(id) ON DELETE SET NULL,
  updated_at timestamptz DEFAULT now()
);

-- Insérer les paramètres par défaut
INSERT INTO quiz_settings (validation_mode, auto_approve_threshold, hybrid_threshold, questions_per_level)
VALUES ('MANUAL', 70.0, 85.0, 10)
ON CONFLICT DO NOTHING;

-- RLS
ALTER TABLE question_bank ENABLE ROW LEVEL SECURITY;
ALTER TABLE quiz_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE quiz_session_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE level_approvals ENABLE ROW LEVEL SECURITY;
ALTER TABLE quiz_settings ENABLE ROW LEVEL SECURITY;

-- Politiques question_bank
CREATE POLICY "All authenticated users can view active questions"
  ON question_bank FOR SELECT
  TO authenticated
  USING (is_active = true);

CREATE POLICY "Staff can manage questions"
  ON question_bank FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM users
      WHERE users.id = auth.uid()
      AND users.role_system = ANY (ARRAY['Admin'::user_role, 'Manager'::user_role, 'Formateur'::user_role])
    )
  );

-- Politiques quiz_sessions
CREATE POLICY "Users can view own sessions"
  ON quiz_sessions FOR SELECT
  TO authenticated
  USING (user_id = auth.uid());

CREATE POLICY "Users can create own sessions"
  ON quiz_sessions FOR INSERT
  TO authenticated
  WITH CHECK (user_id = auth.uid());

CREATE POLICY "Users can update own sessions"
  ON quiz_sessions FOR UPDATE
  TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

CREATE POLICY "Staff can view all sessions"
  ON quiz_sessions FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM users
      WHERE users.id = auth.uid()
      AND users.role_system = ANY (ARRAY['Admin'::user_role, 'Manager'::user_role, 'Formateur'::user_role])
    )
  );

-- Politiques quiz_session_items
CREATE POLICY "Users can view own session items"
  ON quiz_session_items FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM quiz_sessions
      WHERE quiz_sessions.id = quiz_session_items.session_id
      AND quiz_sessions.user_id = auth.uid()
    )
  );

CREATE POLICY "Users can update own session items"
  ON quiz_session_items FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM quiz_sessions
      WHERE quiz_sessions.id = quiz_session_items.session_id
      AND quiz_sessions.user_id = auth.uid()
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM quiz_sessions
      WHERE quiz_sessions.id = quiz_session_items.session_id
      AND quiz_sessions.user_id = auth.uid()
    )
  );

CREATE POLICY "Staff can view all session items"
  ON quiz_session_items FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM users
      WHERE users.id = auth.uid()
      AND users.role_system = ANY (ARRAY['Admin'::user_role, 'Manager'::user_role, 'Formateur'::user_role])
    )
  );

-- Politiques level_approvals
CREATE POLICY "Users can view own approvals"
  ON level_approvals FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM quiz_sessions
      WHERE quiz_sessions.id = level_approvals.session_id
      AND quiz_sessions.user_id = auth.uid()
    )
  );

CREATE POLICY "Staff can manage approvals"
  ON level_approvals FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM users
      WHERE users.id = auth.uid()
      AND users.role_system = ANY (ARRAY['Admin'::user_role, 'Manager'::user_role, 'Formateur'::user_role])
    )
  );

-- Politiques quiz_settings
CREATE POLICY "All authenticated users can view quiz settings"
  ON quiz_settings FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Only admins can update quiz settings"
  ON quiz_settings FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM users
      WHERE users.id = auth.uid()
      AND users.role_system = 'Admin'::user_role
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM users
      WHERE users.id = auth.uid()
      AND users.role_system = 'Admin'::user_role
    )
  );