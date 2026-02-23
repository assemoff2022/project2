/*
  # Create Comprehensive Telegram Channel Simulator System for Community Manager Training

  ## Overview
  This migration creates a complete system for training community managers using an authentic
  Telegram Channel simulator interface.

  ## New Tables Created
  
  ### 1. `cm_missions`
  Groups of related tasks organized by theme/skill
  - `id` (uuid, primary key)
  - `title` (text) - Mission name
  - `description` (text) - Mission objectives
  - `mission_number` (integer) - Display order
  - `channel_name` (text) - Simulated channel name
  - `channel_description` (text) - Channel description
  - `channel_avatar_url` (text, nullable) - Channel avatar
  - `subscriber_count` (integer) - Simulated subscriber count
  - `is_active` (boolean) - Active status
  - `created_by` (uuid) - Creator
  - `created_at` (timestamptz)
  - `updated_at` (timestamptz)

  ### 2. `cm_tasks` 
  Individual tasks within missions
  - `id` (uuid, primary key)
  - `mission_id` (uuid) - Parent mission
  - `title` (text) - Task name
  - `description` (text) - Task instructions
  - `task_number` (integer) - Order within mission
  - `post_type` (text) - Type of post to create
  - `required_elements` (jsonb) - Required components
  - `example_content` (text, nullable) - Example
  - `hints` (text, nullable) - Helpful tips
  - `points` (integer) - Points for completion
  - `is_active` (boolean)
  - `created_at` (timestamptz)

  ### 3. `cm_task_attempts`
  Trainee attempts at tasks
  - `id` (uuid, primary key)
  - `task_id` (uuid) - Task reference
  - `trainee_id` (uuid) - User reference
  - `status` (text) - draft/submitted/approved/rejected
  - `started_at` (timestamptz)
  - `submitted_at` (timestamptz, nullable)
  - `created_at` (timestamptz)

  ### 4. `cm_posts`
  Posts created by trainees in simulator
  - `id` (uuid, primary key)
  - `attempt_id` (uuid) - Attempt reference
  - `post_type` (text) - text/image/video/file/poll
  - `content` (jsonb) - Post data
  - `view_count` (integer) - Simulated views
  - `created_at` (timestamptz)

  ### 5. `cm_validations`
  Formateur feedback and validation
  - `id` (uuid, primary key)
  - `attempt_id` (uuid) - Attempt reference
  - `validator_id` (uuid) - Formateur
  - `status` (text) - approved/rejected
  - `score` (integer) - 0-100
  - `feedback` (text, nullable)
  - `criteria_scores` (jsonb) - Detailed scoring
  - `validated_at` (timestamptz)

  ## Security
  - Row Level Security enabled on all tables
  - Trainees can only view/edit own attempts
  - Formateurs and Admins can view/manage all data

  ## Notes
  - Post types: text, image, video, file, poll, link_preview
  - Status flow: draft → submitted → (approved|rejected)
  - Comprehensive content structure for rich posts
*/

-- Create cm_missions table
CREATE TABLE IF NOT EXISTS cm_missions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  description text NOT NULL,
  mission_number integer NOT NULL,
  channel_name text NOT NULL DEFAULT 'Canal de Formation',
  channel_description text DEFAULT 'Formation Community Manager Professionnelle',
  channel_avatar_url text,
  subscriber_count integer DEFAULT 1250,
  is_active boolean DEFAULT true,
  created_by uuid REFERENCES users(id),
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Create cm_tasks table  
CREATE TABLE IF NOT EXISTS cm_tasks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  mission_id uuid NOT NULL REFERENCES cm_missions(id) ON DELETE CASCADE,
  title text NOT NULL,
  description text NOT NULL,
  task_number integer NOT NULL,
  post_type text NOT NULL DEFAULT 'text' CHECK (post_type IN ('text', 'image', 'video', 'file', 'poll', 'link_preview', 'mixed')),
  required_elements jsonb DEFAULT '{"text": true, "emojis": false, "images": false, "formatting": false, "link": false}'::jsonb,
  example_content text,
  hints text,
  points integer DEFAULT 10,
  is_active boolean DEFAULT true,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Create cm_task_attempts table
