/*
  # Create table for multiple knowledge entry files

  1. New Tables
    - `knowledge_entry_files`
      - `id` (uuid, primary key)
      - `entry_id` (uuid, foreign key to knowledge_entries)
      - `file_url` (text, URL to file in storage)
      - `file_name` (text, original filename)
      - `file_type` (text, MIME type or category like IMAGE, VIDEO, DOCUMENT)
      - `uploaded_by` (uuid, foreign key to users)
      - `created_at` (timestamptz)

  2. Security
    - Enable RLS on `knowledge_entry_files` table
    - Authenticated users can upload files for any entry
    - All users can view files
    - Users can delete their own uploaded files
*/

-- Create knowledge_entry_files table
CREATE TABLE IF NOT EXISTS knowledge_entry_files (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  entry_id uuid REFERENCES knowledge_entries(id) ON DELETE CASCADE NOT NULL,
  file_url text NOT NULL,
  file_name text NOT NULL,
  file_type text NOT NULL,
  uploaded_by uuid REFERENCES users(id) ON DELETE SET NULL,
  created_at timestamptz DEFAULT now()
);

-- Enable RLS
ALTER TABLE knowledge_entry_files ENABLE ROW LEVEL SECURITY;

-- Policies
CREATE POLICY "Authenticated users can upload files"
  ON knowledge_entry_files FOR INSERT
  TO authenticated
  WITH CHECK (true);

CREATE POLICY "All users can view files"
  ON knowledge_entry_files FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Users can delete their own files"
  ON knowledge_entry_files FOR DELETE
  TO authenticated
  USING (uploaded_by = auth.uid());

-- Create index for faster lookups
CREATE INDEX IF NOT EXISTS idx_knowledge_entry_files_entry_id ON knowledge_entry_files(entry_id);
