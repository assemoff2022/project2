/*
  # Drop broken approval trigger

  1. Changes
    - Drop the auto_role_change_on_approval trigger that checks for non-existent 'APPROVED' status
    - This trigger was checking for user_status = 'APPROVED' which doesn't exist in the enum
    - Valid user_status values are: CANDIDATE, TRAINEE, CONFIRMED, REFUSED
  
  2. Reason
    - The trigger was causing errors during user creation
    - The APPROVED status doesn't exist in the user_status enum
*/

-- Drop the broken trigger and function
DROP TRIGGER IF EXISTS auto_role_change_on_approval ON users;
DROP FUNCTION IF EXISTS auto_role_change_on_approval();
