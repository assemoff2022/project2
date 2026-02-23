/*
  # Amélioration Base de Connaissances avec Modération

  ## 1. Changements
  
  ### Ajout colonnes modération à wiki_articles
  - `status` (enum: DRAFT, PENDING_REVIEW, APPROVED, REJECTED)
  - `reviewed_by` (uuid, référence users)
  - `reviewed_at` (timestamp)
  - `review_notes` (text)
  - `requires_confirmed_status` (boolean - accessible uniquement CONFIRMED+)
  
  ### Table wiki_categories
  Catégories pour organiser les articles
  
  ### Table wiki_article_views
  Tracking des consultations
  
  ### Table wiki_article_votes
  Système de votes (utile/pas utile)

  ## 2. Sécurité
  - RLS mis à jour
  - Accès CONFIRMED uniquement pour articles nécessitant ce statut
  - Staff peut modérer
*/

-- Type énuméré pour statut article
CREATE TYPE article_status AS ENUM ('DRAFT', 'PENDING_REVIEW', 'APPROVED', 'REJECTED');

-- Ajouter colonnes modération à wiki_articles
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'wiki_articles' AND column_name = 'status'
  ) THEN
    ALTER TABLE wiki_articles ADD COLUMN status article_status DEFAULT 'DRAFT';
  END IF;
  
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'wiki_articles' AND column_name = 'reviewed_by'
  ) THEN
    ALTER TABLE wiki_articles ADD COLUMN reviewed_by uuid REFERENCES users(id) ON DELETE SET NULL;
  END IF;
  
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'wiki_articles' AND column_name = 'reviewed_at'
  ) THEN
    ALTER TABLE wiki_articles ADD COLUMN reviewed_at timestamptz;
  END IF;
  
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'wiki_articles' AND column_name = 'review_notes'
  ) THEN
    ALTER TABLE wiki_articles ADD COLUMN review_notes text;
  END IF;
  
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'wiki_articles' AND column_name = 'requires_confirmed_status'
  ) THEN
    ALTER TABLE wiki_articles ADD COLUMN requires_confirmed_status boolean DEFAULT false;
  END IF;
END $$;

-- Table: wiki_categories
CREATE TABLE IF NOT EXISTS wiki_categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL UNIQUE,
  slug text NOT NULL UNIQUE,
  description text,
  icon text,
  parent_id uuid REFERENCES wiki_categories(id) ON DELETE CASCADE,
  order_index integer DEFAULT 0,
  created_at timestamptz DEFAULT now()
);

CREATE INDEX idx_wiki_categories_parent ON wiki_categories(parent_id);

-- Ajouter colonne category_id à wiki_articles
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'wiki_articles' AND column_name = 'category_id'
  ) THEN
    ALTER TABLE wiki_articles ADD COLUMN category_id uuid REFERENCES wiki_categories(id) ON DELETE SET NULL;
  END IF;
END $$;

-- Table: wiki_article_views
CREATE TABLE IF NOT EXISTS wiki_article_views (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  article_id uuid NOT NULL REFERENCES wiki_articles(id) ON DELETE CASCADE,
  user_id uuid REFERENCES users(id) ON DELETE SET NULL,
  viewed_at timestamptz DEFAULT now()
);

CREATE INDEX idx_wiki_article_views_article ON wiki_article_views(article_id);
CREATE INDEX idx_wiki_article_views_user ON wiki_article_views(user_id);

-- Table: wiki_article_votes
CREATE TABLE IF NOT EXISTS wiki_article_votes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  article_id uuid NOT NULL REFERENCES wiki_articles(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  is_helpful boolean NOT NULL,
  created_at timestamptz DEFAULT now(),
  UNIQUE(article_id, user_id)
);

CREATE INDEX idx_wiki_article_votes_article ON wiki_article_votes(article_id);

-- RLS
ALTER TABLE wiki_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE wiki_article_views ENABLE ROW LEVEL SECURITY;
ALTER TABLE wiki_article_votes ENABLE ROW LEVEL SECURITY;

-- Politiques wiki_categories
CREATE POLICY "All authenticated users can view wiki categories"
  ON wiki_categories FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Staff can manage wiki categories"
  ON wiki_categories FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM users
      WHERE users.id = auth.uid()
      AND users.role_system = ANY (ARRAY['Admin'::user_role, 'Manager'::user_role, 'Formateur'::user_role])
    )
  );

-- Politiques wiki_article_views
CREATE POLICY "Users can view own article views"
  ON wiki_article_views FOR SELECT
  TO authenticated
  USING (user_id = auth.uid());

CREATE POLICY "Users can insert own article views"
  ON wiki_article_views FOR INSERT
  TO authenticated
  WITH CHECK (user_id = auth.uid());

CREATE POLICY "Staff can view all article views"
  ON wiki_article_views FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM users
      WHERE users.id = auth.uid()
      AND users.role_system = ANY (ARRAY['Admin'::user_role, 'Manager'::user_role, 'Formateur'::user_role])
    )
  );

-- Politiques wiki_article_votes
CREATE POLICY "Users can view all votes"
  ON wiki_article_votes FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Users can insert own votes"
  ON wiki_article_votes FOR INSERT
  TO authenticated
  WITH CHECK (user_id = auth.uid());

CREATE POLICY "Users can update own votes"
  ON wiki_article_votes FOR UPDATE
  TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

-- Mettre à jour la politique wiki_articles pour tenir compte du statut et CONFIRMED
DROP POLICY IF EXISTS "All authenticated users can view published wiki articles" ON wiki_articles;

CREATE POLICY "Users can view approved articles"
  ON wiki_articles FOR SELECT
  TO authenticated
  USING (
    (status = 'APPROVED'::article_status AND is_published = true AND (
      NOT requires_confirmed_status OR
      EXISTS (
        SELECT 1 FROM users
        WHERE users.id = auth.uid()
        AND (
          users.user_status = 'CONFIRMED'::user_status OR
          users.role_system = ANY (ARRAY['Admin'::user_role, 'Manager'::user_role, 'Formateur'::user_role])
        )
      )
    ))
    OR created_by = auth.uid()
  );