/*
  # Create Quiz Attachments Storage Bucket

  1. New Storage Bucket
    - Create `quiz-attachments` bucket for storing quiz files
    - Support images, documents, and videos
  
  2. Security
    - Authenticated users can upload files
    - Anyone can view files (for quiz display)
    - Only file owners or admins can delete files
*/

DO $$
BEGIN
  INSERT INTO storage.buckets (id, name, public)
  VALUES ('quiz-attachments', 'quiz-attachments', true)
  ON CONFLICT (id) DO NOTHING;
END $$;

DROP POLICY IF EXISTS "Authenticated users can upload quiz attachments" ON storage.objects;
CREATE POLICY "Authenticated users can upload quiz attachments"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (bucket_id = 'quiz-attachments');

DROP POLICY IF EXISTS "Anyone can view quiz attachments" ON storage.objects;
CREATE POLICY "Anyone can view quiz attachments"
  ON storage.objects FOR SELECT
  TO public
  USING (bucket_id = 'quiz-attachments');

DROP POLICY IF EXISTS "Users can delete own quiz attachments" ON storage.objects;
CREATE POLICY "Users can delete own quiz attachments"
  ON storage.objects FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'quiz-attachments' AND
    (auth.uid() = owner OR EXISTS (
      SELECT 1 FROM users WHERE id = auth.uid() AND role_system = 'Admin'
    ))
  );

DROP POLICY IF EXISTS "Admins can update quiz attachments" ON storage.objects;
CREATE POLICY "Admins can update quiz attachments"
  ON storage.objects FOR UPDATE
  TO authenticated
  USING (
    bucket_id = 'quiz-attachments' AND
    EXISTS (
      SELECT 1 FROM users WHERE id = auth.uid() AND role_system = 'Admin'
    )
  );