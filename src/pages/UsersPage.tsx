import { useState, useEffect } from 'react';
import { Users as UsersIcon, Plus, Pencil, Trash2, Shield, Search, Filter, Archive, Ban, RotateCcw } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useNotification } from '../contexts/NotificationContext';
import { usePermissions } from '../contexts/PermissionsContext';
import { AddEditUserModal } from '../components/users/AddEditUserModal';
import { PermissionManagementModal } from '../components/users/PermissionManagementModal';
import { RolePermissionTemplateModal } from '../components/users/RolePermissionTemplateModal';
import { SubRolesModal } from '../components/users/SubRolesModal';

interface User {
  id: string;
  email: string;
  first_name: string;
  last_name: string;
  role_system: string;
  phone?: string;
  created_at: string;
}

interface Role {
  id: string;
  name: string;
  display_name: string;
  role_general: string | null;
}

interface ArchivedCV {
  id: string;
  first_name: string | null;
  last_name: string | null;
  phone_number: string | null;
  archived_at: string;
  archived_reason: string | null;
}

interface ArchivedCandidate {
  id: string;
  first_name: string;
  last_name: string;
  email: string;
  archived_at: string;
  archived_reason: string | null;
}

function ArchivedBlacklistedSection({ type, onClose }: { type: 'ARCHIVED' | 'BLACKLISTED', onClose: () => void }) {
  const [cvs, setCvs] = useState<ArchivedCV[]>([]);
  const [candidates, setCandidates] = useState<ArchivedCandidate[]>([]);
  const [loading, setLoading] = useState(true);
  const { showNotification } = useNotification();

  useEffect(() => {
    loadData();
  }, [type]);

  const loadData = async () => {
    setLoading(true);
    try {
      const [{ data: cvsData }, { data: candidatesData }] = await Promise.all([
        supabase.from('cv_files').select('*').eq('archive_status', type),
        supabase.from('candidates').select('*').eq('archive_status', type)
      ]);

      setCvs(cvsData || []);
      setCandidates(candidatesData || []);
    } catch (error) {
      console.error('Error loading archived/blacklisted data:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleRestoreCV = async (cvId: string) => {
    try {
      const { error } = await supabase
        .from('cv_files')
        .update({ archive_status: null, archived_at: null, archived_reason: null })
        .eq('id', cvId);

      if (error) throw error;

      showNotification('success', 'CV restauré');
      loadData();
    } catch (error) {
      console.error('Error restoring CV:', error);
      showNotification('error', 'Erreur lors de la restauration');
    }
  };

  const handleDeleteCV = async (cvId: string) => {
    if (!confirm('Êtes-vous sûr de vouloir supprimer définitivement ce CV ?')) return;

    try {
      const { error } = await supabase
        .from('cv_files')
        .delete()
        .eq('id', cvId);

      if (error) throw error;

      showNotification('success', 'CV supprimé');
      loadData();
    } catch (error) {
      console.error('Error deleting CV:', error);
      showNotification('error', 'Erreur lors de la suppression');
    }
  };

  const handleEditCV = async (cv: ArchivedCV) => {
    const newReason = prompt('Raison de l\'archivage/mise en liste noire:', cv.archived_reason || '');
    if (newReason === null) return;

    try {
      const { error } = await supabase
        .from('cv_files')
        .update({ archived_reason: newReason })
        .eq('id', cv.id);

      if (error) throw error;

      showNotification('success', 'Raison mise à jour');
      loadData();
    } catch (error) {
      console.error('Error updating CV:', error);
      showNotification('error', 'Erreur lors de la mise à jour');
    }
  };

  const handleRestoreCandidate = async (candidateId: string) => {
    try {
      const { error } = await supabase
        .from('candidates')
        .update({ archive_status: null, archived_at: null, archived_reason: null })
        .eq('id', candidateId);

      if (error) throw error;

      showNotification('success', 'Candidat restauré');
      loadData();
    } catch (error) {
      console.error('Error restoring candidate:', error);
      showNotification('error', 'Erreur lors de la restauration');
    }
  };

  const handleDeleteCandidate = async (candidateId: string) => {
    if (!confirm('Êtes-vous sûr de vouloir supprimer définitivement ce candidat ?')) return;

    try {
      const { error } = await supabase
        .from('candidates')
        .delete()
        .eq('id', candidateId);

      if (error) throw error;

      showNotification('success', 'Candidat supprimé');
      loadData();
    } catch (error) {
      console.error('Error deleting candidate:', error);
      showNotification('error', 'Erreur lors de la suppression');
    }
  };

  const handleEditCandidate = async (candidate: ArchivedCandidate) => {
    const newReason = prompt('Raison de l\'archivage/mise en liste noire:', candidate.archived_reason || '');
    if (newReason === null) return;

    try {
      const { error } = await supabase
        .from('candidates')
        .update({ archived_reason: newReason })
        .eq('id', candidate.id);

      if (error) throw error;

      showNotification('success', 'Raison mise à jour');
      loadData();
    } catch (error) {
      console.error('Error updating candidate:', error);
      showNotification('error', 'Erreur lors de la mise à jour');
    }
  };

  return (
    <div className="bg-white rounded-lg shadow p-6">
      <div className="flex items-center justify-between mb-6">
        <h2 className="text-2xl font-bold text-gray-900">
          {type === 'ARCHIVED' ? 'Archives' : 'Liste noire'}
        </h2>
        <button
          onClick={onClose}
          className="text-gray-500 hover:text-gray-700"
        >
          ✕
        </button>
      </div>

      {loading ? (
        <div className="text-center py-12">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div>
            <h3 className="text-lg font-semibold text-gray-900 mb-4">CVs ({cvs.length})</h3>
            <div className="space-y-3">
              {cvs.length === 0 ? (
                <p className="text-gray-500 text-center py-8">Aucun CV</p>
              ) : (
                cvs.map((cv) => (
                  <div key={cv.id} className="border border-gray-200 rounded-lg p-4">
                    <div className="flex items-start justify-between">
                      <div className="flex-1">
                        <div className="font-medium text-gray-900">
                          {cv.first_name && cv.last_name
                            ? `${cv.first_name} ${cv.last_name}`
                            : 'CV sans nom'}
                        </div>
                        {cv.phone_number && (
                          <div className="text-sm text-gray-600">{cv.phone_number}</div>
                        )}
                        {cv.archived_reason && (
                          <div className="mt-2 text-sm text-gray-500 italic">
                            {cv.archived_reason}
                          </div>
                        )}
                        <div className="mt-2 text-xs text-gray-400">
                          {new Date(cv.archived_at).toLocaleDateString('fr-FR')}
                        </div>
                      </div>
                      <div className="flex items-center gap-1 ml-2">
                        <button
                          onClick={() => handleRestoreCV(cv.id)}
                          className="p-2 text-green-600 hover:text-green-900 hover:bg-green-50 rounded transition-colors"
                          title="Restaurer"
                        >
                          <RotateCcw className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => handleEditCV(cv)}
                          className="p-2 text-black hover:text-gray-700 hover:bg-gray-100 rounded transition-colors"
                          title="Modifier"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => handleDeleteCV(cv.id)}
                          className="p-2 text-red-600 hover:text-red-900 hover:bg-red-50 rounded transition-colors"
                          title="Supprimer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          <div>
            <h3 className="text-lg font-semibold text-gray-900 mb-4">Candidats ({candidates.length})</h3>
            <div className="space-y-3">
              {candidates.length === 0 ? (
                <p className="text-gray-500 text-center py-8">Aucun candidat</p>
              ) : (
                candidates.map((candidate) => (
                  <div key={candidate.id} className="border border-gray-200 rounded-lg p-4">
                    <div className="flex items-start justify-between">
                      <div className="flex-1">
                        <div className="font-medium text-gray-900">
                          {candidate.first_name} {candidate.last_name}
                        </div>
                        <div className="text-sm text-gray-600">{candidate.email}</div>
                        {candidate.archived_reason && (
                          <div className="mt-2 text-sm text-gray-500 italic">
                            {candidate.archived_reason}
                          </div>
                        )}
                        <div className="mt-2 text-xs text-gray-400">
                          {new Date(candidate.archived_at).toLocaleDateString('fr-FR')}
                        </div>
                      </div>
                      <div className="flex items-center gap-1 ml-2">
                        <button
                          onClick={() => handleRestoreCandidate(candidate.id)}
                          className="p-2 text-green-600 hover:text-green-900 hover:bg-green-50 rounded transition-colors"
                          title="Restaurer"
                        >
                          <RotateCcw className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => handleEditCandidate(candidate)}
                          className="p-2 text-black hover:text-gray-700 hover:bg-gray-100 rounded transition-colors"
                          title="Modifier"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => handleDeleteCandidate(candidate.id)}
                          className="p-2 text-red-600 hover:text-red-900 hover:bg-red-50 rounded transition-colors"
                          title="Supprimer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export function UsersPage() {
  const [users, setUsers] = useState<User[]>([]);
  const [roles, setRoles] = useState<Role[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [roleFilter, setRoleFilter] = useState<string>('all');
  const [showAddEditModal, setShowAddEditModal] = useState(false);
  const [showPermissionModal, setShowPermissionModal] = useState(false);
  const [showRoleTemplateModal, setShowRoleTemplateModal] = useState(false);
  const [showSubRolesModal, setShowSubRolesModal] = useState(false);
  const [selectedUser, setSelectedUser] = useState<User | null>(null);
  const [showArchived, setShowArchived] = useState(false);
  const [showBlacklisted, setShowBlacklisted] = useState(false);
  const { showNotification } = useNotification();
  const { canView, canCreate, canEdit, canDelete, loading: permissionsLoading } = usePermissions();

  useEffect(() => {
    console.log('[UsersPage] useEffect - permissionsLoading:', permissionsLoading);
    console.log('[UsersPage] canView users:', canView('users'));

    if (!permissionsLoading) {
      console.log('[UsersPage] Permissions loaded, loading data...');
      loadUsers();
      loadRoles();
    }
  }, [permissionsLoading]);

  const loadUsers = async () => {
    try {
      console.log('[UsersPage] Loading users...');
      const { data, error } = await supabase
        .from('users')
        .select('*')
        .order('created_at', { ascending: false });

      console.log('[UsersPage] Users query result:', { data, error, count: data?.length });

      if (error) {
        console.error('[UsersPage] Error loading users:', error);
        throw error;
      }

      setUsers(data || []);
      console.log('[UsersPage] Users state updated with', data?.length || 0, 'users');
    } catch (error) {
      showNotification('error', 'Erreur lors du chargement des utilisateurs');
      console.error('[UsersPage] Exception in loadUsers:', error);
    } finally {
      setLoading(false);
      console.log('[UsersPage] Loading complete');
    }
  };

  const loadRoles = async () => {
    try {
      const { data, error } = await supabase
        .from('roles')
        .select('*')
        .order('display_name', { ascending: true });

      if (error) throw error;
      setRoles(data || []);
    } catch (error) {
      console.error('Error loading roles:', error);
    }
  };

  const handleDeleteUser = async (userId: string) => {
    if (!confirm('Êtes-vous sûr de vouloir supprimer cet utilisateur ?')) {
      return;
    }

    try {
      const { error } = await supabase
        .from('users')
        .delete()
        .eq('id', userId);

      if (error) throw error;

      showNotification('success', 'Utilisateur supprimé avec succès');
      loadUsers();
    } catch (error) {
      showNotification('error', 'Erreur lors de la suppression de l\'utilisateur');
      console.error('Error deleting user:', error);
    }
  };

  const handleEditUser = (user: User) => {
    setSelectedUser(user);
    setShowAddEditModal(true);
  };

  const handleManagePermissions = (user: User) => {
    setSelectedUser(user);
    setShowPermissionModal(true);
  };

  const filteredUsers = users.filter((user) => {
    const matchesSearch =
      user.first_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      user.last_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      user.email?.toLowerCase().includes(searchTerm.toLowerCase());

    const matchesRole = roleFilter === 'all' || user.role_system === roleFilter;

    return matchesSearch && matchesRole;
  });

  console.log('[UsersPage] Render state:', {
    usersCount: users.length,
    filteredUsersCount: filteredUsers.length,
    loading,
    permissionsLoading,
    canViewUsers: canView('users')
  });

  if (permissionsLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-black"></div>
      </div>
    );
  }

  if (!canView('users')) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-center">
          <UsersIcon className="w-16 h-16 text-gray-400 mx-auto mb-4" />
          <h2 className="text-2xl font-bold text-gray-900 mb-2">Accès refusé</h2>
          <p className="text-gray-600">Vous n'avez pas la permission d'accéder à cette page.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
        <div className="flex flex-col sm:flex-row items-start gap-4">
          <div>
            <h1 className="text-2xl md:text-3xl font-bold text-gray-900">Gestion des utilisateurs</h1>
            <p className="text-gray-600 mt-1 text-sm md:text-base">
              Gérer les utilisateurs, rôles et permissions
            </p>
          </div>

          <div className="flex flex-row sm:flex-col gap-2">
            <button
              onClick={() => {
                setShowArchived(!showArchived);
                setShowBlacklisted(false);
              }}
              className={`px-3 py-1.5 rounded-lg transition-all flex items-center gap-1.5 text-xs sm:text-sm ${
                showArchived
                  ? 'bg-gray-600 text-white'
                  : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
              }`}
              title="Archives"
            >
              <Archive className="w-4 h-4" />
              <span className="font-medium">Archives</span>
            </button>
            <button
              onClick={() => {
                setShowBlacklisted(!showBlacklisted);
                setShowArchived(false);
              }}
              className={`px-3 py-1.5 rounded-lg transition-all flex items-center gap-1.5 text-xs sm:text-sm ${
                showBlacklisted
                  ? 'bg-red-600 text-white'
                  : 'bg-gray-100 text-red-600 hover:bg-red-50'
              }`}
              title="Liste noire"
            >
              <Ban className="w-4 h-4" />
              <span className="font-medium whitespace-nowrap">Liste noire</span>
            </button>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row gap-3 w-full lg:w-auto">
          {canEdit('users') && (
            <>
              <button
                onClick={() => setShowSubRolesModal(true)}
                className="flex items-center justify-center gap-2 px-4 py-3 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors whitespace-nowrap text-sm md:text-base"
              >
                <UsersIcon className="w-5 h-5" />
                Sous-rôles
              </button>
              <button
                onClick={() => setShowRoleTemplateModal(true)}
                className="flex items-center justify-center gap-2 px-4 py-3 bg-gray-600 text-white rounded-lg hover:bg-gray-700 transition-colors text-sm md:text-base"
              >
                <Shield className="w-5 h-5" />
                Permissions
              </button>
            </>
          )}
          {canCreate('users') && (
            <button
              onClick={() => {
                setSelectedUser(null);
                setShowAddEditModal(true);
              }}
              className="flex items-center justify-center gap-2 px-4 py-3 bg-black text-white rounded-lg hover:bg-gray-800 transition-colors text-sm md:text-base"
            >
              <Plus className="w-5 h-5" />
              <span className="hidden sm:inline">Ajouter un utilisateur</span>
              <span className="sm:hidden">Ajouter</span>
            </button>
          )}
        </div>
      </div>

      {(showArchived || showBlacklisted) && (
        <ArchivedBlacklistedSection
          type={showArchived ? 'ARCHIVED' : 'BLACKLISTED'}
          onClose={() => {
            setShowArchived(false);
            setShowBlacklisted(false);
          }}
        />
      )}

      <div className="bg-white rounded-lg shadow overflow-hidden">
        <div className="p-4 md:p-6 border-b border-gray-200">
          <div className="flex flex-col md:flex-row gap-4">
            <div className="flex-1 relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-5 h-5 text-gray-400" />
              <input
                type="text"
                placeholder="Rechercher par nom ou email..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm"
              />
            </div>

            <div className="flex items-center gap-2">
              <Filter className="w-5 h-5 text-gray-400 flex-shrink-0" />
              <select
                value={roleFilter}
                onChange={(e) => setRoleFilter(e.target.value)}
                className="w-full md:w-auto px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-black focus:border-transparent text-sm"
              >
                <option value="all">Tous les rôles</option>
                {roles.map((role) => (
                  <option key={role.id} value={role.name}>
                    {role.display_name}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          {loading ? (
            <div className="text-center py-12">
              <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-black mx-auto"></div>
            </div>
          ) : filteredUsers.length === 0 ? (
            <div className="text-center py-12">
              <UsersIcon className="w-12 h-12 text-gray-400 mx-auto mb-4" />
              <h3 className="text-lg font-medium text-gray-900 mb-2">
                {searchTerm || roleFilter !== 'all' ? 'Aucun résultat' : 'Aucun utilisateur'}
              </h3>
              <p className="text-gray-600">
                {searchTerm || roleFilter !== 'all'
                  ? 'Essayez de modifier vos critères de recherche'
                  : 'Commencez par ajouter des utilisateurs au système'}
              </p>
            </div>
          ) : (
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Utilisateur
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Email
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Rôle
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Téléphone
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Date de création
                  </th>
                  <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {filteredUsers.map((user) => {
                  const role = roles.find((r) => r.name === user.role_system);
                  return (
                    <tr key={user.id} className="hover:bg-gray-50">
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="flex items-center">
                          <div className="flex-shrink-0 h-10 w-10 bg-blue-100 rounded-full flex items-center justify-center">
                            <span className="text-black font-medium text-sm">
                              {user.first_name?.[0]}{user.last_name?.[0]}
                            </span>
                          </div>
                          <div className="ml-4">
                            <div className="text-sm font-medium text-gray-900">
                              {user.first_name} {user.last_name}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="text-sm text-gray-900">{user.email}</div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <span className="px-2 py-1 inline-flex text-xs leading-5 font-semibold rounded-full bg-gray-100 text-gray-800">
                          {role?.display_name || user.role_system}
                        </span>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                        {user.phone || '-'}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                        {new Date(user.created_at).toLocaleDateString('fr-FR')}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                        <div className="flex items-center justify-end gap-2">
                          {canEdit('users') && (
                            <>
                              <button
                                onClick={() => handleManagePermissions(user)}
                                className="text-purple-600 hover:text-purple-900 p-2 hover:bg-purple-50 rounded transition-colors"
                                title="Gérer les permissions"
                              >
                                <Shield className="w-4 h-4" />
                              </button>
                              <button
                                onClick={() => handleEditUser(user)}
                                className="text-black hover:text-gray-700 p-2 hover:bg-gray-100 rounded transition-colors"
                                title="Modifier"
                              >
                                <Pencil className="w-4 h-4" />
                              </button>
                            </>
                          )}
                          {canDelete('users') && (
                            <button
                              onClick={() => handleDeleteUser(user.id)}
                              className="text-red-600 hover:text-red-900 p-2 hover:bg-red-50 rounded transition-colors"
                              title="Supprimer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {showAddEditModal && (
        <AddEditUserModal
          user={selectedUser}
          roles={roles}
          onClose={() => {
            setShowAddEditModal(false);
            setSelectedUser(null);
          }}
          onSuccess={() => {
            loadUsers();
            setShowAddEditModal(false);
            setSelectedUser(null);
          }}
        />
      )}

      {showPermissionModal && selectedUser && (
        <PermissionManagementModal
          user={selectedUser}
          onClose={() => {
            setShowPermissionModal(false);
            setSelectedUser(null);
          }}
          onSuccess={() => {
            setShowPermissionModal(false);
            setSelectedUser(null);
          }}
        />
      )}

      {showRoleTemplateModal && (
        <RolePermissionTemplateModal
          roles={roles}
          onClose={() => setShowRoleTemplateModal(false)}
          onRolesChanged={loadRoles}
        />
      )}

      {showSubRolesModal && (
        <SubRolesModal
          onClose={() => setShowSubRolesModal(false)}
        />
      )}
    </div>
  );
}
