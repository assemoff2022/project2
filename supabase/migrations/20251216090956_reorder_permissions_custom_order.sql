/*
  # Reorder Permissions - Custom Order

  1. Changes
    - Update order_index to new custom order:
      1. Accueil
      2. Base de CV
      3. Candidats
      4. Postes
      5. Formations
      6. Simulateurs
      7. Évaluations
      8. Base de connaissances
      9. Utilisateurs
*/

-- Update order_index to new custom order
UPDATE permissions SET order_index = 1 WHERE module_key = 'home';
UPDATE permissions SET order_index = 2 WHERE module_key = 'cv_database';
UPDATE permissions SET order_index = 3 WHERE module_key = 'candidates';
UPDATE permissions SET order_index = 4 WHERE module_key = 'positions';
UPDATE permissions SET order_index = 5 WHERE module_key = 'trainings';
UPDATE permissions SET order_index = 6 WHERE module_key = 'simulators';
UPDATE permissions SET order_index = 7 WHERE module_key = 'evaluations';
UPDATE permissions SET order_index = 8 WHERE module_key = 'wiki';
UPDATE permissions SET order_index = 9 WHERE module_key = 'users';
