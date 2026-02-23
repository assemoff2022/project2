/*
  # Fix CV Files Table - Make candidate_id nullable
  
  1. Changes
    - Make `candidate_id` nullable in cv_files table
    - This allows uploading CVs before creating candidate profiles
  
  2. Reason
    - New workflow: Upload CV → View CV → Create Candidate
    - Previously required candidate to exist first
*/

ALTER TABLE cv_files ALTER COLUMN candidate_id DROP NOT NULL;
