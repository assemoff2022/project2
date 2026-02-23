/*
  # Fix CV Files Storage Upload Policy
  
  Ensure authenticated users can properly upload files to the cv-files bucket
  by adding proper WITH CHECK constraints.
*/

-- Drop existing potentially broken policy
DROP POLICY IF EXISTS "Authenticated users can upload CV files" ON storage.objects;

-- Create proper upload policy for cv-files bucket
CREATE POLICY "Authenticated users can upload to cv-files"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (bucket_id = 'cv-files');
