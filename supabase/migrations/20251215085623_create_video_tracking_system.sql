/*
  # Video Progress Tracking System

  1. New Tables
    - `video_progress`
      - `id` (uuid, primary key)
      - `user_id` (uuid, references auth.users)
      - `course_id` (uuid, references courses)
      - `video_url` (text) - identifies the specific video
      - `percentage_watched` (numeric) - percentage of video watched (0-100)
      - `last_position_seconds` (integer) - timestamp of last viewed position
      - `is_completed` (boolean) - marks if video was watched to end
      - `last_watched_at` (timestamptz) - when user last watched
      - `created_at` (timestamptz)
      - `updated_at` (timestamptz)

  2. Security
    - Enable RLS on `video_progress` table
    - Users can read and update their own video progress
    - Admins and formateurs can view all progress

  3. Indexes
    - Index on user_id and course_id for fast lookups
    - Unique constraint on user_id + course_id + video_url
*/

-- Create video progress table
CREATE TABLE IF NOT EXISTS video_progress (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  course_id uuid REFERENCES courses(id) ON DELETE CASCADE NOT NULL,
  video_url text NOT NULL,
  percentage_watched numeric DEFAULT 0 CHECK (percentage_watched >= 0 AND percentage_watched <= 100),
  last_position_seconds integer DEFAULT 0 CHECK (last_position_seconds >= 0),
  is_completed boolean DEFAULT false,
  last_watched_at timestamptz DEFAULT now(),
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Create unique constraint
CREATE UNIQUE INDEX IF NOT EXISTS video_progress_user_course_video_idx 
  ON video_progress(user_id, course_id, video_url);

-- Create index for fast lookups
CREATE INDEX IF NOT EXISTS video_progress_user_id_idx ON video_progress(user_id);
CREATE INDEX IF NOT EXISTS video_progress_course_id_idx ON video_progress(course_id);

-- Enable RLS
ALTER TABLE video_progress ENABLE ROW LEVEL SECURITY;

-- Users can view their own progress
CREATE POLICY "Users can view own video progress"
  ON video_progress
  FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

-- Users can insert their own progress
CREATE POLICY "Users can insert own video progress"
  ON video_progress
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

-- Users can update their own progress
CREATE POLICY "Users can update own video progress"
  ON video_progress
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- Admins and formateurs can view all progress
CREATE POLICY "Admins and formateurs can view all video progress"
  ON video_progress
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM users
      WHERE users.id = auth.uid()
      AND users.role_system IN ('Admin', 'Formateur')
    )
  );

-- Update timestamp trigger
CREATE OR REPLACE FUNCTION update_video_progress_timestamp()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS video_progress_updated_at ON video_progress;
CREATE TRIGGER video_progress_updated_at
  BEFORE UPDATE ON video_progress
  FOR EACH ROW
  EXECUTE FUNCTION update_video_progress_timestamp();
