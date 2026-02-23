/*
  # Add Action Descriptions to Permissions

  1. Changes
    - Add columns for action-specific descriptions to permissions table
    - Update descriptions for all modules based on their specific access rules
  
  2. New Columns
    - description_view: Description of what "Voir" permission allows
    - description_create: Description of what "Créer" permission allows
    - description_edit: Description of what "Modifier" permission allows
    - description_delete: Description of what "Supprimer" permission allows
*/

-- Add new columns for action descriptions
ALTER TABLE permissions ADD COLUMN IF NOT EXISTS description_view TEXT;
ALTER TABLE permissions ADD COLUMN IF NOT EXISTS description_create TEXT;
ALTER TABLE permissions ADD COLUMN IF NOT EXISTS description_edit TEXT;
ALTER TABLE permissions ADD COLUMN IF NOT EXISTS description_delete TEXT;

-- Update Accueil
UPDATE permissions SET 
  description = 'Page d''accueil',
  description_view = 'Access to home dashboard',
  description_create = NULL,
  description_edit = NULL,
  description_delete = NULL
WHERE module_key = 'home';

-- Update Base de CV
UPDATE permissions SET 
  description = 'Base de données des CV',
  description_view = 'View CV details only',
  description_create = 'Upload new CVs',
  description_edit = 'Edit CV information and status',
  description_delete = 'Delete CVs'
WHERE module_key = 'cv_database';

-- Update Candidats
UPDATE permissions SET 
  description = 'Gestion des candidats',
  description_view = 'View available candidates per day (timeline view)',
  description_create = 'Add new formation dates',
  description_edit = 'Edit candidate information and assign positions',
  description_delete = 'Delete formation dates or candidates'
WHERE module_key = 'candidates';

-- Update Postes
UPDATE permissions SET 
  description = 'Gestion des postes',
  description_view = 'View positions and their details',
  description_create = 'No creation permissions',
  description_edit = 'Edit position information',
  description_delete = 'Delete positions'
WHERE module_key = 'positions';

-- Update Formations
UPDATE permissions SET 
  description = 'Gestion des formations',
  description_view = 'View available formations (note: each formation has target roles for visibility)',
  description_create = 'Add new formations',
  description_edit = 'Edit existing formations',
  description_delete = 'Delete formations'
WHERE module_key = 'trainings';

-- Update Simulateurs
UPDATE permissions SET 
  description = 'Simulateurs de formation',
  description_view = 'Role-specific views (admin, formateur, closer, community manager, assistant technique each see different interfaces)',
  description_create = 'Add new quizzes',
  description_edit = 'Edit and validate quizzes',
  description_delete = 'Delete quizzes'
WHERE module_key = 'simulators';

-- Update Évaluations
UPDATE permissions SET 
  description = 'Gestion des évaluations',
  description_view = 'View tab and evaluation information',
  description_create = 'No creation permissions',
  description_edit = 'Approve or reject evaluations',
  description_delete = 'No deletion permissions'
WHERE module_key = 'evaluations';

-- Update Base de connaissances
UPDATE permissions SET 
  description = 'Base de connaissances',
  description_view = 'View tab, information, and rankings',
  description_create = 'Add new entries (users can only edit/delete their own entries)',
  description_edit = 'Edit knowledge entries (own entries only)',
  description_delete = 'Delete any entry (own or others'')'
WHERE module_key = 'wiki';

-- Update Utilisateurs
UPDATE permissions SET 
  description = 'Gestion des utilisateurs',
  description_view = 'View tab and user list',
  description_create = 'Add new users',
  description_edit = 'Edit users, their permissions, and default role permissions, and roles',
  description_delete = 'Delete users'
WHERE module_key = 'users';
