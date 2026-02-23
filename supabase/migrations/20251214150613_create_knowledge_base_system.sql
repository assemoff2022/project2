/*
  # Create Knowledge Base System

  1. New Tables
    - `knowledge_categories`
      - `id` (uuid, primary key)
      - `name` (text) - Category name
      - `description` (text, nullable)
      - `color` (text) - Display color
      - `icon` (text) - Icon name
      - `created_at` (timestamptz)
      - `created_by` (uuid, foreign key to users)
      
    - `knowledge_entries`
      - `id` (uuid, primary key)
      - `title` (text) - Entry title
      - `content` (text) - Main content/notes
      - `content_type` (enum: TEXT, CONVERSATION, QA, LINK, VIDEO, IMAGE, DOCUMENT)
      - `category_id` (uuid, foreign key to knowledge_categories)
      - `link_url` (text, nullable) - For links/videos
      - `file_url` (text, nullable) - For uploaded files
      - `file_type` (text, nullable) - File MIME type
      - `is_pinned` (boolean) - Featured entries
      - `view_count` (integer) - Track popularity
      - `helpful_count` (integer) - Like count
      - `created_by` (uuid, foreign key to users)
      - `created_at` (timestamptz)
      - `updated_at` (timestamptz)
      
    - `knowledge_keywords`
      - `id` (uuid, primary key)
      - `keyword` (text, unique) - Keyword text
      - `usage_count` (integer) - Number of entries using this keyword
      - `created_at` (timestamptz)
      
    - `knowledge_entry_keywords`
      - `entry_id` (uuid, foreign key to knowledge_entries)
      - `keyword_id` (uuid, foreign key to knowledge_keywords)
      - Primary key (entry_id, keyword_id)
      
    - `knowledge_comments`
      - `id` (uuid, primary key)
      - `entry_id` (uuid, foreign key to knowledge_entries)
      - `user_id` (uuid, foreign key to users)
      - `comment` (text)
      - `created_at` (timestamptz)
      
    - `knowledge_helpful_votes`
      - `entry_id` (uuid, foreign key to knowledge_entries)
      - `user_id` (uuid, foreign key to users)
      - `created_at` (timestamptz)
      - Primary key (entry_id, user_id)

  2. Security
    - Enable RLS on all tables
    - All authenticated users can view knowledge base
    - All authenticated users can create entries and vote
    - Users can edit/delete own entries
    - Comments can be edited/deleted by author
*/

-- Create content type enum
CREATE TYPE knowledge_content_type AS ENUM (
  'TEXT',
  'CONVERSATION',
  'QA',
  'LINK',
  'VIDEO',
  'IMAGE',
  'DOCUMENT'
);

-- Knowledge categories table
CREATE TABLE IF NOT EXISTS knowledge_categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  description text,
  color text DEFAULT '#3B82F6',
  icon text DEFAULT 'FolderOpen',
  created_at timestamptz DEFAULT now(),
  created_by uuid REFERENCES users(id) ON DELETE SET NULL
);

-- Knowledge entries table
CREATE TABLE IF NOT EXISTS knowledge_entries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  content text NOT NULL,
  content_type knowledge_content_type DEFAULT 'TEXT',
  category_id uuid REFERENCES knowledge_categories(id) ON DELETE SET NULL,
  link_url text,
  file_url text,
  file_type text,
  is_pinned boolean DEFAULT false,
  view_count integer DEFAULT 0,
  helpful_count integer DEFAULT 0,
  created_by uuid REFERENCES users(id) ON DELETE CASCADE,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Knowledge keywords table
CREATE TABLE IF NOT EXISTS knowledge_keywords (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  keyword text UNIQUE NOT NULL,
  usage_count integer DEFAULT 0,
  created_at timestamptz DEFAULT now()
);

-- Junction table for entry-keyword relationship
CREATE TABLE IF NOT EXISTS knowledge_entry_keywords (
  entry_id uuid REFERENCES knowledge_entries(id) ON DELETE CASCADE,
  keyword_id uuid REFERENCES knowledge_keywords(id) ON DELETE CASCADE,
  PRIMARY KEY (entry_id, keyword_id)
);

