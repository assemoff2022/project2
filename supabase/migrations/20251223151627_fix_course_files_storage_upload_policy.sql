/*
  # Fix Course Files Storage Upload Policy
  
  Ensure authenticated users can properly upload files to the course-files bucket
  by adding proper WITH CHECK constraints.
*/

-- Drop existing potentially broken policy
DROP POLICY IF EXISTS "Authenticated users can upload course files" ON storage.objects;

-- Create proper upload policy for course-files bucket with bucket constraint
CREATE POLICY "Authenticated users can upload to course-files"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (bucket_id = 'course-files');
