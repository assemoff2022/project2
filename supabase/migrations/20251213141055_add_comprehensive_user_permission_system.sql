/*
  # Comprehensive User Management & Permission System

  ## Overview
  Complete user management system with role-based and individual permission control.

  ## Tables Created

  ### 1. roles
  Predefined system roles with hierarchical levels:
    - `id` (uuid, primary key)
    - `name` (text, unique) - Role names: Admin, Directeur General, Closer, Formateur, Employé
    - `display_name` (text) - Human-readable role name
    - `hierarchy_level` (integer) - Lower number = higher authority (1=Admin, 5=Employé)
    - `description` (text)
    - `created_at` (timestamptz)

  ### 2. permissions
  All available system modules/tabs:
    - `id` (uuid, primary key)
    - `module_key` (text, unique) - Internal key (e.g., 'admin', 'candidates')
    - `module_name` (text) - Display name (e.g., 'Admin Dashboard', 'Candidats')
    - `module_path` (text) - Route path (e.g., '/admin', '/candidates')
    - `description` (text)
    - `order_index` (integer) - Display order
    - `created_at` (timestamptz)

  ### 3. role_permissions
  Default permission templates for each role:
    - `id` (uuid, primary key)
    - `role_id` (uuid, references roles)
    - `permission_id` (uuid, references permissions)
    - `can_view` (boolean) - Can access the module
    - `can_create` (boolean) - Can create records
    - `can_edit` (boolean) - Can edit records
    - `can_delete` (boolean) - Can delete records
    - `created_at` (timestamptz)

  ### 4. user_permissions
  Custom permission overrides for individual users:
    - `id` (uuid, primary key)
    - `user_id` (uuid, references users)
    - `permission_id` (uuid, references permissions)
    - `can_view` (boolean, nullable) - NULL = inherit from role
    - `can_create` (boolean, nullable)
    - `can_edit` (boolean, nullable)
    - `can_delete` (boolean, nullable)
    - `created_at` (timestamptz)
    - `updated_at` (timestamptz)

  ## Security
  - RLS enabled on all tables
  - Admin-only access for role and permission management
  - Users can view their own permissions

  ## Permission Logic
  Individual user permissions override role-based permissions.
  If user_permissions has NULL, inherit from role_permissions.
*/

-- Create roles table
CREATE TABLE IF NOT EXISTS roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text UNIQUE NOT NULL,
  display_name text NOT NULL,
  hierarchy_level integer NOT NULL,
  description text,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE roles ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can manage roles"
  ON roles FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM users
      WHERE users.id = auth.uid()
      AND users.role_system = 'Admin'
    )
  );

CREATE POLICY "All authenticated users can view roles"
  ON roles FOR SELECT
  TO authenticated
  USING (true);

-- Create permissions table
CREATE TABLE IF NOT EXISTS permissions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  module_key text UNIQUE NOT NULL,
  module_name text NOT NULL,
  module_path text NOT NULL,
  description text,
  order_index integer NOT NULL DEFAULT 0,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE permissions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can manage permissions"
  ON permissions FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM users
      WHERE users.id = auth.uid()
      AND users.role_system = 'Admin'
    )
  );

CREATE POLICY "All authenticated users can view permissions"
  ON permissions FOR SELECT
  TO authenticated
  USING (true);

-- Create role_permissions table
CREATE TABLE IF NOT EXISTS role_permissions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  role_id uuid NOT NULL REFERENCES roles(id) ON DELETE CASCADE,
  permission_id uuid NOT NULL REFERENCES permissions(id) ON DELETE CASCADE,
  can_view boolean DEFAULT false,
  can_create boolean DEFAULT false,
  can_edit boolean DEFAULT false,
  can_delete boolean DEFAULT false,
  created_at timestamptz DEFAULT now(),
  UNIQUE(role_id, permission_id)
);

ALTER TABLE role_permissions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can manage role permissions"
  ON role_permissions FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM users
      WHERE users.id = auth.uid()
      AND users.role_system = 'Admin'
    )
  );

CREATE POLICY "All authenticated users can view role permissions"
  ON role_permissions FOR SELECT
  TO authenticated
  USING (true);

-- Create user_permissions table
CREATE TABLE IF NOT EXISTS user_permissions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  permission_id uuid NOT NULL REFERENCES permissions(id) ON DELETE CASCADE,
  can_view boolean,
  can_create boolean,
  can_edit boolean,
  can_delete boolean,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  UNIQUE(user_id, permission_id)
);

ALTER TABLE user_permissions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can manage user permissions"
  ON user_permissions FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM users
      WHERE users.id = auth.uid()
      AND users.role_system = 'Admin'
    )
  );

CREATE POLICY "Users can view their own permissions"
  ON user_permissions FOR SELECT
  TO authenticated
  USING (user_id = auth.uid());

-- Insert predefined roles with hierarchy
INSERT INTO roles (name, display_name, hierarchy_level, description) VALUES
  ('Admin', 'Administrateur', 1, 'Accès complet au système avec tous les privilèges'),
  ('Directeur General', 'Directeur Général', 2, 'Gestion globale et accès aux rapports stratégiques'),
  ('Closer', 'Closer', 3, 'Responsable de la finalisation des recrutements'),
  ('Formateur', 'Formateur', 4, 'Gestion des formations et évaluations'),
  ('Employé', 'Employé', 5, 'Accès de base aux fonctionnalités')
ON CONFLICT (name) DO NOTHING;

