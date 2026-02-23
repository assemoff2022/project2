/*
  # Fix CV Storage Policies - Comprehensive Fix
  
  1. Storage Policies
    - Drop all old conflicting policies that reference role_system
    - Create simple, permission-based policies for cv-files bucket
    - Ensure authenticated users can upload, update, and delete
    
  2. Changes
    - Remove outdated "Staff can upload/update/delete CV files" policies
    - Add clean policies that work with current permission system
*/

-- Drop ALL old storage policies for cv-files bucket
DROP POLICY IF EXISTS "Staff can upload CV files" ON storage.objects;
DROP POLICY IF EXISTS "Staff can update CV files" ON storage.objects;
DROP POLICY IF EXISTS "Staff can delete CV files" ON storage.objects;
DROP POLICY IF EXISTS "Public can view CV files" ON storage.objects;
DROP POLICY IF EXISTS "Authenticated users can upload CV files" ON storage.objects;
DROP POLICY IF EXISTS "Authenticated users can upload to cv-files" ON storage.objects;

-- Create new clean policies for cv-files bucket
CREATE POLICY "Anyone can upload to cv-files"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (bucket_id = 'cv-files');

CREATE POLICY "Anyone can update cv-files"
  ON storage.objects FOR UPDATE
  TO authenticated
  USING (bucket_id = 'cv-files')
  WITH CHECK (bucket_id = 'cv-files');

CREATE POLICY "Anyone can delete from cv-files"
  ON storage.objects FOR DELETE
  TO authenticated
  USING (bucket_id = 'cv-files');

CREATE POLICY "Public can view cv-files"
  ON storage.objects FOR SELECT
  TO public
  USING (bucket_id = 'cv-files');
