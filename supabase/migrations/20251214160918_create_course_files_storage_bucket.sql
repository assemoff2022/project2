/*
  # Create Course Files Storage Bucket

  1. Storage
    - Creates `course-files` bucket if it doesn't exist
    - Sets bucket to public for easy access
    
  2. Security
    - Authenticated users can upload files (INSERT)
    - Authenticated users can update their own files (UPDATE)
    - Authenticated users can delete their own files (DELETE)
    - Public read access for all files (SELECT)
*/

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'course-files',
  'course-files',
  true,
  52428800,
  ARRAY['video/mp4', 'video/webm', 'video/ogg', 'application/pdf', 'image/jpeg', 'image/png', 'image/gif', 'image/webp', 'text/plain', 'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'application/vnd.ms-excel', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet']
)
ON CONFLICT (id) DO UPDATE SET
  public = true,
  file_size_limit = 52428800,
  allowed_mime_types = ARRAY['video/mp4', 'video/webm', 'video/ogg', 'application/pdf', 'image/jpeg', 'image/png', 'image/gif', 'image/webp', 'text/plain', 'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'application/vnd.ms-excel', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'];

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies 
    WHERE schemaname = 'storage' 
    AND tablename = 'objects' 
    AND policyname = 'Authenticated users can upload course files'
  ) THEN
    CREATE POLICY "Authenticated users can upload course files"
    ON storage.objects
    FOR INSERT
    TO authenticated
    WITH CHECK (bucket_id = 'course-files');
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies 
    WHERE schemaname = 'storage' 
    AND tablename = 'objects' 
    AND policyname = 'Users can update their own course files'
  ) THEN
    CREATE POLICY "Users can update their own course files"
    ON storage.objects
    FOR UPDATE
    TO authenticated
    USING (bucket_id = 'course-files' AND auth.uid()::text = (storage.foldername(name))[1]);
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies 
    WHERE schemaname = 'storage' 
    AND tablename = 'objects' 
    AND policyname = 'Users can delete their own course files'
  ) THEN
    CREATE POLICY "Users can delete their own course files"
    ON storage.objects
    FOR DELETE
    TO authenticated
    USING (bucket_id = 'course-files' AND auth.uid()::text = (storage.foldername(name))[1]);
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies 
    WHERE schemaname = 'storage' 
    AND tablename = 'objects' 
    AND policyname = 'Public access to course files'
  ) THEN
    CREATE POLICY "Public access to course files"
    ON storage.objects
    FOR SELECT
    TO public
    USING (bucket_id = 'course-files');
  END IF;
END $$;
