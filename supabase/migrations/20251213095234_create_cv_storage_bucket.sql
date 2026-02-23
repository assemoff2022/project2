/*
  # Create Storage Bucket for CV Files
  
  1. Storage
    - Create `cv-files` bucket for storing CV documents (PDF, images)
    - Set public read access for staff to view CVs
  
  2. Security
    - Staff can upload and manage CV files
    - Public read access to view files
*/

INSERT INTO storage.buckets (id, name, public)
VALUES ('cv-files', 'cv-files', true)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "Staff can upload CV files" ON storage.objects;
DROP POLICY IF EXISTS "Staff can update CV files" ON storage.objects;
DROP POLICY IF EXISTS "Staff can delete CV files" ON storage.objects;
DROP POLICY IF EXISTS "Public can view CV files" ON storage.objects;

CREATE POLICY "Staff can upload CV files"
  ON storage.objects
  FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'cv-files' AND
    EXISTS (
      SELECT 1 FROM users
      WHERE users.id = auth.uid()
      AND users.role_system IN ('Admin', 'Manager', 'Formateur')
    )
  );

CREATE POLICY "Staff can update CV files"
  ON storage.objects
  FOR UPDATE
  TO authenticated
  USING (
    bucket_id = 'cv-files' AND
    EXISTS (
      SELECT 1 FROM users
      WHERE users.id = auth.uid()
      AND users.role_system IN ('Admin', 'Manager', 'Formateur')
    )
  )
  WITH CHECK (
    bucket_id = 'cv-files' AND
    EXISTS (
      SELECT 1 FROM users
      WHERE users.id = auth.uid()
      AND users.role_system IN ('Admin', 'Manager', 'Formateur')
    )
  );

CREATE POLICY "Staff can delete CV files"
  ON storage.objects
  FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'cv-files' AND
    EXISTS (
      SELECT 1 FROM users
      WHERE users.id = auth.uid()
      AND users.role_system IN ('Admin', 'Manager', 'Formateur')
    )
  );

CREATE POLICY "Public can view CV files"
  ON storage.objects
  FOR SELECT
  TO public
  USING (bucket_id = 'cv-files');
