import { useState, useEffect } from 'react';
import { X, Plus, Edit2, Trash2, GripVertical } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useNotification } from '../../contexts/NotificationContext';

interface SubRole {
  id: string;
  name: string;
  display_name: string;
  quiz_type: 'closer_quiz' | 'general_quiz';
  category_key: string;
  display_order: number;
  created_at: string;
}

interface SubRolesModalProps {
  onClose: () => void;
}

export function SubRolesModal({ onClose }: SubRolesModalProps) {
  const [subRoles, setSubRoles] = useState<SubRole[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAddEdit, setShowAddEdit] = useState(false);
  const [editingRole, setEditingRole] = useState<SubRole | null>(null);
  const [formData, setFormData] = useState({
    name: '',
    display_name: '',
    quiz_type: 'general_quiz' as 'closer_quiz' | 'general_quiz',
    category_key: ''
  });
  const [saving, setSaving] = useState(false);
  const [draggedItem, setDraggedItem] = useState<string | null>(null);
  const [dragOverItem, setDragOverItem] = useState<string | null>(null);
  const { showNotification } = useNotification();

  useEffect(() => {
    loadSubRoles();
  }, []);

  const loadSubRoles = async () => {
    try {
      const { data, error } = await supabase
        .from('sub_roles')
        .select('*')
        .order('display_order');

      if (error) throw error;
      setSubRoles(data || []);
    } catch (error) {
      showNotification('error', 'Erreur lors du chargement des sous-rôles');
      console.error('Error loading sub roles:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleAddNew = () => {
    setEditingRole(null);
    setFormData({
      name: '',
      display_name: '',
      quiz_type: 'general_quiz',
      category_key: ''
    });
    setShowAddEdit(true);
  };

  const handleEdit = (role: SubRole) => {
    setEditingRole(role);
    setFormData({
      name: role.name,
      display_name: role.display_name,
      quiz_type: role.quiz_type,
      category_key: role.category_key
    });
    setShowAddEdit(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);

    try {
      // Auto-generate name from display_name
      const name = formData.display_name
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '') // Remove accents
        .replace(/\s+/g, '_');

      // Auto-generate category_key from name
      const categoryKey = name;

      if (editingRole) {
        const { error } = await supabase
          .from('sub_roles')
          .update({
            name: name,
            display_name: formData.display_name,
            quiz_type: formData.quiz_type,
            category_key: categoryKey,
          })
          .eq('id', editingRole.id);

        if (error) throw error;
        showNotification('success', 'Sous-rôle mis à jour avec succès');
      } else {
        // Get the highest display_order and add 1
        const { data: maxOrderData } = await supabase
          .from('sub_roles')
          .select('display_order')
          .order('display_order', { ascending: false })
          .limit(1)
          .maybeSingle();

        const nextOrder = (maxOrderData?.display_order || 0) + 1;

        const { error } = await supabase
          .from('sub_roles')
          .insert({
            name: name,
            display_name: formData.display_name,
            quiz_type: formData.quiz_type,
            category_key: categoryKey,
            display_order: nextOrder,
          });

        if (error) throw error;
        showNotification('success', 'Sous-rôle créé avec succès');
      }

      setShowAddEdit(false);
      loadSubRoles();
    } catch (error: any) {
      showNotification('error', error.message || 'Erreur lors de la sauvegarde');
      console.error('Error saving sub role:', error);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (role: SubRole) => {
    if (!confirm(`Êtes-vous sûr de vouloir supprimer le sous-rôle "${role.display_name}" ?`)) {
      return;
    }

    try {
      const { error } = await supabase
        .from('sub_roles')
        .delete()
        .eq('id', role.id);

      if (error) throw error;
      showNotification('success', 'Sous-rôle supprimé avec succès');
      loadSubRoles();
    } catch (error: any) {
      showNotification('error', error.message || 'Erreur lors de la suppression');
      console.error('Error deleting sub role:', error);
    }
  };

  const handleDragStart = (e: React.DragEvent, roleId: string) => {
    setDraggedItem(roleId);
    e.dataTransfer.effectAllowed = 'move';
  };

  const handleDragOver = (e: React.DragEvent, roleId: string) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    setDragOverItem(roleId);
  };

  const handleDragLeave = () => {
    setDragOverItem(null);
  };

  const handleDrop = async (e: React.DragEvent, targetId: string) => {
    e.preventDefault();

    if (!draggedItem || draggedItem === targetId) {
      setDraggedItem(null);
      setDragOverItem(null);
      return;
    }

    const draggedIndex = subRoles.findIndex(r => r.id === draggedItem);
    const targetIndex = subRoles.findIndex(r => r.id === targetId);

    if (draggedIndex === -1 || targetIndex === -1) return;

    // Reorder the array
    const newRoles = [...subRoles];
    const [removed] = newRoles.splice(draggedIndex, 1);
    newRoles.splice(targetIndex, 0, removed);

    // Update display_order for all items
    const updates = newRoles.map((role, index) => ({
      id: role.id,
      display_order: index + 1
    }));

    // Optimistically update UI
    setSubRoles(newRoles.map((role, index) => ({
      ...role,
      display_order: index + 1
    })));

    // Save to database
    try {
      for (const update of updates) {
        await supabase
          .from('sub_roles')
          .update({ display_order: update.display_order })
          .eq('id', update.id);
      }
      showNotification('success', 'Ordre mis à jour');
    } catch (error) {
      showNotification('error', 'Erreur lors de la mise à jour de l\'ordre');
      console.error('Error updating order:', error);
      loadSubRoles(); // Reload on error
    }

    setDraggedItem(null);
    setDragOverItem(null);
  };

  const handleDragEnd = () => {
    setDraggedItem(null);
    setDragOverItem(null);
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-lg max-w-3xl w-full max-h-[90vh] overflow-y-auto">
        <div className="p-6 border-b border-gray-200 flex items-center justify-between">
          <h2 className="text-2xl font-bold text-gray-900">Gestion des sous-rôles</h2>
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
                  Gérer les sous-rôles pour les Participants et Employés (Closer, Community Manager, etc.)
                </p>
                <button
                  onClick={handleAddNew}
                  className="flex items-center gap-2 px-4 py-2 bg-black text-white rounded-lg hover:bg-gray-800 transition-colors"
                >
                  <Plus className="w-4 h-4" />
                  Ajouter un sous-rôle
                </button>
              </div>

              {loading ? (
                <div className="text-center py-12">
                  <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-black mx-auto"></div>
                </div>
              ) : subRoles.length === 0 ? (
                <div className="text-center py-12">
                  <p className="text-gray-500">Aucun sous-rôle défini</p>
                </div>
              ) : (
                <div className="space-y-2">
                  {subRoles.map((role) => (
                    <div
                      key={role.id}
                      draggable
                      onDragStart={(e) => handleDragStart(e, role.id)}
                      onDragOver={(e) => handleDragOver(e, role.id)}
                      onDragLeave={handleDragLeave}
                      onDrop={(e) => handleDrop(e, role.id)}
                      onDragEnd={handleDragEnd}
                      className={`flex items-center gap-3 p-4 border rounded-lg transition-all cursor-move ${
                        draggedItem === role.id
                          ? 'opacity-50 border-gray-400 bg-gray-50'
                          : dragOverItem === role.id
                          ? 'border-gray-400 bg-gray-50 border-dashed'
                          : 'border-gray-200 hover:bg-gray-50'
                      }`}
                    >
                      <div className="text-gray-400 hover:text-gray-600 cursor-grab active:cursor-grabbing">
                        <GripVertical className="w-5 h-5" />
                      </div>
                      <div className="flex-1">
                        <div className="font-medium text-gray-900">{role.display_name}</div>
                        <div className="text-sm text-gray-500">{role.name}</div>
                        <div className="text-xs text-gray-400 mt-1">
                          Type de quiz: {role.quiz_type === 'closer_quiz' ? 'Closer' : 'Général'}
                        </div>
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
                  Nom d'affichage *
                </label>
                <input
                  type="text"
                  required
                  value={formData.display_name}
                  onChange={(e) => setFormData({ ...formData, display_name: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Type de quiz *
                </label>
                <select
                  required
                  value={formData.quiz_type}
                  onChange={(e) => setFormData({ ...formData, quiz_type: e.target.value as 'closer_quiz' | 'general_quiz' })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-black focus:border-transparent"
                >
                  <option value="general_quiz">Quiz général</option>
                  <option value="closer_quiz">Quiz closer</option>
                </select>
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
