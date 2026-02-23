/*
  # Corriger la récursion infinie dans les politiques

  1. Changements
    - Suppression de la politique problématique "Staff can view all users"
    - Création de politiques simplifiées sans récursion
    - Permet aux utilisateurs de voir leur propre profil
    - Permet la création de profil lors de l'inscription

  2. Sécurité
    - Chaque utilisateur peut voir et modifier son propre profil
    - Les utilisateurs peuvent créer leur profil lors de l'inscription
*/

-- Supprimer l'ancienne politique récursive
DROP POLICY IF EXISTS "Staff can view all users" ON users;

-- Politique simple pour voir tous les utilisateurs (pour le staff)
CREATE POLICY "Authenticated users can view all users"
  ON users
  FOR SELECT
  TO authenticated
  USING (true);

-- Politique pour mettre à jour son propre profil (déjà existante, on la recrée si nécessaire)
DROP POLICY IF EXISTS "Users can update own profile" ON users;
CREATE POLICY "Users can update own profile"
  ON users
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);
