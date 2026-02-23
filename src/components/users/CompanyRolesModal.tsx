import { useState, useEffect } from 'react';
import { X, Plus, Edit2, Trash2 } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useNotification } from '../../contexts/NotificationContext';

interface CompanyRole {
  id: string;
  name: string;
  display_name: string;
  created_at: string;
}

interface CompanyRolesModalProps {
  onClose: () => void;
}

export function CompanyRolesModal({ onClose }: CompanyRolesModalProps) {
  const [companyRoles, setCompanyRoles] = useState<CompanyRole[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAddEdit, setShowAddEdit] = useState(false);
  const [editingRole, setEditingRole] = useState<CompanyRole | null>(null);
  const [formData, setFormData] = useState({ name: '', display_name: '' });
  const [saving, setSaving] = useState(false);
  const { showNotification } = useNotification();

  useEffect(() => {
    loadCompanyRoles();
  }, []);

  const loadCompanyRoles = async () => {
    try {
      const { data, error } = await supabase
        .from('company_roles')
        .select('*')
        .order('display_name');

      if (error) throw error;
      setCompanyRoles(data || []);
    } catch (error) {
      showNotification('error', 'Erreur lors du chargement des rôles');
      console.error('Error loading company roles:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleAddNew = () => {
    setEditingRole(null);
    setFormData({ name: '', display_name: '' });
    setShowAddEdit(true);
  };

  const handleEdit = (role: CompanyRole) => {
    setEditingRole(role);
    setFormData({ name: role.name, display_name: role.name });
    setShowAddEdit(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);

    try {
      if (editingRole) {
        const { error } = await supabase
          .from('company_roles')
          .update({
            name: formData.name,
            display_name: formData.name,
          })
          .eq('id', editingRole.id);

        if (error) throw error;
        showNotification('success', 'Rôle mis à jour avec succès');
      } else {
        const { error } = await supabase
          .from('company_roles')
          .insert({
            name: formData.name,
            display_name: formData.name,
          });

        if (error) throw error;
        showNotification('success', 'Rôle créé avec succès');
      }

      setShowAddEdit(false);
      loadCompanyRoles();
    } catch (error: any) {
      showNotification('error', error.message || 'Erreur lors de la sauvegarde');
      console.error('Error saving company role:', error);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (role: CompanyRole) => {
    if (!confirm(`Êtes-vous sûr de vouloir supprimer le rôle "${role.display_name}" ?`)) {
      return;
    }

    try {
      const { error } = await supabase
        .from('company_roles')
        .delete()
        .eq('id', role.id);

      if (error) throw error;
      showNotification('success', 'Rôle supprimé avec succès');
      loadCompanyRoles();
    } catch (error: any) {
      showNotification('error', error.message || 'Erreur lors de la suppression');
      console.error('Error deleting company role:', error);
    }
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-lg max-w-3xl w-full max-h-[90vh] overflow-y-auto">
        <div className="p-6 border-b border-gray-200 flex items-center justify-between">
          <h2 className="text-2xl font-bold text-gray-900">Gestion des rôles entreprise</h2>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 transition-colors"
          >
            <X className="w-6 h-6" />
          </button>
        </div>

        <div className="p-6">
          {!showAddEdit ? (
            <>
              <div className="flex justify-between items-center mb-4">
                <p className="text-gray-600">
                  Gérer les rôles spécifiques à votre entreprise (Closer, Community Manager, etc.)
                </p>
                <button
                  onClick={handleAddNew}
                  className="flex items-center gap-2 px-4 py-2 bg-black text-white rounded-lg hover:bg-gray-800 transition-colors"
                >
                  <Plus className="w-4 h-4" />
                  Ajouter un rôle
                </button>
              </div>

              {loading ? (
                <div className="text-center py-12">
                  <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-black mx-auto"></div>
                </div>
              ) : companyRoles.length === 0 ? (
                <div className="text-center py-12">
                  <p className="text-gray-500">Aucun rôle entreprise défini</p>
                </div>
              ) : (
                <div className="space-y-2">
                  {companyRoles.map((role) => (
                    <div
                      key={role.id}
                      className="flex items-center justify-between p-4 border border-gray-200 rounded-lg hover:bg-gray-50"
                    >
                      <div>
                        <div className="font-medium text-gray-900">{role.display_name}</div>
                        <div className="text-sm text-gray-500">{role.name}</div>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => handleEdit(role)}
                          className="p-2 text-black hover:bg-gray-100 rounded-lg transition-colors"
                          title="Modifier"
                        >
                          <Edit2 className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => handleDelete(role)}
                          className="p-2 text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                          title="Supprimer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </>
          ) : (
            <form onSubmit={handleSave} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Nom du rôle *
                </label>
                <input
                  type="text"
                  required
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-black focus:border-transparent"
                  placeholder="ex: Closer, Community Manager"
                />
              </div>

              <div className="flex justify-end gap-3 pt-4">
                <button
                  type="button"
                  onClick={() => setShowAddEdit(false)}
                  className="px-4 py-2 text-gray-700 hover:bg-gray-100 rounded-lg transition-colors"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 bg-black text-white rounded-lg hover:bg-gray-800 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {saving ? 'Enregistrement...' : editingRole ? 'Mettre à jour' : 'Créer'}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