CREATE TABLE IF NOT EXISTS cm_task_attempts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  task_id uuid NOT NULL REFERENCES cm_tasks(id) ON DELETE CASCADE,
  trainee_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'submitted', 'pending_validation', 'approved', 'rejected')),
  started_at timestamptz DEFAULT now(),
  submitted_at timestamptz,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Create cm_posts table
CREATE TABLE IF NOT EXISTS cm_posts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  attempt_id uuid NOT NULL REFERENCES cm_task_attempts(id) ON DELETE CASCADE,
  post_type text NOT NULL CHECK (post_type IN ('text', 'image', 'video', 'file', 'poll', 'link_preview', 'mixed')),
  content jsonb NOT NULL DEFAULT '{}'::jsonb,
  view_count integer DEFAULT 0,
  created_at timestamptz DEFAULT now()
);

-- Create cm_validations table
CREATE TABLE IF NOT EXISTS cm_validations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  attempt_id uuid NOT NULL REFERENCES cm_task_attempts(id) ON DELETE CASCADE,
  validator_id uuid NOT NULL REFERENCES users(id),
  status text NOT NULL CHECK (status IN ('approved', 'rejected')),
  score integer CHECK (score >= 0 AND score <= 100),
  feedback text,
  criteria_scores jsonb DEFAULT '{}'::jsonb,
  validated_at timestamptz DEFAULT now()
);

-- Enable RLS
ALTER TABLE cm_missions ENABLE ROW LEVEL SECURITY;
ALTER TABLE cm_tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE cm_task_attempts ENABLE ROW LEVEL SECURITY;
ALTER TABLE cm_posts ENABLE ROW LEVEL SECURITY;
ALTER TABLE cm_validations ENABLE ROW LEVEL SECURITY;

-- RLS Policies for cm_missions
CREATE POLICY "Everyone can view active missions"
  ON cm_missions FOR SELECT
  TO authenticated
  USING (is_active = true);

CREATE POLICY "Formateurs and Admins can manage missions"
  ON cm_missions FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM users
      WHERE users.id = auth.uid()
      AND users.role_system IN ('Formateur', 'Admin')
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM users
      WHERE users.id = auth.uid()
      AND users.role_system IN ('Formateur', 'Admin')
    )
  );

-- RLS Policies for cm_tasks
CREATE POLICY "Everyone can view tasks of active missions"
  ON cm_tasks FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM cm_missions
      WHERE cm_missions.id = cm_tasks.mission_id
      AND cm_missions.is_active = true
    )
  );

CREATE POLICY "Formateurs and Admins can manage tasks"
  ON cm_tasks FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM users
      WHERE users.id = auth.uid()
      AND users.role_system IN ('Formateur', 'Admin')
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM users
      WHERE users.id = auth.uid()
      AND users.role_system IN ('Formateur', 'Admin')
    )
  );

-- RLS Policies for cm_task_attempts
CREATE POLICY "Trainees can view own attempts"
  ON cm_task_attempts FOR SELECT
  TO authenticated
  USING (trainee_id = auth.uid());

CREATE POLICY "Trainees can create own attempts"
  ON cm_task_attempts FOR INSERT
  TO authenticated
  WITH CHECK (trainee_id = auth.uid());

CREATE POLICY "Trainees can update own attempts"
  ON cm_task_attempts FOR UPDATE
  TO authenticated
  USING (trainee_id = auth.uid())
  WITH CHECK (trainee_id = auth.uid());

CREATE POLICY "Formateurs and Admins can view all attempts"
  ON cm_task_attempts FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM users
      WHERE users.id = auth.uid()
      AND users.role_system IN ('Formateur', 'Admin')
    )
  );

CREATE POLICY "Formateurs and Admins can update attempts for validation"
  ON cm_task_attempts FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM users
      WHERE users.id = auth.uid()
      AND users.role_system IN ('Formateur', 'Admin')
    )
  );

