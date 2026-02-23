import { createClient } from 'npm:@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Client-Info, Apikey',
};

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, {
      status: 200,
      headers: corsHeaders,
    });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    const ADMIN_EMAIL = 'admin@admin.com';
    const ADMIN_PASSWORD = 'Admin@12345';

    // Vérifier si l'utilisateur existe déjà dans la table users
    const { data: existingUser } = await supabase
      .from('users')
      .select('id, email, role_system')
      .eq('email', ADMIN_EMAIL)
      .maybeSingle();

    if (existingUser) {
      return new Response(
        JSON.stringify({
          success: true,
          message: 'Admin account already exists',
          user: existingUser,
        }),
        {
          headers: {
            ...corsHeaders,
            'Content-Type': 'application/json',
          },
        }
      );
    }

    // Créer le compte admin avec la clé service role
    const { data: authData, error: signUpError } = await supabase.auth.admin.createUser({
      email: ADMIN_EMAIL,
      password: ADMIN_PASSWORD,
      email_confirm: true,
    });

    if (signUpError) {
      throw signUpError;
    }

    if (!authData.user) {
      throw new Error('No user returned from signup');
    }

    // Créer le profil utilisateur
    const { error: profileError } = await supabase.from('users').insert({
      id: authData.user.id,
      email: ADMIN_EMAIL,
      first_name: 'Super',
      last_name: 'Admin',
      role_system: 'Admin',
    });

    if (profileError) {
      throw profileError;
    }

    return new Response(
      JSON.stringify({
        success: true,
        message: 'Admin account created successfully',
        user: {
          id: authData.user.id,
          email: ADMIN_EMAIL,
          role_system: 'Admin',
        },
      }),
      {
        headers: {
          ...corsHeaders,
          'Content-Type': 'application/json',
        },
      }
    );
  } catch (error) {
    return new Response(
      JSON.stringify({
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
      }),
      {
        status: 400,
        headers: {
          ...corsHeaders,
          'Content-Type': 'application/json',
        },
      }
    );
  }
});