/*
  # Add Archived Status to Evaluation Requests

  1. Changes
    - No constraint changes needed as status is text type
    - Add comment documenting allowed status values
  
  2. Notes
    - Status values: 'pending', 'approved', 'rejected', 'archived'
    - Archived users can be re-evaluated and approved later
*/

-- Add comment to document the allowed status values
COMMENT ON COLUMN evaluation_requests.status IS 'Status values: pending, approved, rejected, archived';
