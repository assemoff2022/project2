import { useState, useEffect } from 'react';
import { X } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useNotification } from '../../contexts/NotificationContext';

interface Role {
  id: string;
  name: string;
  display_name: string;
}

interface SubRole {
  id: string;
  name: string;
  display_name: string;
}

interface User {
  id: string;
  email: string;
  first_name: string;
  last_name: string;
  role_system: string;
  sub_role_id?: string | null;
  phone?: string;
}

interface AddEditUserModalProps {
  user: User | null;
  roles: Role[];
  onClose: () => void;
  onSuccess: () => void;
}

export function AddEditUserModal({ user, roles, onClose, onSuccess }: AddEditUserModalProps) {
  const [formData, setFormData] = useState({
    email: '',
    password: '',
    first_name: '',
    last_name: '',
    role_system: 'Employé',
    sub_role_id: '',
    phone: '',
  });
  const [subRoles, setSubRoles] = useState<SubRole[]>([]);
  const [saving, setSaving] = useState(false);
  const { showNotification } = useNotification();

  useEffect(() => {
    loadSubRoles();
    if (user) {
      setFormData({
        email: user.email || '',
        password: '',
        first_name: user.first_name || '',
        last_name: user.last_name || '',
        role_system: user.role_system || 'Employé',
        sub_role_id: user.sub_role_id || '',
        phone: user.phone || '',
      });
    } else {
      const savedData = localStorage.getItem('addUserForm');
      if (savedData) {
        try {
          setFormData(JSON.parse(savedData));
        } catch (e) {
          console.error('Error parsing saved form data:', e);
        }
      }
    }
  }, [user]);

  useEffect(() => {
    if (!user && (formData.email || formData.first_name || formData.last_name || formData.phone)) {
      localStorage.setItem('addUserForm', JSON.stringify(formData));
    }
  }, [formData, user]);

  const loadSubRoles = async () => {
    try {
      const { data, error } = await supabase
        .from('sub_roles')
        .select('*')
        .order('display_name');

      if (error) throw error;
      setSubRoles(data || []);
    } catch (error) {
      console.error('Error loading sub roles:', error);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);

    try {
      if (user) {
        const updateData: any = {
          first_name: formData.first_name,
          last_name: formData.last_name,
          role_system: formData.role_system,
          phone: formData.phone,
          updated_at: new Date().toISOString(),
        };

        if (formData.role_system === 'Participant' || formData.role_system === 'Employé') {
          updateData.sub_role_id = formData.sub_role_id || null;
        } else {
          updateData.sub_role_id = null;
        }

        const { error } = await supabase
          .from('users')
          .update(updateData)
          .eq('id', user.id);

        if (error) throw error;

        if (formData.password) {
          const { error: passwordError } = await supabase.auth.admin.updateUserById(
            user.id,
            { password: formData.password }
          );

          if (passwordError) throw passwordError;
        }

        showNotification('success', 'Utilisateur mis à jour avec succès');
      } else {
        // Refresh session to ensure we have a valid token
        const { data: { session }, error: sessionError } = await supabase.auth.refreshSession();

        if (sessionError || !session) {
          console.error('Session error:', sessionError);
          throw new Error('Session expirée. Veuillez vous reconnecter.');
        }

        const requestBody: any = {
          email: formData.email,
          password: formData.password,
          first_name: formData.first_name,
          last_name: formData.last_name,
          phone: formData.phone || null,
          role_system: formData.role_system,
        };

        if (formData.role_system === 'Participant' || formData.role_system === 'Employé') {
          requestBody.sub_role_id = formData.sub_role_id || null;
        }

        console.log('Creating user with role:', formData.role_system);

        const response = await fetch(
          `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/create-user`,
          {
            method: 'POST',
            headers: {
              'Authorization': `Bearer ${session.access_token}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify(requestBody),
          }
        );

        const result = await response.json();
        console.log('Create user response:', result);

        if (!result.success) {
          throw new Error(result.error || 'Échec de la création de l\'utilisateur');
        }

        showNotification('success', 'Utilisateur créé avec succès');
        localStorage.removeItem('addUserForm');
      }

      onSuccess();
    } catch (error: any) {
      showNotification('error', error.message || 'Erreur lors de la sauvegarde');
      console.error('Error saving user:', error);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-lg max-w-2xl w-full max-h-[90vh] overflow-y-auto">
        <div className="p-6 border-b border-gray-200 flex items-center justify-between">
          <h2 className="text-2xl font-bold text-gray-900">
            {user ? 'Modifier l\'utilisateur' : 'Nouvel utilisateur'}
          </h2>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 transition-colors"
          >
            <X className="w-6 h-6" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Prénom *
              </label>
              <input
                type="text"
                required
                value={formData.first_name}
                onChange={(e) => setFormData({ ...formData, first_name: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Nom *
              </label>
              <input
                type="text"
                required
                value={formData.last_name}
                onChange={(e) => setFormData({ ...formData, last_name: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Email *
            </label>
            <input
              type="email"
              required
              disabled={!!user}
              value={formData.email}
              onChange={(e) => setFormData({ ...formData, email: e.target.value })}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent disabled:bg-gray-100 disabled:cursor-not-allowed"
              placeholder="email@exemple.com ou identifiant numérique"
            />
            {user && (
              <p className="text-xs text-gray-500 mt-1">
                L'email ne peut pas être modifié après la création
              </p>
            )}
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Mot de passe {!user && '*'}
            </label>
            <input
              type="password"
              required={!user}
              value={formData.password}
              onChange={(e) => setFormData({ ...formData, password: e.target.value })}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              placeholder={user ? 'Laisser vide pour ne pas modifier' : 'Mot de passe'}
            />
            {!user && (
              <p className="text-xs text-gray-500 mt-1">
                Minimum 6 caractères
              </p>
            )}
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Rôle application *
            </label>
            <select
              required
              value={formData.role_system}
              onChange={(e) => {
                const newRoleSystem = e.target.value;
                const updatedFormData = { ...formData, role_system: newRoleSystem };
                if (newRoleSystem !== 'Participant' && newRoleSystem !== 'Employé') {
                  updatedFormData.sub_role_id = '';
                }
                setFormData(updatedFormData);
              }}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            >
              {roles.map((role) => (
                <option key={role.id} value={role.name}>
                  {role.display_name}
                </option>
              ))}
            </select>
            <p className="text-xs text-gray-500 mt-1">
              Les permissions par défaut du rôle seront appliquées
            </p>
          </div>

          {(formData.role_system === 'Participant' || formData.role_system === 'Employé') && (
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Sous-rôle
              </label>
              <select
                value={formData.sub_role_id}
                onChange={(e) => setFormData({ ...formData, sub_role_id: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              >
                <option value="">-- Sélectionner un sous-rôle --</option>
                {subRoles.map((role) => (
                  <option key={role.id} value={role.id}>
                    {role.display_name}
                  </option>
                ))}
              </select>
              <p className="text-xs text-gray-500 mt-1">
                Poste spécifique (Closer, Community Manager, etc.)
              </p>
            </div>
          )}

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Téléphone
            </label>
            <input
              type="tel"
              value={formData.phone}
              onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              placeholder="+33 6 12 34 56 78"
            />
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
              {saving ? 'Enregistrement...' : user ? 'Mettre à jour' : 'Créer'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
