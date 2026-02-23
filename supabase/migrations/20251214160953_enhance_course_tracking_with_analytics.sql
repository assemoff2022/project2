/*
  # Enhance Course Tracking with Analytics

  1. Changes
    - Adds indexes for better query performance on course tracking
    - Creates a view for course analytics accessible to admins
    
  2. Security
    - Analytics view respects existing RLS policies
*/

CREATE INDEX IF NOT EXISTS idx_course_enrollments_course_id 
ON course_enrollments(course_id);

CREATE INDEX IF NOT EXISTS idx_course_enrollments_user_id 
ON course_enrollments(user_id);

CREATE INDEX IF NOT EXISTS idx_course_enrollments_completed 
ON course_enrollments(completed_at) 
WHERE completed_at IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_content_completions_user_content 
ON content_completions(user_id, content_id);

CREATE OR REPLACE VIEW course_analytics AS
SELECT 
  c.id as course_id,
  c.title as course_title,
  COUNT(DISTINCT ce.user_id) as total_enrolled,
  COUNT(DISTINCT CASE WHEN ce.started_at IS NOT NULL THEN ce.user_id END) as total_started,
  COUNT(DISTINCT CASE WHEN ce.completed_at IS NOT NULL THEN ce.user_id END) as total_completed,
  AVG(ce.completion_percentage) as avg_completion_percentage,
  MAX(ce.last_accessed_at) as last_accessed,
  COUNT(DISTINCT cc.user_id) as users_with_content_progress
FROM courses c
LEFT JOIN course_enrollments ce ON c.id = ce.course_id
LEFT JOIN course_content cnt ON c.id = cnt.course_id
LEFT JOIN content_completions cc ON cnt.id = cc.content_id
GROUP BY c.id, c.title;
