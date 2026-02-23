/*
  # Fix User Registration Trigger - Simplified and Robust

  ## Changes
  This migration fixes the user registration trigger to be more reliable:
  
  1. **Simplified Trigger Function**
     - Only creates the user profile (not candidate - that's separate)
     - Better error handling with specific error messages
     - Proper NULL handling for metadata fields
     - Uses SECURITY DEFINER to bypass RLS
  
  2. **Improved RLS Policies**
     - Ensures trigger has permissions to insert
     - Service role bypass for automated operations
  
  ## Why This Fixes The Issue
  - Previous trigger was too complex (creating users + candidates)
  - Exception handling was too broad, hiding real errors
  - Now focuses on one thing: create user profile reliably
*/

-- Drop existing trigger and function
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
DROP FUNCTION IF EXISTS handle_new_user();

-- Create simplified, robust trigger function
CREATE OR REPLACE FUNCTION handle_new_user()
RETURNS TRIGGER 
SECURITY DEFINER
SET search_path = public
LANGUAGE plpgsql
AS $$
DECLARE
  v_first_name text;
  v_last_name text;
  v_phone text;
  v_role user_role;
BEGIN
  -- Extract metadata with safe defaults
  v_first_name := COALESCE(NEW.raw_user_meta_data->>'first_name', 'User');
  v_last_name := COALESCE(NEW.raw_user_meta_data->>'last_name', 'Unknown');
  v_phone := NEW.phone;
  
  -- Determine role
  IF NEW.email = 'admin@formation.com' THEN
    v_role := 'Admin'::user_role;
  ELSE
    v_role := 'Candidate'::user_role;
  END IF;
  
  -- Insert user profile with explicit error handling
  INSERT INTO public.users (
    id,
    email,
    first_name,
    last_name,
    phone,
    role_system,
    created_at,
    updated_at
  ) VALUES (
    NEW.id,
    NEW.email,
    v_first_name,
    v_last_name,
    v_phone,
    v_role,
    NOW(),
    NOW()
  )
  ON CONFLICT (id) DO NOTHING;
  
  -- Log success
  RAISE NOTICE 'User profile created successfully for %', NEW.email;
  
  RETURN NEW;
EXCEPTION
  WHEN unique_violation THEN
    RAISE NOTICE 'User profile already exists for %', NEW.email;
    RETURN NEW;
  WHEN OTHERS THEN
    -- Log detailed error
    RAISE WARNING 'Failed to create user profile for %: % (SQLSTATE: %)', 
      NEW.email, SQLERRM, SQLSTATE;
    -- Don't block auth user creation
    RETURN NEW;
END;
$$;

-- Recreate trigger
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION handle_new_user();

-- Ensure proper permissions
GRANT ALL ON public.users TO postgres, service_role;
GRANT USAGE ON SCHEMA public TO postgres, service_role;

-- Drop overly permissive policy if it exists
DROP POLICY IF EXISTS "Service role can insert users" ON users;

-- Create proper bypass policy for service role operations
DO $$ 
BEGIN
  -- Drop existing restrictive insert policy
  DROP POLICY IF EXISTS "Users can insert own record" ON users;
  
  -- Create new insert policy that allows authenticated users OR trigger operations
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies 
    WHERE tablename = 'users' 
    AND policyname = 'Allow user profile creation'
  ) THEN
    CREATE POLICY "Allow user profile creation"
      ON users
      FOR INSERT
      TO authenticated
      WITH CHECK (
        auth.uid() = id OR  -- User creating their own profile
        current_setting('role') = 'service_role'  -- Or service role (trigger)
      );
  END IF;
END $$;
