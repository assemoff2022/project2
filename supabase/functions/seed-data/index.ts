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

    const seedUsers = [
      {
        email: 'admin@admin.com',
        password: 'Admin@12345',
        first_name: 'Super',
        last_name: 'Admin',
        role_system: 'Admin',
        user_status: 'CONFIRMED'
      },
      {
        email: 'trainer1@demo.com',
        password: 'Trainer@12345',
        first_name: 'John',
        last_name: 'Trainer',
        role_system: 'Formateur',
        user_status: 'CONFIRMED'
      },
      {
        email: 'manager1@demo.com',
        password: 'Manager@12345',
        first_name: 'Sarah',
        last_name: 'Manager',
        role_system: 'Manager',
        user_status: 'CONFIRMED'
      },
      {
        email: 'recruiter1@demo.com',
        password: 'Recruit@12345',
        first_name: 'Mike',
        last_name: 'Recruiter',
        role_system: 'Manager',
        user_status: 'CONFIRMED'
      },
      {
        email: 'user1@demo.com',
        password: 'User@12345',
        first_name: 'Alice',
        last_name: 'User',
        role_system: 'Employé',
        user_status: 'TRAINEE'
      }
    ];

    const createdUsers = [];

    for (const userData of seedUsers) {
      const { data: existingUser } = await supabase
        .from('users')
        .select('id, email')
        .eq('email', userData.email)
        .maybeSingle();

      if (existingUser) {
        createdUsers.push({ ...existingUser, status: 'exists' });
        continue;
      }

      const { data: authData, error: signUpError } = await supabase.auth.admin.createUser({
        email: userData.email,
        password: userData.password,
        email_confirm: true,
      });

      if (signUpError) throw signUpError;
      if (!authData.user) throw new Error('No user returned');

      const { error: profileError } = await supabase.from('users').insert({
        id: authData.user.id,
        email: userData.email,
        first_name: userData.first_name,
        last_name: userData.last_name,
        role_system: userData.role_system,
        user_status: userData.user_status,
      });

      if (profileError) throw profileError;

      createdUsers.push({
        id: authData.user.id,
        email: userData.email,
        status: 'created'
      });
    }

    const { data: positions } = await supabase
      .from('positions')
      .select('id, name')
      .in('name', ['CLOSER', 'SETTER', 'COMMUNITY_MANAGER']);

    const positionsMap: Record<string, string> = {};
    positions?.forEach((p: any) => {
      positionsMap[p.name] = p.id;
    });

    const adminId = createdUsers.find(u => u.email === 'admin@admin.com')?.id;

    const { data: existingQuestions } = await supabase
      .from('question_bank')
      .select('id')
      .limit(1);

    let questionsCreated = 0;
    if (!existingQuestions || existingQuestions.length === 0) {
      const questions = [];
      for (let level = 1; level <= 5; level++) {
        for (let i = 1; i <= 5; i++) {
          questions.push({
            scope: 'GENERAL',
            level: level,
            content: {
              question: `Question témoin niveau ${level} - ${i}`,
              options: ['Option A', 'Option B', 'Option C', 'Option D'],
              correct_answer: 0,
              explanation: 'Ceci est une question placeholder'
            },
            is_active: true,
            created_by: adminId
          });
        }
      }

      const { data: insertedQuestions, error: questionsError } = await supabase
        .from('question_bank')
        .insert(questions)
        .select();

      if (questionsError) throw questionsError;
      questionsCreated = insertedQuestions?.length || 0;
    }

    const { data: existingTrainings } = await supabase
      .from('trainings')
      .select('id')
      .limit(1);

    let trainingsCreated = 0;
    if (!existingTrainings || existingTrainings.length === 0) {
      const trainings = [
        {
          title: 'Formation Générale - Introduction',
          description: 'Formation placeholder - contenu à ajouter',
          level: 'Débutant',
          duration_hours: 10,
          is_active: true,
          created_by: adminId
        },
        {
          title: 'Formation Générale - Avancé',
          description: 'Formation placeholder - contenu à ajouter',
          level: 'Avancé',
          duration_hours: 20,
          is_active: true,
          created_by: adminId
        }
      ];

      const { data: insertedTrainings, error: trainingsError } = await supabase
        .from('trainings')
        .insert(trainings)
        .select();

      if (trainingsError) throw trainingsError;
      trainingsCreated = insertedTrainings?.length || 0;
    }

    const { data: existingArticles } = await supabase
      .from('wiki_articles')
      .select('id')
      .limit(1);

    let articlesCreated = 0;
    if (!existingArticles || existingArticles.length === 0) {
      const articles = [];
      for (let i = 1; i <= 10; i++) {
        articles.push({
          title: `Article placeholder ${i}`,
          content: 'Contenu à ajouter par votre équipe',
          is_published: true,
          status: 'APPROVED',
          requires_confirmed_status: i > 5,
          created_by: adminId
        });
      }

      const { data: insertedArticles, error: articlesError } = await supabase
        .from('wiki_articles')
        .insert(articles)
        .select();

      if (articlesError) throw articlesError;
      articlesCreated = insertedArticles?.length || 0;
    }

    const { data: existingCandidates } = await supabase
      .from('candidates')
      .select('id')
      .limit(1);

    let candidatesCreated = 0;
    if (!existingCandidates || existingCandidates.length === 0) {
      const candidates = [];
      for (let i = 1; i <= 5; i++) {
        candidates.push({
          first_name: `Candidat${i}`,
          last_name: `Test${i}`,
          email: `candidat${i}@test.com`,
          phone: `+33600000${i}00`,
          status: 'nouveau',
          notes: 'Candidat de test'
        });
      }

      const { data: insertedCandidates, error: candidatesError } = await supabase
        .from('candidates')
        .insert(candidates)
        .select();

      if (candidatesError) throw candidatesError;
      candidatesCreated = insertedCandidates?.length || 0;
    }

    return new Response(
      JSON.stringify({
        success: true,
        message: 'Seed data created successfully',
        summary: {
          users: createdUsers,
          questions_created: questionsCreated,
          trainings_created: trainingsCreated,
          articles_created: articlesCreated,
          candidates_created: candidatesCreated
        }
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