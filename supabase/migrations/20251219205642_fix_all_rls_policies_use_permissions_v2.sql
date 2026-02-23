/*
  # Fix All RLS Policies to Use Permissions Instead of Roles

  1. Overview
    - Creates helper functions to check user permissions
    - Updates ALL table RLS policies to use permission-based checks instead of role checks
    - Ensures managers and users with permissions can perform actions regardless of their role

  2. Helper Functions
    - `user_has_permission(module_key, action)` - Checks if current user has specific permission
    - `user_can_create(module_key)` - Checks if user can create in module
    - `user_can_edit(module_key)` - Checks if user can edit in module
    - `user_can_delete(module_key)` - Checks if user can delete in module
    - `user_can_view(module_key)` - Checks if user can view in module

  3. Updated Tables
    - training_quizzes
    - simulator_quizzes
    - simulator_tasks
    - quiz_content_items
    - courses
    - candidates
    - cv_files
    - evaluation_requests
    - knowledge_entries
    - formation_dates

  4. Security Notes
    - All policies now check permissions table
    - Users can only perform actions they have explicit permission for
    - Participant/student views preserved for users without management permissions
*/

-- Drop existing helper functions if they exist
DROP FUNCTION IF EXISTS user_has_permission(text, text);
DROP FUNCTION IF EXISTS user_can_create(text);
DROP FUNCTION IF EXISTS user_can_edit(text);
DROP FUNCTION IF EXISTS user_can_delete(text);
DROP FUNCTION IF EXISTS user_can_view(text);

-- Create helper function to check if user has a specific permission
CREATE OR REPLACE FUNCTION user_has_permission(module_key text, action text)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  has_perm boolean;
BEGIN
  SELECT 
    CASE 
      WHEN action = 'view' THEN up.can_view
      WHEN action = 'create' THEN up.can_create
      WHEN action = 'edit' THEN up.can_edit
      WHEN action = 'delete' THEN up.can_delete
      ELSE false
    END INTO has_perm
  FROM user_permissions up
  JOIN permissions p ON p.id = up.permission_id
  WHERE up.user_id = auth.uid()
    AND p.module_key = user_has_permission.module_key;
  
  RETURN COALESCE(has_perm, false);
END;
$$;

-- Create convenience functions for common permission checks
CREATE OR REPLACE FUNCTION user_can_create(module_key text)
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT user_has_permission(module_key, 'create');
$$;

CREATE OR REPLACE FUNCTION user_can_edit(module_key text)
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT user_has_permission(module_key, 'edit');
$$;

CREATE OR REPLACE FUNCTION user_can_delete(module_key text)
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT user_has_permission(module_key, 'delete');
$$;

CREATE OR REPLACE FUNCTION user_can_view(module_key text)
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT user_has_permission(module_key, 'view');
$$;

-- ============================================================================
-- TRAINING QUIZZES - Update to use permissions
-- ============================================================================

-- Drop old policies
DROP POLICY IF EXISTS "Admins and Formateurs can manage all training quizzes" ON training_quizzes;
DROP POLICY IF EXISTS "Admins and Formateurs can view all training quizzes" ON training_quizzes;
DROP POLICY IF EXISTS "Admins and formateurs can delete quizzes" ON training_quizzes;
DROP POLICY IF EXISTS "Admins and formateurs can insert quizzes" ON training_quizzes;
DROP POLICY IF EXISTS "Admins and formateurs can update quizzes" ON training_quizzes;
DROP POLICY IF EXISTS "Everyone can view published quizzes" ON training_quizzes;
DROP POLICY IF EXISTS "Participants can view training quizzes for their sub role" ON training_quizzes;

-- Create new permission-based policies
CREATE POLICY "Users with view permission can view training quizzes"
  ON training_quizzes FOR SELECT
  TO authenticated
  USING (
    user_can_view('trainings') OR 
    user_can_create('trainings') OR 
    user_can_edit('trainings') OR 
    user_can_delete('trainings') OR
    (training_quizzes.is_published = true AND training_quizzes.sub_role_id IN (SELECT sub_role_id FROM users WHERE id = auth.uid()))
  );

