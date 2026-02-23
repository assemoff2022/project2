export type UserRole = 'Admin' | 'Manager' | 'Formateur' | 'Senior' | 'Employé' | 'Candidate';
export type UserStatus = 'CANDIDATE' | 'TRAINEE' | 'CONFIRMED';

export interface UserPermission {
  module_key: string;
  module_name: string;
  module_path: string;
  can_view: boolean;
  can_create: boolean;
  can_edit: boolean;
  can_delete: boolean;
}

export interface User {
  id: string;
  email: string;
  first_name: string;
  last_name: string;
  role_system: string;
  role_id: string | null;
  sub_role_id: string | null;
  company_role_name?: string | null;
  user_status: UserStatus;
  assigned_position_id: string | null;
  phone: string | null;
  avatar_url: string | null;
  created_at: string;
  updated_at: string;
  permissions?: UserPermission[];
}

export interface AuthState {
  user: User | null;
  loading: boolean;
  signUp: (email: string, password: string, firstName: string, lastName: string, phone?: string) => Promise<void>;
  signIn: (email: string, password: string) => Promise<void>;
  signInWithPhone: (phoneOrUsername: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
  hasRole: (roles: UserRole[]) => boolean;
  hasPermission: (modulePath: string) => boolean;
  hasCreatePermission: (modulePath: string) => boolean;
  hasEditPermission: (modulePath: string) => boolean;
  hasDeletePermission: (modulePath: string) => boolean;
}
