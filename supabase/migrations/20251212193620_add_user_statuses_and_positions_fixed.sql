/*
  # Statuts Utilisateur et Postes

  ## 1. Changements
  
  ### Ajout des statuts utilisateur
  - `user_status` (enum: CANDIDATE, TRAINEE, CONFIRMED)
  - Ajout colonne `user_status` à la table users
  
  ### Ajout des postes prédéfinis
  - CLOSER, SETTER, COMMUNITY_MANAGER, ASSISTANT_TECH
  - Possibilité de postes personnalisés
  - Ajout colonne `assigned_position_id` à la table users
  
  ### Table user_positions
  Historique des assignations de postes
  
  ### Table invitation_tokens
  Tokens d'invitation pour créer des comptes

  ## 2. Sécurité
  - RLS sur toutes les nouvelles tables
  - Policies appropriées
*/

-- Type énuméré pour statut utilisateur
DO $$ 
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'user_status') THEN
    CREATE TYPE user_status AS ENUM ('CANDIDATE', 'TRAINEE', 'CONFIRMED');
  END IF;
END $$;

-- Ajouter les colonnes à la table users si elles n'existent pas
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'users' AND column_name = 'user_status'
  ) THEN
    ALTER TABLE users ADD COLUMN user_status user_status DEFAULT 'TRAINEE';
  END IF;
  
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'users' AND column_name = 'assigned_position_id'
  ) THEN
    ALTER TABLE users ADD COLUMN assigned_position_id uuid REFERENCES positions(id) ON DELETE SET NULL;
  END IF;
END $$;

-- Table: user_positions (historique des assignations)
CREATE TABLE IF NOT EXISTS user_positions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  position_id uuid NOT NULL REFERENCES positions(id) ON DELETE CASCADE,
  assigned_by uuid REFERENCES users(id) ON DELETE SET NULL,
  assigned_at timestamptz DEFAULT now(),
  removed_at timestamptz,
  notes text
);

CREATE INDEX IF NOT EXISTS idx_user_positions_user ON user_positions(user_id);
CREATE INDEX IF NOT EXISTS idx_user_positions_position ON user_positions(position_id);

-- Table: invitation_tokens
CREATE TABLE IF NOT EXISTS invitation_tokens (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  token text UNIQUE NOT NULL,
  email text NOT NULL,
  role_system user_role NOT NULL DEFAULT 'Employé',
  user_status user_status NOT NULL DEFAULT 'TRAINEE',
  assigned_position_id uuid REFERENCES positions(id) ON DELETE SET NULL,
  created_by uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at timestamptz NOT NULL,
  used_at timestamptz,
  used_by uuid REFERENCES users(id) ON DELETE SET NULL,
  created_at timestamptz DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_invitation_tokens_token ON invitation_tokens(token);
CREATE INDEX IF NOT EXISTS idx_invitation_tokens_email ON invitation_tokens(email);

-- Insérer les postes prédéfinis s'ils n'existent pas
INSERT INTO positions (name, description, is_active)
VALUES 
  ('CLOSER', 'Closer - Vente et clôture', true),
  ('SETTER', 'Setter - Prise de rendez-vous', true),
  ('COMMUNITY_MANAGER', 'Community Manager', true),
  ('ASSISTANT_TECH', 'Assistant Technique', true)
ON CONFLICT DO NOTHING;

-- RLS
ALTER TABLE user_positions ENABLE ROW LEVEL SECURITY;
ALTER TABLE invitation_tokens ENABLE ROW LEVEL SECURITY;

-- Politiques user_positions
CREATE POLICY "Users can view own position history"
  ON user_positions FOR SELECT
  TO authenticated
  USING (user_id = auth.uid());

CREATE POLICY "Staff can view all position history"
  ON user_positions FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM users
      WHERE users.id = auth.uid()
      AND users.role_system = ANY (ARRAY['Admin'::user_role, 'Manager'::user_role])
    )
  );

CREATE POLICY "Staff can manage position assignments"
  ON user_positions FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM users
      WHERE users.id = auth.uid()
      AND users.role_system = ANY (ARRAY['Admin'::user_role, 'Manager'::user_role])
    )
  );

-- Politiques invitation_tokens
CREATE POLICY "Staff can view invitation tokens"
  ON invitation_tokens FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM users
      WHERE users.id = auth.uid()
      AND users.role_system = ANY (ARRAY['Admin'::user_role, 'Manager'::user_role])
    )
  );

CREATE POLICY "Staff can create invitation tokens"
  ON invitation_tokens FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM users
      WHERE users.id = auth.uid()
      AND users.role_system = ANY (ARRAY['Admin'::user_role, 'Manager'::user_role])
    )
  );

CREATE POLICY "Anyone can view unused tokens by token value"
  ON invitation_tokens FOR SELECT
  TO anon
  USING (used_at IS NULL AND expires_at > now());