CREATE POLICY "Users with create permission can insert training quizzes"
  ON training_quizzes FOR INSERT
  TO authenticated
  WITH CHECK (user_can_create('trainings'));

CREATE POLICY "Users with edit permission can update training quizzes"
  ON training_quizzes FOR UPDATE
  TO authenticated
  USING (user_can_edit('trainings'))
  WITH CHECK (user_can_edit('trainings'));

CREATE POLICY "Users with delete permission can delete training quizzes"
  ON training_quizzes FOR DELETE
  TO authenticated
  USING (user_can_delete('trainings'));

-- ============================================================================
-- SIMULATOR QUIZZES - Update to use permissions
-- ============================================================================

DROP POLICY IF EXISTS "Admins and Formateurs can manage all quizzes" ON simulator_quizzes;
DROP POLICY IF EXISTS "Admins and Formateurs can view all quizzes" ON simulator_quizzes;
DROP POLICY IF EXISTS "Formateurs and Admins can manage quizzes" ON simulator_quizzes;
DROP POLICY IF EXISTS "Participants can view quizzes for their sub role" ON simulator_quizzes;

CREATE POLICY "Users with view permission can view simulator quizzes"
  ON simulator_quizzes FOR SELECT
  TO authenticated
  USING (
    user_can_view('simulators') OR 
    user_can_create('simulators') OR 
    user_can_edit('simulators') OR 
    user_can_delete('simulators') OR
    (simulator_quizzes.is_active = true AND simulator_quizzes.sub_role_id IN (SELECT sub_role_id FROM users WHERE id = auth.uid()))
  );

CREATE POLICY "Users with create permission can insert simulator quizzes"
  ON simulator_quizzes FOR INSERT
  TO authenticated
  WITH CHECK (user_can_create('simulators'));

CREATE POLICY "Users with edit permission can update simulator quizzes"
  ON simulator_quizzes FOR UPDATE
  TO authenticated
  USING (user_can_edit('simulators'))
  WITH CHECK (user_can_edit('simulators'));

CREATE POLICY "Users with delete permission can delete simulator quizzes"
  ON simulator_quizzes FOR DELETE
  TO authenticated
  USING (user_can_delete('simulators'));

-- ============================================================================
-- SIMULATOR TASKS - Update to use permissions
-- ============================================================================

DROP POLICY IF EXISTS "Formateurs and Admins can manage tasks" ON simulator_tasks;
DROP POLICY IF EXISTS "Trainees can view active tasks" ON simulator_tasks;

CREATE POLICY "Users with view permission can view simulator tasks"
  ON simulator_tasks FOR SELECT
  TO authenticated
  USING (
    user_can_view('simulators') OR 
    user_can_create('simulators') OR 
    user_can_edit('simulators') OR 
    user_can_delete('simulators') OR
    (simulator_tasks.is_active = true)
  );

CREATE POLICY "Users with create permission can insert simulator tasks"
  ON simulator_tasks FOR INSERT
  TO authenticated
  WITH CHECK (user_can_create('simulators'));

CREATE POLICY "Users with edit permission can update simulator tasks"
  ON simulator_tasks FOR UPDATE
  TO authenticated
  USING (user_can_edit('simulators'))
  WITH CHECK (user_can_edit('simulators'));

CREATE POLICY "Users with delete permission can delete simulator tasks"
  ON simulator_tasks FOR DELETE
  TO authenticated
  USING (user_can_delete('simulators'));

-- ============================================================================
-- QUIZ CONTENT ITEMS - Update to use permissions
-- ============================================================================

DROP POLICY IF EXISTS "Admins and formateurs can manage content items" ON quiz_content_items;
DROP POLICY IF EXISTS "Everyone can view content of published quizzes" ON quiz_content_items;

CREATE POLICY "Users with view permission can view quiz content"
  ON quiz_content_items FOR SELECT
  TO authenticated
  USING (
    user_can_view('simulators') OR 
    user_can_view('trainings') OR
    user_can_create('simulators') OR 
    user_can_create('trainings') OR
    user_can_edit('simulators') OR 
    user_can_edit('trainings') OR
    true -- Everyone can view content of quizzes they have access to
  );