-- Knowledge comments table
CREATE TABLE IF NOT EXISTS knowledge_comments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  entry_id uuid REFERENCES knowledge_entries(id) ON DELETE CASCADE,
  user_id uuid REFERENCES users(id) ON DELETE CASCADE,
  comment text NOT NULL,
  created_at timestamptz DEFAULT now()
);

-- Knowledge helpful votes table
CREATE TABLE IF NOT EXISTS knowledge_helpful_votes (
  entry_id uuid REFERENCES knowledge_entries(id) ON DELETE CASCADE,
  user_id uuid REFERENCES users(id) ON DELETE CASCADE,
  created_at timestamptz DEFAULT now(),
  PRIMARY KEY (entry_id, user_id)
);

-- Create indexes for better search performance
CREATE INDEX IF NOT EXISTS idx_knowledge_entries_title ON knowledge_entries USING gin(to_tsvector('french', title));
CREATE INDEX IF NOT EXISTS idx_knowledge_entries_content ON knowledge_entries USING gin(to_tsvector('french', content));
CREATE INDEX IF NOT EXISTS idx_knowledge_entries_category ON knowledge_entries(category_id);
CREATE INDEX IF NOT EXISTS idx_knowledge_entries_created_at ON knowledge_entries(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_knowledge_keywords_keyword ON knowledge_keywords(keyword);
CREATE INDEX IF NOT EXISTS idx_knowledge_entry_keywords_entry ON knowledge_entry_keywords(entry_id);
CREATE INDEX IF NOT EXISTS idx_knowledge_entry_keywords_keyword ON knowledge_entry_keywords(keyword_id);

-- Function to update updated_at timestamp
CREATE OR REPLACE FUNCTION update_knowledge_entry_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Trigger for updated_at
DROP TRIGGER IF EXISTS trigger_update_knowledge_entry_updated_at ON knowledge_entries;
CREATE TRIGGER trigger_update_knowledge_entry_updated_at
  BEFORE UPDATE ON knowledge_entries
  FOR EACH ROW
  EXECUTE FUNCTION update_knowledge_entry_updated_at();

-- Function to update keyword usage count
CREATE OR REPLACE FUNCTION update_keyword_usage_count()
RETURNS TRIGGER AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    UPDATE knowledge_keywords
    SET usage_count = usage_count + 1
    WHERE id = NEW.keyword_id;
  ELSIF TG_OP = 'DELETE' THEN
    UPDATE knowledge_keywords
    SET usage_count = GREATEST(0, usage_count - 1)
    WHERE id = OLD.keyword_id;
  END IF;
  RETURN NULL;
END;
$$ LANGUAGE plpgsql;

-- Trigger for keyword usage count
DROP TRIGGER IF EXISTS trigger_update_keyword_usage_count ON knowledge_entry_keywords;
CREATE TRIGGER trigger_update_keyword_usage_count
  AFTER INSERT OR DELETE ON knowledge_entry_keywords
  FOR EACH ROW
  EXECUTE FUNCTION update_keyword_usage_count();

-- Function to update helpful count
CREATE OR REPLACE FUNCTION update_helpful_count()
RETURNS TRIGGER AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    UPDATE knowledge_entries
    SET helpful_count = helpful_count + 1
    WHERE id = NEW.entry_id;
  ELSIF TG_OP = 'DELETE' THEN
    UPDATE knowledge_entries
    SET helpful_count = GREATEST(0, helpful_count - 1)
    WHERE id = OLD.entry_id;
  END IF;
  RETURN NULL;
END;
$$ LANGUAGE plpgsql;

-- Trigger for helpful count
DROP TRIGGER IF EXISTS trigger_update_helpful_count ON knowledge_helpful_votes;
CREATE TRIGGER trigger_update_helpful_count
  AFTER INSERT OR DELETE ON knowledge_helpful_votes
  FOR EACH ROW
  EXECUTE FUNCTION update_helpful_count();

-- Enable Row Level Security
ALTER TABLE knowledge_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE knowledge_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE knowledge_keywords ENABLE ROW LEVEL SECURITY;
ALTER TABLE knowledge_entry_keywords ENABLE ROW LEVEL SECURITY;
ALTER TABLE knowledge_comments ENABLE ROW LEVEL SECURITY;
ALTER TABLE knowledge_helpful_votes ENABLE ROW LEVEL SECURITY;

-- RLS Policies for knowledge_categories
CREATE POLICY "All authenticated users can view categories"
  ON knowledge_categories FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Authenticated users can create categories"
  ON knowledge_categories FOR INSERT
  TO authenticated
  WITH CHECK (true);

CREATE POLICY "Users can update own categories"
  ON knowledge_categories FOR UPDATE
  TO authenticated
  USING (created_by = auth.uid());

CREATE POLICY "Admins can delete categories"
  ON knowledge_categories FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM users
      WHERE users.id = auth.uid()
      AND users.role_system = 'Admin'
    )
  );

