import { useState } from 'react';
import { X } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useNotification } from '../../contexts/NotificationContext';

interface AddRoleModalProps {
  onClose: () => void;
  onSuccess: () => void;
  existingRoles: Array<{ name: string }>;
}

export function AddRoleModal({ onClose, onSuccess, existingRoles }: AddRoleModalProps) {
  const [formData, setFormData] = useState({
    role_application: '',
  });
  const [saving, setSaving] = useState(false);
  const { showNotification } = useNotification();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);

    try {
      if (existingRoles.some((r) => r.name.toLowerCase() === formData.role_application.toLowerCase())) {
        throw new Error('Un rôle avec ce nom existe déjà');
      }

      const { data: roleData, error: roleError } = await supabase
        .from('roles')
        .insert({
          name: formData.role_application,
          display_name: formData.role_application,
          role_general: null,
        })
        .select()
        .single();

      if (roleError) throw roleError;

      const { data: permissions, error: permError } = await supabase
        .from('permissions')
        .select('id');

      if (permError) throw permError;

      const defaultPermissions = permissions.map((perm) => ({
        role_id: roleData.id,
        permission_id: perm.id,
        can_view: false,
        can_create: false,
        can_edit: false,
        can_delete: false,
      }));

      const { error: permInsertError } = await supabase
        .from('role_permissions')
        .insert(defaultPermissions);

      if (permInsertError) throw permInsertError;

      showNotification('success', 'Rôle créé avec succès');
      onSuccess();
    } catch (error: any) {
      showNotification('error', error.message || 'Erreur lors de la création du rôle');
      console.error('Error creating role:', error);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-lg max-w-2xl w-full max-h-[90vh] overflow-y-auto">
        <div className="p-6 border-b border-gray-200 flex items-center justify-between">
          <h2 className="text-2xl font-bold text-gray-900">Créer un nouveau rôle</h2>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 transition-colors"
          >
            <X className="w-6 h-6" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Rôle application *
            </label>
            <input
              type="text"
              required
              value={formData.role_application}
              onChange={(e) => setFormData({ ...formData, role_application: e.target.value })}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              placeholder="ex: Employé, Manager, Formateur"
            />
            <p className="text-xs text-gray-500 mt-1">
              Rôle utilisé dans le système
            </p>
          </div>

          <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
            <p className="text-sm text-blue-800">
              <strong>Note :</strong> Les permissions pour ce rôle seront initialisées à zéro.
              Vous pourrez les configurer après la création dans l'écran de gestion des permissions.
            </p>
          </div>

          <div className="flex justify-end gap-3 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-gray-700 hover:bg-gray-100 rounded-lg transition-colors"
            >
              Annuler
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 bg-black text-white rounded-lg hover:bg-gray-800 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {saving ? 'Création...' : 'Créer le rôle'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
