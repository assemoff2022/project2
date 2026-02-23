/*
  # Add Setter to Quiz Category Enum

  1. Changes
    - Add 'setter' value to quiz_category enum
    - This allows Setter sub-role to have its own isolated quiz system
    
  2. Purpose
    - Each sub-role needs its own category value in the enum
    - Ensures quiz isolation between different sub-roles
*/

-- Add 'setter' to quiz_category enum
ALTER TYPE quiz_category ADD VALUE IF NOT EXISTS 'setter';