-- RLS Policies for cm_posts
CREATE POLICY "Users can view posts of own attempts"
  ON cm_posts FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM cm_task_attempts
      WHERE cm_task_attempts.id = cm_posts.attempt_id
      AND cm_task_attempts.trainee_id = auth.uid()
    )
  );

CREATE POLICY "Users can manage posts of own attempts"
  ON cm_posts FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM cm_task_attempts
      WHERE cm_task_attempts.id = cm_posts.attempt_id
      AND cm_task_attempts.trainee_id = auth.uid()
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM cm_task_attempts
      WHERE cm_task_attempts.id = cm_posts.attempt_id
      AND cm_task_attempts.trainee_id = auth.uid()
    )
  );

CREATE POLICY "Formateurs and Admins can view all posts"
  ON cm_posts FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM users
      WHERE users.id = auth.uid()
      AND users.role_system IN ('Formateur', 'Admin')
    )
  );

-- RLS Policies for cm_validations
CREATE POLICY "Users can view validations of own attempts"
  ON cm_validations FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM cm_task_attempts
      WHERE cm_task_attempts.id = cm_validations.attempt_id
      AND cm_task_attempts.trainee_id = auth.uid()
    )
  );

CREATE POLICY "Formateurs and Admins can manage validations"
  ON cm_validations FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM users
      WHERE users.id = auth.uid()
      AND users.role_system IN ('Formateur', 'Admin')
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM users
      WHERE users.id = auth.uid()
      AND users.role_system IN ('Formateur', 'Admin')
    )
  );

-- Create indexes for performance
CREATE INDEX IF NOT EXISTS idx_cm_tasks_mission_id ON cm_tasks(mission_id);
CREATE INDEX IF NOT EXISTS idx_cm_task_attempts_task_id ON cm_task_attempts(task_id);
CREATE INDEX IF NOT EXISTS idx_cm_task_attempts_trainee_id ON cm_task_attempts(trainee_id);
CREATE INDEX IF NOT EXISTS idx_cm_posts_attempt_id ON cm_posts(attempt_id);
CREATE INDEX IF NOT EXISTS idx_cm_validations_attempt_id ON cm_validations(attempt_id);

-- Insert sample mission
INSERT INTO cm_missions (title, description, mission_number, channel_name, channel_description, subscriber_count, is_active)
VALUES (
  'Mission 1: Bases de la Communication',
  'Apprendre à créer des posts engageants avec du texte et des emojis',
  1,
  'Formation CM Pro',
  '🎓 Canal de formation pour futurs Community Managers',
  1542,
  true
) ON CONFLICT DO NOTHING;

-- Get the mission ID for sample tasks
DO $$
DECLARE
  mission_id_var uuid;
BEGIN
  SELECT id INTO mission_id_var FROM cm_missions WHERE mission_number = 1 LIMIT 1;
  
  IF mission_id_var IS NOT NULL THEN
    -- Insert sample tasks
    INSERT INTO cm_tasks (mission_id, title, description, task_number, post_type, required_elements, hints, points)
    VALUES
    (
      mission_id_var,
      'Post d''annonce simple',
      'Créez un post annonçant une nouvelle formation. Le post doit être clair, professionnel et inclure des emojis pour attirer l''attention.',
      1,
      'text',
      '{"text": true, "emojis": true, "formatting": false}'::jsonb,
      'Utilisez 2-3 emojis pertinents. Gardez le message court et impactant (3-4 lignes maximum).',
      10
    ),
    (
      mission_id_var,
      'Post avec formatage avancé',
      'Créez un post structuré avec du texte formaté (gras, italique) pour présenter les avantages d''un produit ou service.',
      2,
      'text',
      '{"text": true, "emojis": true, "formatting": true}'::jsonb,
      'Utilisez **gras** pour les points importants et _italique_ pour les nuances. Structurez avec des bullet points.',
      15
    )
    ON CONFLICT DO NOTHING;
  END IF;
END $$;