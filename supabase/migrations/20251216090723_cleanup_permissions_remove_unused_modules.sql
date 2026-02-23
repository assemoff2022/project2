/*
  # Cleanup Permissions - Remove Unused Modules

  1. Changes
    - Delete unused permissions: Admin Dashboard, Rapports, Paramètres
    - Reorder remaining permissions to match navigation order
  
  2. New Order
    1. Accueil
    2. Utilisateurs
    3. Base de CV
    4. Candidats
    5. Formations
    6. Postes
    7. Simulateurs
    8. Évaluations
    9. Base de connaissances
*/

-- Delete unused module permissions
DELETE FROM permissions WHERE module_key IN ('admin', 'reports', 'settings');

-- Update order_index to match navigation order
UPDATE permissions SET order_index = 1 WHERE module_key = 'home';
UPDATE permissions SET order_index = 2 WHERE module_key = 'users';
UPDATE permissions SET order_index = 3 WHERE module_key = 'cv_database';
UPDATE permissions SET order_index = 4 WHERE module_key = 'candidates';
UPDATE permissions SET order_index = 5 WHERE module_key = 'trainings';
UPDATE permissions SET order_index = 6 WHERE module_key = 'positions';
UPDATE permissions SET order_index = 7 WHERE module_key = 'simulators';
UPDATE permissions SET order_index = 8 WHERE module_key = 'evaluations';
UPDATE permissions SET order_index = 9 WHERE module_key = 'wiki';
