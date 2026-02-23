import 'jsr:@supabase/functions-js/edge-runtime.d.ts';
import { createClient } from 'npm:@supabase/supabase-js@2.57.4';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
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
    
    const supabaseAdmin = createClient(supabaseUrl, supabaseServiceKey);

    // Get authorization header
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      throw new Error('No authorization header');
    }

    // Verify user is admin
    const token = authHeader.replace('Bearer ', '');
    const { data: { user }, error: authError } = await supabaseAdmin.auth.getUser(token);
    
    if (authError || !user) {
      throw new Error('Unauthorized');
    }

    // Check if user is admin
    const { data: userProfile } = await supabaseAdmin
      .from('users')
      .select('role_system')
      .eq('id', user.id)
      .single();

    if (userProfile?.role_system !== 'Admin') {
      throw new Error('Only admins can run this function');
    }

    // Find auth users without profiles
    const { data: authUsers, error: authUsersError } = await supabaseAdmin.auth.admin.listUsers();
    
    if (authUsersError) throw authUsersError;

    const orphanedUsers = [];
    
    for (const authUser of authUsers.users) {
      const { data: profile } = await supabaseAdmin
        .from('users')
        .select('id')
        .eq('id', authUser.id)
        .maybeSingle();
      
      if (!profile) {
        orphanedUsers.push({
          id: authUser.id,
          email: authUser.email,
          created_at: authUser.created_at,
        });
      }
    }

    // Optionally delete orphaned users (if requested)
    const { delete_orphans } = await req.json().catch(() => ({ delete_orphans: false }));
    
    if (delete_orphans && orphanedUsers.length > 0) {
      const deletedUsers = [];
      
      for (const orphan of orphanedUsers) {
        try {
          const { error: deleteError } = await supabaseAdmin.auth.admin.deleteUser(orphan.id);
          if (!deleteError) {
            deletedUsers.push(orphan.email);
          }
        } catch (err) {
          console.error(`Failed to delete user ${orphan.email}:`, err);
        }
      }
      
      return new Response(
        JSON.stringify({
          message: 'Cleanup completed',
          orphaned_count: orphanedUsers.length,
          deleted_count: deletedUsers.length,
          deleted_users: deletedUsers,
        }),
        {
          headers: {
            ...corsHeaders,
            'Content-Type': 'application/json',
          },
        }
      );
    }

    return new Response(
      JSON.stringify({
        message: 'Orphaned users found',
        count: orphanedUsers.length,
        orphaned_users: orphanedUsers,
        hint: 'Send POST request with {"delete_orphans": true} to delete them',
      }),
      {
        headers: {
          ...corsHeaders,
          'Content-Type': 'application/json',
        },
      }
    );
  } catch (error: any) {
    console.error('Error:', error);
    return new Response(
      JSON.stringify({
        error: error.message || 'Internal server error',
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