import { useState, useEffect } from 'react';
import { X, Check, Minus, Info } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useNotification } from '../../contexts/NotificationContext';

interface User {
  id: string;
  email: string;
  first_name: string;
  last_name: string;
  role_system: string;
}

interface Permission {
  id: string;
  module_key: string;
  module_name: string;
  module_path: string;
  description: string;
  description_view: string | null;
  description_create: string | null;
  description_edit: string | null;
  description_delete: string | null;
}

interface RolePermission {
  can_view: boolean;
  can_create: boolean;
  can_edit: boolean;
  can_delete: boolean;
}

interface UserPermission {
  permission_id: string;
  can_view: boolean | null;
  can_create: boolean | null;
  can_edit: boolean | null;
  can_delete: boolean | null;
}

interface PermissionManagementModalProps {
  user: User;
  onClose: () => void;
  onSuccess: () => void;
}

export function PermissionManagementModal({ user, onClose, onSuccess }: PermissionManagementModalProps) {
  const [permissions, setPermissions] = useState<Permission[]>([]);
  const [rolePermissions, setRolePermissions] = useState<Record<string, RolePermission>>({});
  const [userPermissions, setUserPermissions] = useState<Record<string, UserPermission>>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const { showNotification } = useNotification();

  useEffect(() => {
    loadPermissions();
  }, [user.id]);

  const loadPermissions = async () => {
    try {
      const [permissionsResult, roleResult, userResult] = await Promise.all([
        supabase.from('permissions').select('*').order('order_index'),
        supabase
          .from('role_permissions')
          .select('permission_id, can_view, can_create, can_edit, can_delete, roles!inner(name)')
          .eq('roles.name', user.role_system),
        supabase
          .from('user_permissions')
          .select('permission_id, can_view, can_create, can_edit, can_delete')
          .eq('user_id', user.id),
      ]);

      if (permissionsResult.error) throw permissionsResult.error;
      if (roleResult.error) throw roleResult.error;
      if (userResult.error) throw userResult.error;

      setPermissions(permissionsResult.data || []);

      const rolePermsMap: Record<string, RolePermission> = {};
      (roleResult.data || []).forEach((rp: any) => {
        rolePermsMap[rp.permission_id] = {
          can_view: rp.can_view,
          can_create: rp.can_create,
          can_edit: rp.can_edit,
          can_delete: rp.can_delete,
        };
      });
      setRolePermissions(rolePermsMap);

      const userPermsMap: Record<string, UserPermission> = {};
      (userResult.data || []).forEach((up) => {
        userPermsMap[up.permission_id] = up;
      });
      setUserPermissions(userPermsMap);
    } catch (error) {
      showNotification('error', 'Erreur lors du chargement des permissions');
      console.error('Error loading permissions:', error);
    } finally {
      setLoading(false);
    }
  };

  const getEffectiveValue = (permId: string, field: keyof RolePermission): boolean => {
    const userPerm = userPermissions[permId];
    if (userPerm && userPerm[field] !== null) {
      return userPerm[field] as boolean;
    }
    const rolePerm = rolePermissions[permId];
    return rolePerm ? rolePerm[field] : false;
  };

  const isOverridden = (permId: string, field: keyof RolePermission): boolean => {
    const userPerm = userPermissions[permId];
    return userPerm ? userPerm[field] !== null : false;
  };

  const togglePermission = (permId: string, field: keyof RolePermission) => {
    const currentEffective = getEffectiveValue(permId, field);
    const roleValue = rolePermissions[permId]?.[field] || false;

    setUserPermissions((prev) => {
      const current = prev[permId] || {
        permission_id: permId,
        can_view: null,
        can_create: null,
        can_edit: null,
        can_delete: null,
      };

      const newValue = !currentEffective;

      return {
        ...prev,
        [permId]: {
          ...current,
          [field]: newValue === roleValue ? null : newValue,
        },
      };
    });
  };

  const toggleAllPermissions = (permId: string) => {
    const allSelected =
      getEffectiveValue(permId, 'can_view') &&
      getEffectiveValue(permId, 'can_create') &&
      getEffectiveValue(permId, 'can_edit') &&
      getEffectiveValue(permId, 'can_delete');

    const rolePerms = rolePermissions[permId] || {
      can_view: false,
      can_create: false,
      can_edit: false,
      can_delete: false,
    };

    const newValue = !allSelected;

    setUserPermissions((prev) => {
      const current = prev[permId] || {
        permission_id: permId,
        can_view: null,
        can_create: null,
        can_edit: null,
        can_delete: null,
      };

      return {
        ...prev,
        [permId]: {
          ...current,
          can_view: newValue === rolePerms.can_view ? null : newValue,
          can_create: newValue === rolePerms.can_create ? null : newValue,
          can_edit: newValue === rolePerms.can_edit ? null : newValue,
          can_delete: newValue === rolePerms.can_delete ? null : newValue,
        },
      };
    });
  };

  const isAllSelected = (permId: string): boolean | 'indeterminate' => {
    const view = getEffectiveValue(permId, 'can_view');
    const create = getEffectiveValue(permId, 'can_create');
    const edit = getEffectiveValue(permId, 'can_edit');
    const del = getEffectiveValue(permId, 'can_delete');

    const selectedCount = [view, create, edit, del].filter(Boolean).length;

    if (selectedCount === 4) return true;
    if (selectedCount === 0) return false;
    return 'indeterminate';
  };

  const resetToRole = (permId: string) => {
    setUserPermissions((prev) => {
      const newPerms = { ...prev };
      delete newPerms[permId];
      return newPerms;
    });
  };

  const handleSave = async () => {
    setSaving(true);

    try {
      const { error: deleteError } = await supabase
        .from('user_permissions')
        .delete()
        .eq('user_id', user.id);

      if (deleteError) throw deleteError;

      const permsToInsert = Object.entries(userPermissions)
        .filter(([_, perm]) =>
          perm.can_view !== null ||
          perm.can_create !== null ||
          perm.can_edit !== null ||
          perm.can_delete !== null
        )
        .map(([permId, perm]) => ({
          user_id: user.id,
          permission_id: permId,
          can_view: perm.can_view,
          can_create: perm.can_create,
          can_edit: perm.can_edit,
          can_delete: perm.can_delete,
        }));

      if (permsToInsert.length > 0) {
        const { error: insertError } = await supabase
          .from('user_permissions')
          .insert(permsToInsert);

        if (insertError) throw insertError;
      }

      showNotification('success', 'Permissions mises à jour avec succès');
      onSuccess();
    } catch (error) {
      showNotification('error', 'Erreur lors de la sauvegarde des permissions');
      console.error('Error saving permissions:', error);
    } finally {
      setSaving(false);
    }
  };

  const PermissionIcon = ({ permId, field, description }: { permId: string; field: keyof RolePermission; description: string | null }) => {
    const isOverride = isOverridden(permId, field);
    const effectiveValue = getEffectiveValue(permId, field);

    const tooltip = description || (isOverride ? 'Permission personnalisée (cliquer pour réinitialiser)' : 'Permission du rôle');

    return (
      <button
        onClick={() => togglePermission(permId, field)}
        className={`p-2 rounded transition-colors ${
          effectiveValue
            ? isOverride
              ? 'bg-green-500 text-white hover:bg-green-600'
              : 'bg-gray-100 text-black hover:bg-gray-200'
            : 'bg-gray-100 text-gray-400 hover:bg-gray-200'
        }`}
        title={tooltip}
      >
        {effectiveValue ? <Check className="w-4 h-4" /> : <Minus className="w-4 h-4" />}
      </button>
    );
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-lg max-w-6xl w-full max-h-[90vh] overflow-hidden flex flex-col">
        <div className="p-6 border-b border-gray-200 flex items-center justify-between">
          <div>
            <h2 className="text-2xl font-bold text-gray-900">
              Gérer les permissions
            </h2>
            <p className="text-sm text-gray-600 mt-1">
              {user.first_name} {user.last_name} - {user.role_system}
            </p>
          </div>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 transition-colors"
          >
            <X className="w-6 h-6" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6">
          {loading ? (
            <div className="text-center py-12">
              <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-black mx-auto"></div>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="bg-gray-50 border border-gray-200 rounded-lg p-4 flex items-start gap-3">
                <Info className="w-5 h-5 text-black flex-shrink-0 mt-0.5" />
                <div className="text-sm text-gray-800">
                  <p className="font-medium mb-1">Légende :</p>
                  <ul className="list-disc list-inside space-y-1">
                    <li><span className="text-black">●</span> Permission héritée du rôle</li>
                    <li><span className="text-green-600">●</span> Permission personnalisée (prioritaire sur le rôle)</li>
                    <li>Cliquer pour basculer. Les valeurs identiques au rôle sont automatiquement réinitialisées.</li>
                  </ul>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-gray-200">
                  <thead className="bg-gray-50">
                    <tr>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Module
                      </th>
                      <th className="px-6 py-3 text-center text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Voir
                      </th>
                      <th className="px-6 py-3 text-center text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Créer
                      </th>
                      <th className="px-6 py-3 text-center text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Modifier
                      </th>
                      <th className="px-6 py-3 text-center text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Supprimer
                      </th>
                      <th className="px-6 py-3 text-center text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Tout sélectionner
                      </th>
                      <th className="px-6 py-3 text-center text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Actions
                      </th>
                    </tr>
                  </thead>
                  <tbody className="bg-white divide-y divide-gray-200">
                    {permissions.map((perm) => {
                      const hasOverride =
                        isOverridden(perm.id, 'can_view') ||
                        isOverridden(perm.id, 'can_create') ||
                        isOverridden(perm.id, 'can_edit') ||
                        isOverridden(perm.id, 'can_delete');

                      return (
                        <tr key={perm.id} className={hasOverride ? 'bg-green-50' : 'hover:bg-gray-50'}>
                          <td className="px-6 py-4">
                            <div className="text-sm font-medium text-gray-900">{perm.module_name}</div>
                            <div className="text-xs text-gray-500">{perm.description}</div>
                          </td>
                          <td className="px-6 py-4 text-center">
                            <div className="flex flex-col items-center gap-1">
                              <PermissionIcon permId={perm.id} field="can_view" description={perm.description_view} />
                              {perm.description_view && (
                                <div className="text-xs text-gray-500 text-center max-w-xs">{perm.description_view}</div>
                              )}
                            </div>
                          </td>
                          <td className="px-6 py-4 text-center">
                            <div className="flex flex-col items-center gap-1">
                              <PermissionIcon permId={perm.id} field="can_create" description={perm.description_create} />
                              {perm.description_create && (
                                <div className="text-xs text-gray-500 text-center max-w-xs">{perm.description_create}</div>
                              )}
                            </div>
                          </td>
                          <td className="px-6 py-4 text-center">
                            <div className="flex flex-col items-center gap-1">
                              <PermissionIcon permId={perm.id} field="can_edit" description={perm.description_edit} />
                              {perm.description_edit && (
                                <div className="text-xs text-gray-500 text-center max-w-xs">{perm.description_edit}</div>
                              )}
                            </div>
                          </td>
                          <td className="px-6 py-4 text-center">
                            <div className="flex flex-col items-center gap-1">
                              <PermissionIcon permId={perm.id} field="can_delete" description={perm.description_delete} />
                              {perm.description_delete && (
                                <div className="text-xs text-gray-500 text-center max-w-xs">{perm.description_delete}</div>
                              )}
                            </div>
                          </td>
                          <td className="px-6 py-4 text-center">
                            <input
                              type="checkbox"
                              checked={isAllSelected(perm.id) === true}
                              ref={(el) => {
                                if (el) {
                                  el.indeterminate = isAllSelected(perm.id) === 'indeterminate';
                                }
                              }}
                              onChange={() => toggleAllPermissions(perm.id)}
                              className="w-4 h-4 text-black border-gray-300 rounded focus:ring-black cursor-pointer"
                              title="Sélectionner/Désélectionner toutes les permissions"
                            />
                          </td>
                          <td className="px-6 py-4 text-center">
                            {hasOverride && (
                              <button
                                onClick={() => resetToRole(perm.id)}
                                className="text-xs text-black hover:text-gray-800 font-medium"
                              >
                                Réinitialiser
                              </button>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>

        <div className="p-6 border-t border-gray-200 flex justify-end gap-3">
          <button
            onClick={onClose}
            className="px-4 py-2 text-gray-700 hover:bg-gray-100 rounded-lg transition-colors"
          >
            Annuler
          </button>
          <button
            onClick={handleSave}
            disabled={saving}
            className="px-4 py-2 bg-black text-white rounded-lg hover:bg-gray-800 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {saving ? 'Enregistrement...' : 'Enregistrer'}
          </button>
        </div>
      </div>
    </div>
  );
}
