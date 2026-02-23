/*
  # Add missing roles to user_role enum

  This migration adds all missing roles from the roles table to the user_role enum:
  - Directeur General
  - Jiji
  - Communité Manager

  These roles exist in the roles table but were not present in the enum,
  causing errors when trying to create users with these roles.
*/

ALTER TYPE user_role ADD VALUE IF NOT EXISTS 'Directeur General';
ALTER TYPE user_role ADD VALUE IF NOT EXISTS 'Jiji';
ALTER TYPE user_role ADD VALUE IF NOT EXISTS 'Communité Manager';
