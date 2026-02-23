import { createContext, useContext, useEffect, useState, ReactNode } from 'react';
import { supabase } from '../lib/supabase';
import { User, AuthState, UserRole } from '../types/auth';

const AuthContext = createContext<AuthState | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  // Créer le compte admin automatiquement au démarrage
  const ensureAdminExists = async () => {
    try {
      const apiUrl = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/create-admin`;
      const headers = {
        'Authorization': `Bearer ${import.meta.env.VITE_SUPABASE_ANON_KEY}`,
        'Content-Type': 'application/json',
      };

      await fetch(apiUrl, { method: 'POST', headers });
    } catch (error) {
      console.log('Error ensuring admin exists:', error);
    }
  };

  useEffect(() => {
    // Créer le compte admin au démarrage
    ensureAdminExists();

    supabase.auth.getSession().then(({ data: { session } }) => {
      (async () => {
        if (session?.user) {
          await loadUserProfile(session.user.id);
        } else {
          setLoading(false);
        }
      })();
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      (async () => {
        if (session?.user) {
          await loadUserProfile(session.user.id);
        } else {
          setUser(null);
          setLoading(false);
        }
      })();
    });

    return () => subscription.unsubscribe();
  }, []);

  const loadUserProfile = async (userId: string) => {
    try {
      const { data: userData, error: userError } = await supabase
        .from('users')
        .select(`
          *,
          company_roles:role_id (
            name
          )
        `)
        .eq('id', userId)
        .maybeSingle();

      if (userError) throw userError;

      if (userData) {
        const company_role_name = userData.company_roles?.name || null;
        const [userPermsResult, rolePermsResult] = await Promise.all([
          supabase
            .from('user_permissions')
            .select(`
              can_view,
              can_create,
              can_edit,
              can_delete,
              permissions (
                module_key,
                module_name,
                module_path
              )
            `)
            .eq('user_id', userId),
          supabase
            .from('role_permissions')
            .select(`
              can_view,
              can_create,
              can_edit,
              can_delete,
              permissions (
                module_key,
                module_name,
                module_path
              ),
              roles!inner (
                name
              )
            `)
            .eq('roles.name', userData.role_system),
        ]);

        if (userPermsResult.error) {
          console.error('Error loading user permissions:', userPermsResult.error);
        }
        if (rolePermsResult.error) {
          console.error('Error loading role permissions:', rolePermsResult.error);
        }

        const userPermsMap = new Map();
        (userPermsResult.data || []).forEach((p: any) => {
          userPermsMap.set(p.permissions.module_path, {
            module_key: p.permissions.module_key,
            module_name: p.permissions.module_name,
            module_path: p.permissions.module_path,
            can_view: p.can_view ?? false,
            can_create: p.can_create ?? false,
            can_edit: p.can_edit ?? false,
            can_delete: p.can_delete ?? false,
          });
        });

        (rolePermsResult.data || []).forEach((p: any) => {
          if (!userPermsMap.has(p.permissions.module_path)) {
            userPermsMap.set(p.permissions.module_path, {
              module_key: p.permissions.module_key,
              module_name: p.permissions.module_name,
              module_path: p.permissions.module_path,
              can_view: p.can_view ?? false,
              can_create: p.can_create ?? false,
              can_edit: p.can_edit ?? false,
              can_delete: p.can_delete ?? false,
            });
          }
        });

        const permissions = Array.from(userPermsMap.values());

        setUser({ ...userData, company_role_name, permissions });
      } else {
        setUser(null);
      }
    } catch (error) {
      console.error('Error loading user profile:', error);
    } finally {
      setLoading(false);
    }
  };

  const signUp = async (
    email: string,
    password: string,
    firstName: string,
    lastName: string,
    phone?: string
  ) => {
    try {
      const { data: authData, error: authError } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: {
            first_name: firstName,
            last_name: lastName,
          },
        },
      });

      if (authError) {
        if (authError.message.includes('already registered')) {
          throw new Error('Un compte existe déjà avec cet email. Veuillez vous connecter.');
        }
        throw authError;
      }

      if (!authData.user) {
        throw new Error('Erreur lors de la création du compte. Veuillez réessayer.');
      }

      let retries = 0;
      const maxRetries = 10;
      let profileLoaded = false;

      while (retries < maxRetries && !profileLoaded) {
        await new Promise((resolve) => setTimeout(resolve, 600 * (retries + 1)));

        try {
          const { data: profile, error: profileError } = await supabase
            .from('users')
            .select('*')
            .eq('id', authData.user.id)
            .maybeSingle();

          if (profile) {
            setUser(profile);
            profileLoaded = true;
            break;
          }

          if (profileError && profileError.code !== 'PGRST116') {
            console.error('Error loading profile:', profileError);
          }
        } catch (err) {
          console.error('Retry error:', err);
        }

        retries++;
      }

      if (!profileLoaded) {
        console.warn('Profile not loaded after retries, but auth user exists');
      }
    } catch (error: any) {
      console.error('Signup error:', error);
      throw error;
    } finally {
      setLoading(false);
    }
  };

  const signIn = async (email: string, password: string) => {
    const { error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (error) throw error;
  };

  const signInWithPhone = async (phoneOrUsername: string, password: string) => {
    try {
      const { data: credData, error: credError } = await supabase
        .from('user_credentials')
        .select('user_id')
        .eq('username', phoneOrUsername)
        .maybeSingle();

      if (credError || !credData) {
        throw new Error('Identifiants invalides');
      }

      const { data: userData, error: userError } = await supabase
        .from('users')
        .select('email')
        .eq('id', credData.user_id)
        .maybeSingle();

      if (userError || !userData) {
        throw new Error('Identifiants invalides');
      }

      const { error: authError } = await supabase.auth.signInWithPassword({
        email: userData.email,
        password,
      });

      if (authError) {
        throw new Error('Identifiants invalides');
      }
    } catch (error) {
      throw error;
    }
  };

  const signOut = async () => {
    try {
      await supabase.auth.signOut();
    } catch (error) {
      console.error('Error signing out:', error);
    } finally {
      setUser(null);
    }
  };

  const hasRole = (roles: UserRole[]): boolean => {
    if (!user) return false;
    return roles.includes(user.role_system as UserRole);
  };

  const hasPermission = (modulePath: string): boolean => {
    if (!user) return false;
    if (user.role_system === 'Admin') return true;
    if (!user.permissions || user.permissions.length === 0) return false;
    return user.permissions.some(p => p.module_path === modulePath && p.can_view);
  };

  const hasCreatePermission = (modulePath: string): boolean => {
    if (!user) return false;
    if (user.role_system === 'Admin') return true;
    if (!user.permissions || user.permissions.length === 0) return false;
    return user.permissions.some(p => p.module_path === modulePath && p.can_create);
  };

  const hasEditPermission = (modulePath: string): boolean => {
    if (!user) return false;
    if (user.role_system === 'Admin') return true;
    if (!user.permissions || user.permissions.length === 0) return false;
    return user.permissions.some(p => p.module_path === modulePath && p.can_edit);
  };

  const hasDeletePermission = (modulePath: string): boolean => {
    if (!user) return false;
    if (user.role_system === 'Admin') return true;
    if (!user.permissions || user.permissions.length === 0) return false;
    return user.permissions.some(p => p.module_path === modulePath && p.can_delete);
  };

  return (
    <AuthContext.Provider value={{
      user,
      loading,
      signUp,
      signIn,
      signInWithPhone,
      signOut,
      hasRole,
      hasPermission,
      hasCreatePermission,
      hasEditPermission,
      hasDeletePermission
    }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
