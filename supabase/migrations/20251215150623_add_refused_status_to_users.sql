/*
  # Add REFUSED status to user_status enum

  1. Changes
    - Add REFUSED status to user_status enum type
    - This allows marking users who were refused during recruitment
*/

ALTER TYPE user_status ADD VALUE IF NOT EXISTS 'REFUSED';
