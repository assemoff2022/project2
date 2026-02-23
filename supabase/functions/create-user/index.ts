import 'jsr:@supabase/functions-js/edge-runtime.d.ts';
import { createClient } from 'npm:@supabase/supabase-js@2.57.4';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Client-Info, Apikey',
};

interface CreateUserRequest {
  email: string;
  password: string;
  first_name: string;
  last_name: string;
  phone?: string;
  role_system: string;
  sub_role_id?: string | null;
}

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
    const supabaseAdmin = createClient(supabaseUrl, supabaseServiceKey);

    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      console.error('No authorization header provided');
      throw new Error('No authorization header');
    }

    const token = authHeader.replace('Bearer ', '');
    console.log('Verifying user token...');

    const { data: { user }, error: authError } = await supabaseAdmin.auth.getUser(token);

    if (authError) {
      console.error('Auth error:', authError);
      throw new Error(`Authentication failed: ${authError.message}`);
    }

    if (!user) {
      console.error('No user returned from token verification');
      throw new Error('Unauthorized: No user found');
    }

    console.log(`User authenticated: ${user.id}`);

    const { data: requestingUser } = await supabaseAdmin
      .from('users')
      .select('role_system')
      .eq('id', user.id)
      .single();

    if (!requestingUser) {
      throw new Error('User not found');
    }

    // Check if user has permission to create users
    // First get the permission ID for 'users' module
    const { data: usersPermission } = await supabaseAdmin
      .from('permissions')
      .select('id')
      .eq('module_key', 'users')
      .maybeSingle();

    let canCreateUsers = requestingUser.role_system === 'Admin';

    if (!canCreateUsers && usersPermission) {
      const { data: userPermissions } = await supabaseAdmin
        .from('user_permissions')
        .select('can_create')
        .eq('user_id', user.id)
        .eq('permission_id', usersPermission.id)
        .maybeSingle();

      canCreateUsers = userPermissions && userPermissions.can_create;
    }

    if (!canCreateUsers) {
      throw new Error('You do not have permission to create users');
    }

    const requestBody: CreateUserRequest = await req.json();

    if (!requestBody.email || !requestBody.password || !requestBody.first_name || !requestBody.last_name || !requestBody.role_system) {
      throw new Error('Missing required fields: email, password, first_name, last_name, role_system');
    }

    const { data: existingUser } = await supabaseAdmin
      .from('users')
      .select('id')
      .eq('email', requestBody.email)
      .maybeSingle();

    if (existingUser) {
      throw new Error('User with this email already exists');
    }

    const { data: authData, error: createError } = await supabaseAdmin.auth.admin.createUser({
      email: requestBody.email,
      password: requestBody.password,
      email_confirm: true,
      user_metadata: {
        first_name: requestBody.first_name,
        last_name: requestBody.last_name,
        phone: requestBody.phone || null,
      },
    });

    if (createError) {
      console.error('Auth creation error:', createError);
      throw createError;
    }

    if (!authData.user) {
      throw new Error('No user returned from creation');
    }

    console.log(`Auth user created: ${authData.user.id}, waiting for trigger to create profile...`);

    let retries = 0;
    const maxRetries = 20;
    let profileCreated = false;

    while (retries < maxRetries && !profileCreated) {
      if (retries > 0) {
        const delay = retries <= 3 ? 200 : (retries <= 10 ? 500 : 1000);
        console.log(`Retry ${retries}, waiting ${delay}ms...`);
        await new Promise((resolve) => setTimeout(resolve, delay));
      }

      const { data: profile, error: profileError } = await supabaseAdmin
        .from('users')
        .select('id, email, first_name, last_name, role_system')
        .eq('id', authData.user.id)
        .maybeSingle();

      if (profileError) {
        console.error(`Error checking profile (retry ${retries}):`, profileError);
      }

      if (profile) {
        console.log(`Profile found for ${authData.user.email}, updating role...`);

        if (requestBody.role_system !== 'Candidate') {
          const updateData: any = {
            role_system: requestBody.role_system,
            phone: requestBody.phone || null,
          };

          if (requestBody.role_system === 'Participant' || requestBody.role_system === 'Employé') {
            updateData.sub_role_id = requestBody.sub_role_id || null;
          }

          const { error: updateError } = await supabaseAdmin
            .from('users')
            .update(updateData)
            .eq('id', authData.user.id);

          if (updateError) {
            console.error('Error updating role:', updateError);
            throw new Error(`Failed to update user role: ${updateError.message}`);
          }
        } else if (requestBody.phone) {
          await supabaseAdmin
            .from('users')
            .update({
              phone: requestBody.phone || null,
            })
            .eq('id', authData.user.id);
        }

        const { data: updatedProfile } = await supabaseAdmin
          .from('users')
          .select('id, email, first_name, last_name, role_system, sub_role_id, phone')
          .eq('id', authData.user.id)
          .single();

        console.log(`User created successfully: ${updatedProfile.email}`);

        return new Response(
          JSON.stringify({
            success: true,
            message: 'User created successfully',
            user: updatedProfile,
          }),
          {
            headers: {
              ...corsHeaders,
              'Content-Type': 'application/json',
            },
          }
        );
      }

      retries++;
    }

    console.error(`Profile not created after ${maxRetries} retries for user ${authData.user.email}`);
    throw new Error(`Profile was not created by trigger after ${maxRetries} attempts. Please contact support.`);
  } catch (error: any) {
    console.error('Error creating user:', error);

    const errorMessage = error.message || 'Failed to create user';

    return new Response(
      JSON.stringify({
        success: false,
        error: errorMessage,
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