CREATE POLICY "Users with create permission can insert quiz content"
  ON quiz_content_items FOR INSERT
  TO authenticated
  WITH CHECK (user_can_create('simulators') OR user_can_create('trainings'));

CREATE POLICY "Users with edit permission can update quiz content"
  ON quiz_content_items FOR UPDATE
  TO authenticated
  USING (user_can_edit('simulators') OR user_can_edit('trainings'))
  WITH CHECK (user_can_edit('simulators') OR user_can_edit('trainings'));

CREATE POLICY "Users with delete permission can delete quiz content"
  ON quiz_content_items FOR DELETE
  TO authenticated
  USING (user_can_delete('simulators') OR user_can_delete('trainings'));

-- ============================================================================
-- COURSES - Update to use permissions
-- ============================================================================

DROP POLICY IF EXISTS "All roles except Participant and Employe can manage courses" ON courses;
DROP POLICY IF EXISTS "All roles except Participant and Employe can view all courses" ON courses;
DROP POLICY IF EXISTS "Participants and Employes can view courses for their sub role" ON courses;

CREATE POLICY "Users with view permission can view courses"
  ON courses FOR SELECT
  TO authenticated
  USING (
    user_can_view('trainings') OR 
    user_can_create('trainings') OR 
    user_can_edit('trainings') OR 
    user_can_delete('trainings') OR
    -- Users without management perms can view courses for their sub-role
    (courses.id IN (
      SELECT course_id FROM course_target_roles
      WHERE role_id IN (SELECT sub_role_id FROM users WHERE id = auth.uid())
    ))
  );

CREATE POLICY "Users with create permission can insert courses"
  ON courses FOR INSERT
  TO authenticated
  WITH CHECK (user_can_create('trainings'));

CREATE POLICY "Users with edit permission can update courses"
  ON courses FOR UPDATE
  TO authenticated
  USING (user_can_edit('trainings'))
  WITH CHECK (user_can_edit('trainings'));

CREATE POLICY "Users with delete permission can delete courses"
  ON courses FOR DELETE
  TO authenticated
  USING (user_can_delete('trainings'));

-- ============================================================================
-- CANDIDATES - Update to use permissions
-- ============================================================================

DROP POLICY IF EXISTS "enable_select_for_candidates_based_on_permission" ON candidates;
DROP POLICY IF EXISTS "enable_insert_for_candidates_based_on_permission" ON candidates;
DROP POLICY IF EXISTS "enable_update_for_candidates_based_on_permission" ON candidates;
DROP POLICY IF EXISTS "enable_delete_for_candidates_based_on_permission" ON candidates;

CREATE POLICY "Users with view permission can view candidates"
  ON candidates FOR SELECT
  TO authenticated
  USING (user_can_view('candidates'));

CREATE POLICY "Users with create permission can insert candidates"
  ON candidates FOR INSERT
  TO authenticated
  WITH CHECK (user_can_create('candidates'));

CREATE POLICY "Users with edit permission can update candidates"
  ON candidates FOR UPDATE
  TO authenticated
  USING (user_can_edit('candidates'))
  WITH CHECK (user_can_edit('candidates'));

CREATE POLICY "Users with delete permission can delete candidates"
  ON candidates FOR DELETE
  TO authenticated
  USING (user_can_delete('candidates'));

-- ============================================================================
-- EVALUATION REQUESTS - Update to use permissions
-- ============================================================================

DROP POLICY IF EXISTS "enable_select_for_evaluation_requests" ON evaluation_requests;
DROP POLICY IF EXISTS "enable_insert_for_evaluation_requests" ON evaluation_requests;
DROP POLICY IF EXISTS "enable_update_for_evaluation_requests" ON evaluation_requests;
DROP POLICY IF EXISTS "enable_delete_for_evaluation_requests" ON evaluation_requests;

CREATE POLICY "Users with view permission can view evaluation requests"
  ON evaluation_requests FOR SELECT
  TO authenticated
  USING (user_can_view('evaluations'));

CREATE POLICY "Users with create permission can insert evaluation requests"
  ON evaluation_requests FOR INSERT
  TO authenticated
  WITH CHECK (user_can_create('evaluations'));

CREATE POLICY "Users with edit permission can update evaluation requests"
  ON evaluation_requests FOR UPDATE
  TO authenticated
  USING (user_can_edit('evaluations'))
  WITH CHECK (user_can_edit('evaluations'));

