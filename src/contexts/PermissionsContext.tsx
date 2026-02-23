import { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from './AuthContext';

export interface Permission {
  module_key: string;
  module_name: string;
  can_view: boolean;
  can_create: boolean;
  can_edit: boolean;
  can_delete: boolean;
}

interface PermissionsContextType {
  permissions: Permission[];
  loading: boolean;
  hasPermission: (moduleKey: string, action: 'view' | 'create' | 'edit' | 'delete') => boolean;
  canView: (moduleKey: string) => boolean;
  canCreate: (moduleKey: string) => boolean;
  canEdit: (moduleKey: string) => boolean;
  canDelete: (moduleKey: string) => boolean;
  refreshPermissions: () => Promise<void>;
}

const PermissionsContext = createContext<PermissionsContextType | undefined>(undefined);

export function PermissionsProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const [permissions, setPermissions] = useState<Permission[]>([]);
  const [loading, setLoading] = useState(true);

  const loadPermissions = async () => {
    if (!user) {
      console.log('[PermissionsContext] No user, clearing permissions');
      setPermissions([]);
      setLoading(false);
      return;
    }

    try {
      setLoading(true);
      console.log('[PermissionsContext] Loading permissions for user:', user.id, user.email);

      // Get user permissions with permission details
      const { data: userPerms, error: permsError } = await supabase
        .from('user_permissions')
        .select('permission_id, can_view, can_create, can_edit, can_delete')
        .eq('user_id', user.id);

      console.log('[PermissionsContext] User permissions query result:', {
        userPerms,
        permsError,
        count: userPerms?.length
      });

      if (permsError) {
        console.error('[PermissionsContext] Error fetching user_permissions:', permsError);
        throw permsError;
      }

      if (!userPerms || userPerms.length === 0) {
        console.warn('[PermissionsContext] No permissions found for user:', user.email);
        setPermissions([]);
        setLoading(false);
        return;
      }

      // Get permission details separately to avoid RLS issues with joins
      const permissionIds = userPerms.map(p => p.permission_id);
      console.log('[PermissionsContext] Fetching details for permission IDs:', permissionIds);

      const { data: permissionDetails, error: detailsError } = await supabase
        .from('permissions')
        .select('id, module_key, module_name')
        .in('id', permissionIds);

      console.log('[PermissionsContext] Permission details query result:', {
        permissionDetails,
        detailsError,
        count: permissionDetails?.length
      });

      if (detailsError) {
        console.error('[PermissionsContext] Error fetching permissions:', detailsError);
        throw detailsError;
      }

      // Merge the data
      const formattedPermissions: Permission[] = userPerms
        .map((perm: any) => {
          const details = permissionDetails?.find(d => d.id === perm.permission_id);
          if (!details) {
            console.warn('[PermissionsContext] No details found for permission_id:', perm.permission_id);
            return null;
          }

          return {
            module_key: details.module_key,
            module_name: details.module_name,
            can_view: perm.can_view,
            can_create: perm.can_create,
            can_edit: perm.can_edit,
            can_delete: perm.can_delete,
          };
        })
        .filter((p): p is Permission => p !== null);

      console.log('[PermissionsContext] Formatted permissions:', formattedPermissions);
      console.log('[PermissionsContext] Can view users?', formattedPermissions.find(p => p.module_key === 'users'));

      setPermissions(formattedPermissions);
      setLoading(false);
      console.log('[PermissionsContext] Loading complete, loading set to false');
    } catch (error) {
      console.error('[PermissionsContext] Error loading permissions:', error);
      setPermissions([]);
      setLoading(false);
      console.log('[PermissionsContext] Error occurred, loading set to false');
    }
  };

  useEffect(() => {
    if (user) {
      loadPermissions();
    } else {
      console.log('[PermissionsContext] No user in useEffect, clearing permissions');
      setPermissions([]);
      setLoading(false);
    }
  }, [user?.id]);

  const hasPermission = (moduleKey: string, action: 'view' | 'create' | 'edit' | 'delete'): boolean => {
    const permission = permissions.find(p => p.module_key === moduleKey);
    if (!permission) return false;

    switch (action) {
      case 'view':
        return permission.can_view;
      case 'create':
        return permission.can_create;
      case 'edit':
        return permission.can_edit;
      case 'delete':
        return permission.can_delete;
      default:
        return false;
    }
  };

  const canView = (moduleKey: string) => hasPermission(moduleKey, 'view');
  const canCreate = (moduleKey: string) => hasPermission(moduleKey, 'create');
  const canEdit = (moduleKey: string) => hasPermission(moduleKey, 'edit');
  const canDelete = (moduleKey: string) => hasPermission(moduleKey, 'delete');

  return (
    <PermissionsContext.Provider
      value={{
        permissions,
        loading,
        hasPermission,
        canView,
        canCreate,
        canEdit,
        canDelete,
        refreshPermissions: loadPermissions,
      }}
    >
      {children}
    </PermissionsContext.Provider>
  );
}

export function usePermissions() {
  const context = useContext(PermissionsContext);
  if (context === undefined) {
    throw new Error('usePermissions must be used within a PermissionsProvider');
  }
  return context;
}
