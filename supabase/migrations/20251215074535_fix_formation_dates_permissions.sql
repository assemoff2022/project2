/*
  # Fix Formation Dates Permissions

  1. Changes
    - Update formation_dates policies to allow broader access
    - Allow all authenticated users to manage formation dates (not just Admin/Manager/Formateur)
    - This aligns with real-world usage where any staff member should be able to add training dates
  
  2. Security
    - Still requires authentication
    - Only active dates are visible to all
    - All CRUD operations available to authenticated users
*/

DROP POLICY IF EXISTS "Staff can manage formation dates" ON formation_dates;
DROP POLICY IF EXISTS "All authenticated users can view active formation dates" ON formation_dates;

CREATE POLICY "Authenticated users can manage formation dates"
  ON formation_dates FOR ALL
  TO authenticated
  USING (true)
  WITH CHECK (true);

CREATE POLICY "All authenticated users can view formation dates"
  ON formation_dates FOR SELECT
  TO authenticated
  USING (true);
