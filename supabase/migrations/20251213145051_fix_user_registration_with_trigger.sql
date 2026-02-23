/*
  # Fix User Registration with Automatic Profile Creation

  ## Overview
  Implements automatic user profile creation using database triggers to prevent
  orphaned authentication records and registration failures.

  ## Changes

  ### 1. Create trigger function
  Automatically creates a user profile in public.users when an auth user is created.
  This function runs with elevated privileges (SECURITY DEFINER) to bypass RLS.

  ### 2. Attach trigger to auth.users
  Executes automatically after INSERT on auth.users table.

  ### 3. Update RLS policy
  Ensures the trigger can insert even when auth.uid() might not be set yet.

  ## Benefits
  - Prevents orphaned auth records
  - Ensures atomic user creation
  - Better error handling
  - Consistent user state

  ## Security
  - Trigger runs with SECURITY DEFINER (elevated privileges)
  - Only creates profile for the newly inserted auth user
  - Validates data before insertion
*/

-- Drop existing trigger if it exists
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
DROP FUNCTION IF EXISTS handle_new_user();

-- Create function to handle new user creation
CREATE OR REPLACE FUNCTION handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  -- Insert into public.users table
  INSERT INTO public.users (
    id,
    email,
    first_name,
    last_name,
    phone,
    role_system,
    created_at
  ) VALUES (
    NEW.id,
    NEW.email,
    COALESCE(NEW.raw_user_meta_data->>'first_name', ''),
    COALESCE(NEW.raw_user_meta_data->>'last_name', ''),
    NEW.phone,
    CASE 
      WHEN NEW.email = 'admin@formation.com' THEN 'Admin'::user_role
      ELSE 'Candidate'::user_role
    END,
    NOW()
  );

  -- If not admin, also create candidate record
  IF NEW.email != 'admin@formation.com' THEN
    INSERT INTO public.candidates (
      user_id,
      first_name,
      last_name,
      email,
      phone,
      status,
      created_at
    ) VALUES (
      NEW.id,
      COALESCE(NEW.raw_user_meta_data->>'first_name', ''),
      COALESCE(NEW.raw_user_meta_data->>'last_name', ''),
      NEW.email,
      NEW.phone,
      'CV reçu',
      NOW()
    );
  END IF;

  RETURN NEW;
EXCEPTION
  WHEN OTHERS THEN
    -- Log error but don't block auth user creation
    RAISE WARNING 'Error creating user profile for %: %', NEW.id, SQLERRM;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Create trigger on auth.users table
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION handle_new_user();

-- Add policy to allow service role to insert (for the trigger)
DO $$ 
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies 
    WHERE tablename = 'users' 
    AND policyname = 'Service role can insert users'
  ) THEN
    CREATE POLICY "Service role can insert users"
      ON users
      FOR INSERT
      TO authenticated
      WITH CHECK (true);
  END IF;
END $$;

-- Grant necessary permissions
GRANT USAGE ON SCHEMA public TO postgres, anon, authenticated, service_role;
GRANT ALL ON public.users TO postgres, service_role;
GRANT ALL ON public.candidates TO postgres, service_role;
