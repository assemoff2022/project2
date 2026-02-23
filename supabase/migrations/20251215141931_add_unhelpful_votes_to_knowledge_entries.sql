/*
  # Add unhelpful votes to knowledge entries

  1. Changes
    - Add `unhelpful_count` integer column to knowledge_entries table
    - Default value is 0
    - Create unhelpful votes tracking table similar to helpful votes

  2. Security
    - Enable RLS on knowledge_unhelpful_votes table
    - Add policies for authenticated users to vote
*/

-- Add unhelpful_count column to knowledge_entries
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' 
      AND table_name = 'knowledge_entries' 
      AND column_name = 'unhelpful_count'
  ) THEN
    ALTER TABLE knowledge_entries ADD COLUMN unhelpful_count integer DEFAULT 0;
  END IF;
END $$;

-- Create knowledge_unhelpful_votes table
CREATE TABLE IF NOT EXISTS knowledge_unhelpful_votes (
  entry_id uuid REFERENCES knowledge_entries(id) ON DELETE CASCADE,
  user_id uuid REFERENCES users(id) ON DELETE CASCADE,
  created_at timestamptz DEFAULT now(),
  PRIMARY KEY (entry_id, user_id)
);

ALTER TABLE knowledge_unhelpful_votes ENABLE ROW LEVEL SECURITY;

-- Policies for knowledge_unhelpful_votes
CREATE POLICY "Users can view all unhelpful votes"
  ON knowledge_unhelpful_votes FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Users can add their own unhelpful votes"
  ON knowledge_unhelpful_votes FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can remove their own unhelpful votes"
  ON knowledge_unhelpful_votes FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);
