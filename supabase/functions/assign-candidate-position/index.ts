import { createClient } from 'npm:@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Client-Info, Apikey',
};

interface AssignPositionRequest {
  candidateId: string;
  subRoleId: string;
  firstName: string;
  lastName: string;
}

function generateRandomNumber(length: number): string {
  let result = '';
  for (let i = 0; i < length; i++) {
    result += Math.floor(Math.random() * 10).toString();
  }
  return result;
}

function generateRandomPassword(length: number): string {
  const chars = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789!@#$%^&*';
  let password = '';
  for (let i = 0; i < length; i++) {
    password += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return password;
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, {
      status: 200,
      headers: corsHeaders,
    });
  }

  try {
    console.log('=== Starting assign-candidate-position function ===');

    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY')!;

    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      throw new Error('No authorization header');
    }

    const token = authHeader.replace('Bearer ', '');

    // Create client with anon key for user verification
    const supabaseClient = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader } }
    });

    // Verify the JWT token and get the user
    const { data: { user: requestingUser }, error: authError } = await supabaseClient.auth.getUser();

    if (authError) {
      console.error('Auth error:', authError);
      throw new Error(`Authentication failed: ${authError.message}`);
    }

    if (!requestingUser) {
      throw new Error('No user found from token');
    }

    console.log('Requesting user ID:', requestingUser.id);

    // Use service role key for admin operations
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    const { data: requestingUserData, error: userFetchError } = await supabase
      .from('users')
      .select('role_system')
      .eq('id', requestingUser.id)
      .maybeSingle();

    if (userFetchError) {
      console.error('User fetch error:', userFetchError);
      throw new Error(`Failed to fetch user data: ${userFetchError.message}`);
    }

    console.log('Requesting user role:', requestingUserData?.role_system);

    if (!requestingUserData || !['Admin', 'Manager'].includes(requestingUserData.role_system)) {
      throw new Error('Unauthorized: Only Admin or Manager can assign positions');
    }

    let requestBody: AssignPositionRequest;
    try {
      requestBody = await req.json();
      console.log('Request body:', requestBody);
    } catch (parseError) {
      console.error('Failed to parse request body:', parseError);
      throw new Error('Invalid request body: unable to parse JSON');
    }

    const { candidateId, subRoleId, firstName, lastName } = requestBody;

    if (!candidateId || !subRoleId || !firstName || !lastName) {
      throw new Error('Missing required fields');
    }

    const { data: subRoleData, error: subRoleFetchError } = await supabase
      .from('sub_roles')
      .select('id, name')
      .eq('id', subRoleId)
      .maybeSingle();

    if (subRoleFetchError) {
      console.error('Sub role fetch error:', subRoleFetchError);
      throw subRoleFetchError;
    }
    if (!subRoleData) throw new Error('Sub role not found');

    console.log('Found sub role:', subRoleData);

    let positionId: string | null = null;
    const { data: positionData, error: positionFetchError } = await supabase
      .from('positions')
      .select('id')
      .eq('name', subRoleData.name)
      .limit(1);

    if (positionFetchError) {
      console.error('Position fetch error:', positionFetchError);
    } else if (positionData && positionData.length > 0) {
      positionId = positionData[0].id;
      console.log('Found position:', positionId);
    } else {
      console.log('No matching position found for sub role:', subRoleData.name);
    }

    const username = generateRandomNumber(8);
    const password = generateRandomPassword(12);
    const internalEmail = `user${username}@internal.system`;

    console.log('Creating auth user...');
    const { data: authData, error: createError } = await supabase.auth.admin.createUser({
      email: internalEmail,
      password,
      email_confirm: true,
      user_metadata: {
        first_name: firstName,
        last_name: lastName
      }
    });

    if (createError) {
      console.error('Auth user creation error:', createError);
      throw new Error(`Failed to create auth user: ${createError.message}`);
    }
    if (!authData.user) throw new Error('No user returned from creation');

    const userId = authData.user.id;
    console.log('Auth user created with ID:', userId);

    console.log('Waiting for trigger to create user profile...');
    await new Promise(resolve => setTimeout(resolve, 2000));

    console.log('Checking if user profile exists...');
    const { data: existingUser, error: checkError } = await supabase
      .from('users')
      .select('id')
      .eq('id', userId)
      .maybeSingle();

    if (checkError) {
      console.error('Error checking user profile:', checkError);
      throw new Error(`Failed to check user profile: ${checkError.message}`);
    }

    if (!existingUser) {
      console.error('User profile not found after creation. Trigger may have failed.');
      throw new Error('User profile was not created by trigger. Please check database triggers.');
    }

    console.log('User profile exists, updating with role and sub_role...');
    const userUpdateData: any = {
      first_name: firstName,
      last_name: lastName,
      role_system: 'Participant',
      sub_role_id: subRoleId,
      user_status: 'TRAINEE'
    };

    if (positionId) {
      userUpdateData.assigned_position_id = positionId;
    }

    console.log('Updating user with data:', userUpdateData);
    const { error: profileError } = await supabase
      .from('users')
      .update(userUpdateData)
      .eq('id', userId);

    if (profileError) {
      console.error('Profile update error:', profileError);
      throw new Error(`Failed to update user profile: ${profileError.message}`);
    }
    console.log('User profile updated successfully');

    if (positionId) {
      console.log('Inserting user position assignment...');
      const { error: positionError } = await supabase
        .from('user_positions')
        .insert({
          user_id: userId,
          position_id: positionId,
          assigned_by: requestingUser.id
        });

      if (positionError) {
        console.error('User position insert error:', positionError);
      } else {
        console.log('User position assigned successfully');
      }
    }

    console.log('Checking for existing credentials...');
    const { data: existingCredentials } = await supabase
      .from('user_credentials')
      .select('id')
      .eq('candidate_id', candidateId)
      .maybeSingle();

    if (existingCredentials) {
      console.log('Updating existing credentials...');
      const { error: credentialsError } = await supabase
        .from('user_credentials')
        .update({
          user_id: userId,
          position_id: positionId,
          username,
          password_hash: password,
          password_plain: password
        })
        .eq('candidate_id', candidateId);

      if (credentialsError) {
        console.error('Credentials update error:', credentialsError);
        throw new Error(`Failed to update user credentials: ${credentialsError.message}`);
      }
      console.log('User credentials updated successfully');
    } else {
      console.log('Creating new user credentials...');
      const { error: credentialsError } = await supabase
        .from('user_credentials')
        .insert({
          user_id: userId,
          candidate_id: candidateId,
          position_id: positionId,
          username,
          password_hash: password,
          password_plain: password
        });

      if (credentialsError) {
        console.error('Credentials insert error:', credentialsError);
        throw new Error(`Failed to create user credentials: ${credentialsError.message}`);
      }
      console.log('User credentials created successfully');
    }

    console.log('Updating candidate with sub_role...');
    const { error: candidateError } = await supabase
      .from('candidates')
      .update({
        status: 'Recruté',
        sub_role_id: subRoleId,
        user_id: userId,
        assigned_position_id: positionId
      })
      .eq('id', candidateId);

    if (candidateError) {
      console.error('Candidate update error:', candidateError);
      throw new Error(`Failed to update candidate: ${candidateError.message}`);
    }
    console.log('Candidate updated successfully');
    console.log('=== Position assignment completed successfully ===');

    return new Response(
      JSON.stringify({
        success: true,
        userId,
        username,
        password,
        subRole: subRoleData.name,
        message: 'Position assigned successfully and user account created with credentials'
      }),
      {
        headers: {
          ...corsHeaders,
          'Content-Type': 'application/json',
        },
      }
    );
  } catch (error) {
    console.error('Error:', error);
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