/*
  # Ajouter politique INSERT pour les nouveaux utilisateurs

  1. Changements
    - Ajout d'une politique INSERT sur la table users
    - Permet aux utilisateurs authentifiés de créer leur propre profil
    - Sécurise l'insertion en vérifiant que l'id correspond à auth.uid()

  2. Sécurité
    - Seul l'utilisateur authentifié peut créer son propre profil
    - Empêche un utilisateur de créer un profil pour quelqu'un d'autre
*/

DO $$ 
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies 
    WHERE tablename = 'users' 
    AND policyname = 'Users can insert own profile'
  ) THEN
    CREATE POLICY "Users can insert own profile"
      ON users
      FOR INSERT
      TO authenticated
      WITH CHECK (auth.uid() = id);
  END IF;
END $$;
