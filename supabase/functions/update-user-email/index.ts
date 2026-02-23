import 'jsr:@supabase/functions-js/edge-runtime.d.ts';
import { createClient } from 'npm:@supabase/supabase-js@2.57.4';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Client-Info, Apikey',
};

interface UpdateEmailRequest {
  newEmail: string;
  newPassword?: string;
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
      throw new Error('No authorization header');
    }

    const token = authHeader.replace('Bearer ', '');
    const { data: { user }, error: authError } = await supabaseAdmin.auth.getUser(token);

    if (authError || !user) {
      throw new Error('Unauthorized');
    }

    const requestBody: UpdateEmailRequest = await req.json();
    const { newEmail, newPassword } = requestBody;

    if (!newEmail) {
      throw new Error('New email is required');
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(newEmail)) {
      throw new Error('Invalid email format');
    }

    const { data: existingUser } = await supabaseAdmin
      .from('users')
      .select('id')
      .eq('email', newEmail)
      .neq('id', user.id)
      .maybeSingle();

    if (existingUser) {
      throw new Error('Email already in use by another account');
    }

    const isInternalEmail = user.email?.includes('@internal.system');

    if (isInternalEmail && (!newPassword || newPassword.length < 6)) {
      throw new Error('A new password (minimum 6 characters) is required when setting your email for the first time');
    }

    const updateData: any = { email: newEmail };
    if (newPassword && newPassword.length >= 6) {
      updateData.password = newPassword;
    }

    const { error: updateError } = await supabaseAdmin.auth.admin.updateUserById(
      user.id,
      updateData
    );

    if (updateError) {
      console.error('Error updating email:', updateError);
      throw updateError;
    }

    const { error: dbUpdateError } = await supabaseAdmin
      .from('users')
      .update({ email: newEmail })
      .eq('id', user.id);

    if (dbUpdateError) {
      console.error('Error updating email in database:', dbUpdateError);
    }

    if (isInternalEmail) {
      const { error: credDeleteError } = await supabaseAdmin
        .from('user_credentials')
        .delete()
        .eq('user_id', user.id);

      if (credDeleteError) {
        console.error('Error deleting user credentials:', credDeleteError);
      } else {
        console.log('Deleted phone/username login credentials for user after email update');
      }
    }

    return new Response(
      JSON.stringify({
        success: true,
        message: 'Email updated successfully',
      }),
      {
        headers: {
          ...corsHeaders,
          'Content-Type': 'application/json',
        },
      }
    );
  } catch (error: any) {
    console.error('Error updating email:', error);

    return new Response(
      JSON.stringify({
        success: false,
        error: error.message || 'Failed to update email',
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
