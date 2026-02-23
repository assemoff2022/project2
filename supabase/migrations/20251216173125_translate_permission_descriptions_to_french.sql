/*
  # Translate Permission Descriptions to French

  1. Changes
    - Update all action descriptions in permissions table from English to French
    - Affects description_view, description_create, description_edit, description_delete columns
  
  2. Updated Modules
    - home (Accueil)
    - cv_database (Base de CV)
    - candidates (Candidats)
    - positions (Postes)
    - trainings (Formations)
    - simulators (Simulateurs)
    - evaluations (Évaluations)
    - wiki (Base de connaissances)
    - users (Utilisateurs)
*/

-- Update Accueil
UPDATE permissions SET 
  description_view = 'Accès au tableau de bord'
WHERE module_key = 'home';

-- Update Base de CV
UPDATE permissions SET 
  description_view = 'Voir les détails des CV uniquement',
  description_create = 'Télécharger de nouveaux CV',
  description_edit = 'Modifier les informations et le statut des CV',
  description_delete = 'Supprimer des CV'
WHERE module_key = 'cv_database';

-- Update Candidats
UPDATE permissions SET 
  description_view = 'Voir les candidats disponibles par jour (vue chronologique)',
  description_create = 'Ajouter de nouvelles dates de formation',
  description_edit = 'Modifier les informations des candidats et attribuer des postes',
  description_delete = 'Supprimer des dates de formation ou des candidats'
WHERE module_key = 'candidates';

-- Update Postes
UPDATE permissions SET 
  description_view = 'Voir les postes et leurs détails',
  description_create = 'Aucune permission de création',
  description_edit = 'Modifier les informations des postes',
  description_delete = 'Supprimer des postes'
WHERE module_key = 'positions';

-- Update Formations
UPDATE permissions SET 
  description_view = 'Voir les formations disponibles (note : chaque formation a des rôles cibles pour la visibilité)',
  description_create = 'Ajouter de nouvelles formations',
  description_edit = 'Modifier les formations existantes',
  description_delete = 'Supprimer des formations'
WHERE module_key = 'trainings';

-- Update Simulateurs
UPDATE permissions SET 
  description_view = 'Vues spécifiques par rôle (admin, formateur, closer, community manager, assistant technique ont chacun des interfaces différentes)',
  description_create = 'Ajouter de nouveaux quiz',
  description_edit = 'Modifier et valider les quiz',
  description_delete = 'Supprimer des quiz'
WHERE module_key = 'simulators';

-- Update Évaluations
UPDATE permissions SET 
  description_view = 'Voir l''onglet et les informations d''évaluation',
  description_create = 'Aucune permission de création',
  description_edit = 'Approuver ou rejeter les évaluations',
  description_delete = 'Aucune permission de suppression'
WHERE module_key = 'evaluations';

-- Update Base de connaissances
UPDATE permissions SET 
  description_view = 'Voir l''onglet, les informations et les classements',
  description_create = 'Ajouter de nouvelles entrées (les utilisateurs ne peuvent modifier/supprimer que leurs propres entrées)',
  description_edit = 'Modifier les entrées de connaissances (entrées personnelles uniquement)',
  description_delete = 'Supprimer n''importe quelle entrée (propres entrées ou celles des autres)'
WHERE module_key = 'wiki';

-- Update Utilisateurs
UPDATE permissions SET 
  description_view = 'Voir l''onglet et la liste des utilisateurs',
  description_create = 'Ajouter de nouveaux utilisateurs',
  description_edit = 'Modifier les utilisateurs, leurs permissions, les permissions par défaut des rôles, et les rôles',
  description_delete = 'Supprimer des utilisateurs'
WHERE module_key = 'users';