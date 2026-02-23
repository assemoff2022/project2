/*
  # Simplify Quiz Policies for All Users
  
  Make all quiz tables fully accessible to all authenticated users.
  This ensures Manager, Admin, and everyone else sees the exact same data.
*/

-- training_quiz_assignments
DROP POLICY IF EXISTS "Users can view training quiz assignments" ON training_quiz_assignments;
DROP POLICY IF EXISTS "Users with edit permission can insert training quiz assignments" ON training_quiz_assignments;
DROP POLICY IF EXISTS "Users with edit permission can update training quiz assignments" ON training_quiz_assignments;
DROP POLICY IF EXISTS "Users with edit permission can delete training quiz assignments" ON training_quiz_assignments;
DROP POLICY IF EXISTS "All authenticated can view training quiz assignments" ON training_quiz_assignments;
DROP POLICY IF EXISTS "All authenticated can insert training quiz assignments" ON training_quiz_assignments;
DROP POLICY IF EXISTS "All authenticated can update training quiz assignments" ON training_quiz_assignments;
DROP POLICY IF EXISTS "All authenticated can delete training quiz assignments" ON training_quiz_assignments;

CREATE POLICY "All authenticated can view training quiz assignments"
  ON training_quiz_assignments FOR SELECT TO authenticated USING (true);
CREATE POLICY "All authenticated can insert training quiz assignments"
  ON training_quiz_assignments FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "All authenticated can update training quiz assignments"
  ON training_quiz_assignments FOR UPDATE TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "All authenticated can delete training quiz assignments"
  ON training_quiz_assignments FOR DELETE TO authenticated USING (true);

-- training_quizzes
DROP POLICY IF EXISTS "Users can view training quizzes" ON training_quizzes;
DROP POLICY IF EXISTS "Formateurs can insert training quizzes" ON training_quizzes;
DROP POLICY IF EXISTS "Formateurs can update training quizzes" ON training_quizzes;
DROP POLICY IF EXISTS "Formateurs can delete training quizzes" ON training_quizzes;
DROP POLICY IF EXISTS "Users with edit permission can insert training quizzes" ON training_quizzes;
DROP POLICY IF EXISTS "Users with edit permission can update training quizzes" ON training_quizzes;
DROP POLICY IF EXISTS "Users with edit permission can delete training quizzes" ON training_quizzes;
DROP POLICY IF EXISTS "All authenticated can view training quizzes" ON training_quizzes;
DROP POLICY IF EXISTS "All authenticated can insert training quizzes" ON training_quizzes;
DROP POLICY IF EXISTS "All authenticated can update training quizzes" ON training_quizzes;
DROP POLICY IF EXISTS "All authenticated can delete training quizzes" ON training_quizzes;

CREATE POLICY "All authenticated can view training quizzes"
  ON training_quizzes FOR SELECT TO authenticated USING (true);
CREATE POLICY "All authenticated can insert training quizzes"
  ON training_quizzes FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "All authenticated can update training quizzes"
  ON training_quizzes FOR UPDATE TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "All authenticated can delete training quizzes"
  ON training_quizzes FOR DELETE TO authenticated USING (true);

-- simulator_quizzes
DROP POLICY IF EXISTS "Users can view simulator quizzes" ON simulator_quizzes;
DROP POLICY IF EXISTS "Formateurs can insert simulator quizzes" ON simulator_quizzes;
DROP POLICY IF EXISTS "Formateurs can update simulator quizzes" ON simulator_quizzes;
DROP POLICY IF EXISTS "Formateurs can delete simulator quizzes" ON simulator_quizzes;
DROP POLICY IF EXISTS "Users with edit permission can insert simulator quizzes" ON simulator_quizzes;
DROP POLICY IF EXISTS "Users with edit permission can update simulator quizzes" ON simulator_quizzes;
DROP POLICY IF EXISTS "Users with edit permission can delete simulator quizzes" ON simulator_quizzes;
DROP POLICY IF EXISTS "All authenticated can view simulator quizzes" ON simulator_quizzes;
DROP POLICY IF EXISTS "All authenticated can insert simulator quizzes" ON simulator_quizzes;
DROP POLICY IF EXISTS "All authenticated can update simulator quizzes" ON simulator_quizzes;
DROP POLICY IF EXISTS "All authenticated can delete simulator quizzes" ON simulator_quizzes;

CREATE POLICY "All authenticated can view simulator quizzes"
  ON simulator_quizzes FOR SELECT TO authenticated USING (true);
CREATE POLICY "All authenticated can insert simulator quizzes"
  ON simulator_quizzes FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "All authenticated can update simulator quizzes"
  ON simulator_quizzes FOR UPDATE TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "All authenticated can delete simulator quizzes"
  ON simulator_quizzes FOR DELETE TO authenticated USING (true);

-- simulator_quiz_questions
DROP POLICY IF EXISTS "Users can view simulator quiz questions" ON simulator_quiz_questions;
DROP POLICY IF EXISTS "Formateurs can insert simulator quiz questions" ON simulator_quiz_questions;
DROP POLICY IF EXISTS "Formateurs can update simulator quiz questions" ON simulator_quiz_questions;
DROP POLICY IF EXISTS "Formateurs can delete simulator quiz questions" ON simulator_quiz_questions;
DROP POLICY IF EXISTS "Users with edit permission can insert simulator quiz questions" ON simulator_quiz_questions;
DROP POLICY IF EXISTS "Users with edit permission can update simulator quiz questions" ON simulator_quiz_questions;
DROP POLICY IF EXISTS "Users with edit permission can delete simulator quiz questions" ON simulator_quiz_questions;
DROP POLICY IF EXISTS "All authenticated can view simulator quiz questions" ON simulator_quiz_questions;
DROP POLICY IF EXISTS "All authenticated can insert simulator quiz questions" ON simulator_quiz_questions;
DROP POLICY IF EXISTS "All authenticated can update simulator quiz questions" ON simulator_quiz_questions;
DROP POLICY IF EXISTS "All authenticated can delete simulator quiz questions" ON simulator_quiz_questions;

CREATE POLICY "All authenticated can view simulator quiz questions"
  ON simulator_quiz_questions FOR SELECT TO authenticated USING (true);
CREATE POLICY "All authenticated can insert simulator quiz questions"
  ON simulator_quiz_questions FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "All authenticated can update simulator quiz questions"
  ON simulator_quiz_questions FOR UPDATE TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "All authenticated can delete simulator quiz questions"
  ON simulator_quiz_questions FOR DELETE TO authenticated USING (true);
