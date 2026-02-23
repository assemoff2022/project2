import { useState, useEffect } from 'react';
import { X, Check, Minus, Info, Plus, Trash2 } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useNotification } from '../../contexts/NotificationContext';
import { AddRoleModal } from './AddRoleModal';

interface Role {
  id: string;
  name: string;
  display_name: string;
  role_general: string | null;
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
  permission_id: string;
  can_view: boolean;
  can_create: boolean;
  can_edit: boolean;
  can_delete: boolean;
}

interface RolePermissionTemplateModalProps {
  roles: Role[];
  onClose: () => void;
  onRolesChanged?: () => void;
}

export function RolePermissionTemplateModal({ roles, onClose, onRolesChanged }: RolePermissionTemplateModalProps) {
  const [permissions, setPermissions] = useState<Permission[]>([]);
  const [currentRoles, setCurrentRoles] = useState<Role[]>(roles);
  const [selectedRole, setSelectedRole] = useState<Role | null>(roles[0] || null);
  const [rolePermissions, setRolePermissions] = useState<Record<string, RolePermission>>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [showAddRoleModal, setShowAddRoleModal] = useState(false);
  const { showNotification } = useNotification();

  const PROTECTED_ROLES = ['Admin'];

  useEffect(() => {
    loadPermissions();
  }, []);

  useEffect(() => {
    if (selectedRole) {
      loadRolePermissions();
    }
  }, [selectedRole]);

  const loadPermissions = async () => {
    try {
      const { data, error } = await supabase
        .from('permissions')
        .select('*')
        .order('order_index');

      if (error) throw error;
      setPermissions(data || []);
    } catch (error) {
      showNotification('error', 'Erreur lors du chargement des permissions');
      console.error('Error loading permissions:', error);
    } finally {
      setLoading(false);
    }
  };

  const loadRoles = async () => {
    try {
      const { data, error } = await supabase
        .from('roles')
        .select('*')
        .order('display_name', { ascending: true });

      if (error) throw error;
      setCurrentRoles(data || []);

      if (!selectedRole || !data.some(r => r.id === selectedRole.id)) {
        setSelectedRole(data[0] || null);
      }

      if (onRolesChanged) {
        onRolesChanged();
      }
    } catch (error) {
      showNotification('error', 'Erreur lors du chargement des rôles');
      console.error('Error loading roles:', error);
    }
  };

  const handleDeleteRole = async (role: Role) => {
    if (PROTECTED_ROLES.includes(role.name)) {
      showNotification('error', 'Ce rôle système ne peut pas être supprimé');
      return;
    }

    if (!confirm(`Êtes-vous sûr de vouloir supprimer le rôle "${role.display_name}" ?\n\nCette action supprimera également toutes les permissions associées et pourrait affecter les utilisateurs ayant ce rôle.`)) {
      return;
    }

    try {
      const { error } = await supabase
        .from('roles')
        .delete()
        .eq('id', role.id);

      if (error) throw error;

      showNotification('success', 'Rôle supprimé avec succès');
      await loadRoles();
    } catch (error: any) {
      showNotification('error', error.message || 'Erreur lors de la suppression du rôle');
      console.error('Error deleting role:', error);
    }
  };

  const loadRolePermissions = async () => {
    if (!selectedRole) return;

    try {
      const { data, error } = await supabase
        .from('role_permissions')
        .select('permission_id, can_view, can_create, can_edit, can_delete')
        .eq('role_id', selectedRole.id);

      if (error) throw error;

      const permsMap: Record<string, RolePermission> = {};
      (data || []).forEach((rp) => {
        permsMap[rp.permission_id] = rp;
      });
      setRolePermissions(permsMap);
    } catch (error) {
      showNotification('error', 'Erreur lors du chargement des permissions du rôle');
      console.error('Error loading role permissions:', error);
    }
  };

  const getValue = (permId: string, field: keyof Omit<RolePermission, 'permission_id'>): boolean => {
    const rolePerm = rolePermissions[permId];
    return rolePerm ? rolePerm[field] : false;
  };

  const togglePermission = (permId: string, field: keyof Omit<RolePermission, 'permission_id'>) => {
    setRolePermissions((prev) => {
      const current = prev[permId] || {
        permission_id: permId,
        can_view: false,
        can_create: false,
        can_edit: false,
        can_delete: false,
      };

      return {
        ...prev,
        [permId]: {
          ...current,
          [field]: !current[field],
        },
      };
    });
  };

  const toggleAllPermissions = (permId: string) => {
    const allSelected =
      getValue(permId, 'can_view') &&
      getValue(permId, 'can_create') &&
      getValue(permId, 'can_edit') &&
      getValue(permId, 'can_delete');

    setRolePermissions((prev) => {
      const current = prev[permId] || {
        permission_id: permId,
        can_view: false,
        can_create: false,
        can_edit: false,
        can_delete: false,
      };

      return {
        ...prev,
        [permId]: {
          ...current,
          can_view: !allSelected,
          can_create: !allSelected,
          can_edit: !allSelected,
          can_delete: !allSelected,
        },
      };
    });
  };

  const isAllSelected = (permId: string): boolean | 'indeterminate' => {
    const view = getValue(permId, 'can_view');
    const create = getValue(permId, 'can_create');
    const edit = getValue(permId, 'can_edit');
    const del = getValue(permId, 'can_delete');

    const selectedCount = [view, create, edit, del].filter(Boolean).length;

    if (selectedCount === 4) return true;
    if (selectedCount === 0) return false;
    return 'indeterminate';
  };

  const handleSave = async () => {
    if (!selectedRole) return;

    setSaving(true);

    try {
      const { error: deleteError } = await supabase
        .from('role_permissions')
        .delete()
        .eq('role_id', selectedRole.id);

      if (deleteError) throw deleteError;

      const permsToInsert = Object.values(rolePermissions).map((perm) => ({
        role_id: selectedRole.id,
        permission_id: perm.permission_id,
        can_view: perm.can_view,
        can_create: perm.can_create,
        can_edit: perm.can_edit,
        can_delete: perm.can_delete,
      }));

      if (permsToInsert.length > 0) {
        const { error: insertError } = await supabase
          .from('role_permissions')
          .insert(permsToInsert);

        if (insertError) throw insertError;
      }

      showNotification('success', `Permissions du rôle ${selectedRole.display_name} mises à jour`);
    } catch (error) {
      showNotification('error', 'Erreur lors de la sauvegarde des permissions');
      console.error('Error saving role permissions:', error);
    } finally {
      setSaving(false);
    }
  };

  const PermissionIcon = ({ permId, field, description }: { permId: string; field: keyof Omit<RolePermission, 'permission_id'>; description: string | null }) => {
    const value = getValue(permId, field);

    return (
      <button
        onClick={() => togglePermission(permId, field)}
        className={`p-2 rounded transition-colors ${
          value
            ? 'bg-black text-white hover:bg-gray-800'
            : 'bg-gray-100 text-gray-400 hover:bg-gray-200'
        }`}
        title={description || undefined}
      >
        {value ? <Check className="w-4 h-4" /> : <Minus className="w-4 h-4" />}
      </button>
    );
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-lg max-w-6xl w-full max-h-[90vh] overflow-hidden flex flex-col">
        <div className="p-6 border-b border-gray-200 flex items-center justify-between">
          <div>
            <h2 className="text-2xl font-bold text-gray-900">
              Permissions par défaut des rôles
            </h2>
            <p className="text-sm text-gray-600 mt-1">
              Configurer les permissions par défaut appliquées lors de l'attribution d'un rôle
            </p>
          </div>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 transition-colors"
          >
            <X className="w-6 h-6" />
          </button>
        </div>

        <div className="p-6 border-b border-gray-200">
          <div className="flex items-center justify-between mb-3">
            <label className="block text-sm font-medium text-gray-700">
              Sélectionner un rôle
            </label>
            <button
              onClick={() => setShowAddRoleModal(true)}
              className="flex items-center gap-2 px-3 py-1.5 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors text-sm"
            >
              <Plus className="w-4 h-4" />
              Ajouter un rôle
            </button>
          </div>
          <div className="flex flex-wrap gap-2">
            {currentRoles.map((role) => (
              <div
                key={role.id}
                className={`flex items-center gap-1 rounded-lg transition-colors ${
                  selectedRole?.id === role.id
                    ? 'bg-black text-white'
                    : 'bg-gray-100 text-gray-700'
                }`}
              >
                <button
                  onClick={() => setSelectedRole(role)}
                  className="px-4 py-2 hover:opacity-80 transition-opacity"
                >
                  {role.display_name}
                </button>
                {!PROTECTED_ROLES.includes(role.name) && (
                  <button
                    onClick={() => handleDeleteRole(role)}
                    className="px-2 py-2 hover:bg-red-500 hover:text-white rounded-r-lg transition-colors"
                    title="Supprimer ce rôle"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            ))}
          </div>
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
                  <p className="font-medium mb-1">Information :</p>
                  <p>
                    Ces permissions sont appliquées automatiquement aux utilisateurs ayant le rôle{' '}
                    <strong>{selectedRole?.display_name}</strong>. Les permissions individuelles peuvent toujours
                    être personnalisées par utilisateur.
                  </p>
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
                    </tr>
                  </thead>
                  <tbody className="bg-white divide-y divide-gray-200">
                    {permissions.map((perm) => (
                      <tr key={perm.id} className="hover:bg-gray-50">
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
                      </tr>
                    ))}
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
            Fermer
          </button>
          <button
            onClick={handleSave}
            disabled={saving || !selectedRole}
            className="px-4 py-2 bg-black text-white rounded-lg hover:bg-gray-800 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {saving ? 'Enregistrement...' : 'Enregistrer'}
          </button>
        </div>
      </div>

      {showAddRoleModal && (
        <AddRoleModal
          onClose={() => setShowAddRoleModal(false)}
          onSuccess={() => {
            setShowAddRoleModal(false);
            loadRoles();
          }}
          existingRoles={currentRoles.map(r => ({ name: r.name }))}
        />
      )}
    </div>
  );
}