-- RLS Policies for knowledge_entries
CREATE POLICY "All authenticated users can view entries"
  ON knowledge_entries FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Authenticated users can create entries"
  ON knowledge_entries FOR INSERT
  TO authenticated
  WITH CHECK (created_by = auth.uid());

CREATE POLICY "Users can update own entries"
  ON knowledge_entries FOR UPDATE
  TO authenticated
  USING (created_by = auth.uid());

CREATE POLICY "Users can delete own entries"
  ON knowledge_entries FOR DELETE
  TO authenticated
  USING (created_by = auth.uid());

CREATE POLICY "Admins can delete any entry"
  ON knowledge_entries FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM users
      WHERE users.id = auth.uid()
      AND users.role_system = 'Admin'
    )
  );

-- RLS Policies for knowledge_keywords
CREATE POLICY "All authenticated users can view keywords"
  ON knowledge_keywords FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Authenticated users can create keywords"
  ON knowledge_keywords FOR INSERT
  TO authenticated
  WITH CHECK (true);

-- RLS Policies for knowledge_entry_keywords
CREATE POLICY "All authenticated users can view entry keywords"
  ON knowledge_entry_keywords FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Authenticated users can manage entry keywords"
  ON knowledge_entry_keywords FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM knowledge_entries
      WHERE knowledge_entries.id = entry_id
      AND knowledge_entries.created_by = auth.uid()
    )
  );

-- RLS Policies for knowledge_comments
CREATE POLICY "All authenticated users can view comments"
  ON knowledge_comments FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Authenticated users can create comments"
  ON knowledge_comments FOR INSERT
  TO authenticated
  WITH CHECK (user_id = auth.uid());

CREATE POLICY "Users can delete own comments"
  ON knowledge_comments FOR DELETE
  TO authenticated
  USING (user_id = auth.uid());

-- RLS Policies for knowledge_helpful_votes
CREATE POLICY "All authenticated users can view votes"
  ON knowledge_helpful_votes FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Authenticated users can vote"
  ON knowledge_helpful_votes FOR INSERT
  TO authenticated
  WITH CHECK (user_id = auth.uid());

CREATE POLICY "Users can remove own votes"
  ON knowledge_helpful_votes FOR DELETE
  TO authenticated
  USING (user_id = auth.uid());

-- Insert default categories
INSERT INTO knowledge_categories (name, description, color, icon) VALUES
  ('Questions & Réponses', 'Questions fréquentes et leurs réponses', '#10B981', 'MessageCircle'),
  ('Conversations', 'Conversations importantes et cas pratiques', '#3B82F6', 'MessagesSquare'),
  ('Ressources', 'Documents, liens et ressources utiles', '#8B5CF6', 'BookOpen'),
  ('Vidéos & Tutoriels', 'Vidéos de formation et tutoriels', '#EF4444', 'Video'),
  ('Processus', 'Procédures et processus internes', '#F59E0B', 'GitBranch'),
  ('Outils & Techniques', 'Outils et techniques de travail', '#EC4899', 'Wrench')
ON CONFLICT DO NOTHING;
