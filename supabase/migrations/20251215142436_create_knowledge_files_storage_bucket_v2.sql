/*
  # Create storage bucket for knowledge base files

  1. Changes
    - Create course_files storage bucket if it doesn't exist
    - Add policies for authenticated users to:
      - Upload files (images, videos, documents)
      - Read all files
      - Delete their own files

  2. Security
    - Only authenticated users can upload
    - Everyone can read files (public bucket)
    - Users can only delete their own uploads
*/

-- Create the storage bucket for course files (if not exists)
INSERT INTO storage.buckets (id, name, public)
VALUES ('course_files', 'course_files', true)
ON CONFLICT (id) DO NOTHING;

-- Drop existing policies if they exist and recreate them
DO $$
BEGIN
  -- Drop existing policies
  DROP POLICY IF EXISTS "Authenticated users can upload files" ON storage.objects;
  DROP POLICY IF EXISTS "Anyone can view files" ON storage.objects;
  DROP POLICY IF EXISTS "Users can delete their own files" ON storage.objects;
  DROP POLICY IF EXISTS "Users can update their own files" ON storage.objects;
END $$;

-- Policy: Allow authenticated users to upload files
CREATE POLICY "Authenticated users can upload files"
ON storage.objects FOR INSERT
TO authenticated
WITH CHECK (bucket_id = 'course_files');

-- Policy: Anyone can view files (public bucket)
CREATE POLICY "Anyone can view files"
ON storage.objects FOR SELECT
TO public
USING (bucket_id = 'course_files');

-- Policy: Users can delete their own files
CREATE POLICY "Users can delete their own files"
ON storage.objects FOR DELETE
TO authenticated
USING (bucket_id = 'course_files' AND auth.uid() = owner);

-- Policy: Users can update their own files
CREATE POLICY "Users can update their own files"
ON storage.objects FOR UPDATE
TO authenticated
USING (bucket_id = 'course_files' AND auth.uid() = owner);