-- Insert all available system modules
INSERT INTO permissions (module_key, module_name, module_path, description, order_index) VALUES
  ('home', 'Accueil', '/home', 'Page d''accueil', 1),
  ('admin', 'Admin Dashboard', '/admin', 'Tableau de bord administrateur', 2),
  ('users', 'Utilisateurs', '/users', 'Gestion des utilisateurs', 3),
  ('cv_database', 'Base de CV', '/cv-database', 'Base de données des CV', 4),
  ('candidates', 'Candidats', '/candidates', 'Gestion des candidats', 5),
  ('trainings', 'Formations', '/trainings', 'Gestion des formations', 6),
  ('positions', 'Postes', '/positions', 'Gestion des postes', 7),
  ('simulators', 'Simulateurs', '/simulators', 'Simulateurs de formation', 8),
  ('evaluations', 'Évaluations', '/evaluations', 'Gestion des évaluations', 9),
  ('wiki', 'Base de connaissances', '/wiki', 'Base de connaissances', 10),
  ('reports', 'Rapports', '/reports', 'Rapports et statistiques', 11),
  ('settings', 'Paramètres', '/settings', 'Paramètres personnels', 12)
ON CONFLICT (module_key) DO NOTHING;

-- Setup default permissions for Admin role (full access)
INSERT INTO role_permissions (role_id, permission_id, can_view, can_create, can_edit, can_delete)
SELECT 
  r.id,
  p.id,
  true,
  true,
  true,
  true
FROM roles r
CROSS JOIN permissions p
WHERE r.name = 'Admin'
ON CONFLICT (role_id, permission_id) DO NOTHING;

-- Setup default permissions for Directeur General (view all, edit most, no user management)
INSERT INTO role_permissions (role_id, permission_id, can_view, can_create, can_edit, can_delete)
SELECT 
  r.id,
  p.id,
  true,
  CASE WHEN p.module_key IN ('users', 'admin') THEN false ELSE true END,
  CASE WHEN p.module_key IN ('users', 'admin') THEN false ELSE true END,
  CASE WHEN p.module_key IN ('users', 'admin', 'candidates') THEN false ELSE true END
FROM roles r
CROSS JOIN permissions p
WHERE r.name = 'Directeur General'
ON CONFLICT (role_id, permission_id) DO NOTHING;

-- Setup default permissions for Closer (focused on candidates and recruitment)
INSERT INTO role_permissions (role_id, permission_id, can_view, can_create, can_edit, can_delete)
SELECT 
  r.id,
  p.id,
  CASE WHEN p.module_key IN ('home', 'cv_database', 'candidates', 'positions', 'wiki', 'settings') THEN true ELSE false END,
  CASE WHEN p.module_key IN ('candidates', 'cv_database') THEN true ELSE false END,
  CASE WHEN p.module_key IN ('candidates', 'cv_database', 'settings') THEN true ELSE false END,
  false
FROM roles r
CROSS JOIN permissions p
WHERE r.name = 'Closer'
ON CONFLICT (role_id, permission_id) DO NOTHING;

-- Setup default permissions for Formateur (training and evaluation focus)
INSERT INTO role_permissions (role_id, permission_id, can_view, can_create, can_edit, can_delete)
SELECT 
  r.id,
  p.id,
  CASE WHEN p.module_key IN ('home', 'candidates', 'trainings', 'simulators', 'evaluations', 'wiki', 'settings') THEN true ELSE false END,
  CASE WHEN p.module_key IN ('trainings', 'evaluations') THEN true ELSE false END,
  CASE WHEN p.module_key IN ('trainings', 'evaluations', 'settings') THEN true ELSE false END,
  false
FROM roles r
CROSS JOIN permissions p
WHERE r.name = 'Formateur'
ON CONFLICT (role_id, permission_id) DO NOTHING;

-- Setup default permissions for Employé (basic access)
INSERT INTO role_permissions (role_id, permission_id, can_view, can_create, can_edit, can_delete)
SELECT 
  r.id,
  p.id,
  CASE WHEN p.module_key IN ('home', 'trainings', 'simulators', 'wiki', 'settings') THEN true ELSE false END,
  false,
  CASE WHEN p.module_key = 'settings' THEN true ELSE false END,
  false
FROM roles r
CROSS JOIN permissions p
WHERE r.name = 'Employé'
ON CONFLICT (role_id, permission_id) DO NOTHING;

-- Create function to get effective user permissions (role + individual overrides)
CREATE OR REPLACE FUNCTION get_user_effective_permissions(user_uuid uuid)
RETURNS TABLE (
  permission_id uuid,
  module_key text,
  module_name text,
  module_path text,
  can_view boolean,
  can_create boolean,
  can_edit boolean,
  can_delete boolean
) AS $$
BEGIN
  RETURN QUERY
  SELECT 
    p.id as permission_id,
    p.module_key,
    p.module_name,
    p.module_path,
    COALESCE(up.can_view, rp.can_view, false) as can_view,
    COALESCE(up.can_create, rp.can_create, false) as can_create,
    COALESCE(up.can_edit, rp.can_edit, false) as can_edit,
    COALESCE(up.can_delete, rp.can_delete, false) as can_delete
  FROM permissions p
  LEFT JOIN users u ON u.id = user_uuid
  LEFT JOIN roles r ON r.name = u.role_system
  LEFT JOIN role_permissions rp ON rp.role_id = r.id AND rp.permission_id = p.id
  LEFT JOIN user_permissions up ON up.user_id = user_uuid AND up.permission_id = p.id
  ORDER BY p.order_index;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Add index for better performance
CREATE INDEX IF NOT EXISTS idx_role_permissions_role_id ON role_permissions(role_id);
CREATE INDEX IF NOT EXISTS idx_role_permissions_permission_id ON role_permissions(permission_id);
CREATE INDEX IF NOT EXISTS idx_user_permissions_user_id ON user_permissions(user_id);
CREATE INDEX IF NOT EXISTS idx_user_permissions_permission_id ON user_permissions(permission_id);