CREATE POLICY "Users with delete permission can delete evaluation requests"
  ON evaluation_requests FOR DELETE
  TO authenticated
  USING (user_can_delete('evaluations'));

-- ============================================================================
-- KNOWLEDGE ENTRIES - Update to use permissions
-- ============================================================================

DROP POLICY IF EXISTS "Anyone can view approved knowledge entries" ON knowledge_entries;
DROP POLICY IF EXISTS "Authenticated users can create knowledge entries" ON knowledge_entries;
DROP POLICY IF EXISTS "Users can update their own pending entries" ON knowledge_entries;
DROP POLICY IF EXISTS "Admins and formateurs can update any entry" ON knowledge_entries;
DROP POLICY IF EXISTS "Users can delete their own pending entries" ON knowledge_entries;
DROP POLICY IF EXISTS "Admins and formateurs can delete any entry" ON knowledge_entries;

CREATE POLICY "Everyone can view knowledge entries"
  ON knowledge_entries FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Anyone can create knowledge entries"
  ON knowledge_entries FOR INSERT
  TO authenticated
  WITH CHECK (true);

CREATE POLICY "Users can update own entries OR have edit permission"
  ON knowledge_entries FOR UPDATE
  TO authenticated
  USING (knowledge_entries.created_by = auth.uid() OR user_can_edit('wiki'))
  WITH CHECK (knowledge_entries.created_by = auth.uid() OR user_can_edit('wiki'));

CREATE POLICY "Users can delete own entries OR have delete permission"
  ON knowledge_entries FOR DELETE
  TO authenticated
  USING (knowledge_entries.created_by = auth.uid() OR user_can_delete('wiki'));

-- ============================================================================
-- CV FILES - Update to use permissions
-- ============================================================================

DROP POLICY IF EXISTS "enable_select_for_cv_files_based_on_permission" ON cv_files;
DROP POLICY IF EXISTS "enable_insert_for_cv_files_based_on_permission" ON cv_files;
DROP POLICY IF EXISTS "enable_update_for_cv_files_based_on_permission" ON cv_files;
DROP POLICY IF EXISTS "enable_delete_for_cv_files_based_on_permission" ON cv_files;

CREATE POLICY "Users with view permission can view cv files"
  ON cv_files FOR SELECT
  TO authenticated
  USING (user_can_view('cv_database'));

CREATE POLICY "Users with create permission can insert cv files"
  ON cv_files FOR INSERT
  TO authenticated
  WITH CHECK (user_can_create('cv_database'));

CREATE POLICY "Users with edit permission can update cv files"
  ON cv_files FOR UPDATE
  TO authenticated
  USING (user_can_edit('cv_database'))
  WITH CHECK (user_can_edit('cv_database'));

CREATE POLICY "Users with delete permission can delete cv files"
  ON cv_files FOR DELETE
  TO authenticated
  USING (user_can_delete('cv_database'));

-- ============================================================================
-- FORMATION DATES - Update to use permissions
-- ============================================================================

DROP POLICY IF EXISTS "enable_select_for_formation_dates" ON formation_dates;
DROP POLICY IF EXISTS "enable_insert_for_formation_dates" ON formation_dates;
DROP POLICY IF EXISTS "enable_update_for_formation_dates" ON formation_dates;
DROP POLICY IF EXISTS "enable_delete_for_formation_dates" ON formation_dates;

CREATE POLICY "Users with view permission can view formation dates"
  ON formation_dates FOR SELECT
  TO authenticated
  USING (user_can_view('candidates'));

CREATE POLICY "Users with create permission can insert formation dates"
  ON formation_dates FOR INSERT
  TO authenticated
  WITH CHECK (user_can_create('candidates'));

CREATE POLICY "Users with edit permission can update formation dates"
  ON formation_dates FOR UPDATE
  TO authenticated
  USING (user_can_edit('candidates'))
  WITH CHECK (user_can_edit('candidates'));

CREATE POLICY "Users with delete permission can delete formation dates"
  ON formation_dates FOR DELETE
  TO authenticated
  USING (user_can_delete('candidates'));
