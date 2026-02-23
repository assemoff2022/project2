import { useState, useEffect } from 'react';
import { X, Calendar, Plus, Trash2 } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useNotification } from '../../contexts/NotificationContext';
import { useAuth } from '../../contexts/AuthContext';
import { DeleteFormationDateConfirmModal } from './DeleteFormationDateConfirmModal';

interface FormationDate {
  id: string;
  date: string;
  description: string | null;
  capacity: number;
}

interface AddFormationDateModalProps {
  onClose: () => void;
  onSuccess: () => void;
}

export function AddFormationDateModal({ onClose, onSuccess }: AddFormationDateModalProps) {
  const { showNotification } = useNotification();
  const { user } = useAuth();
  const [loading, setLoading] = useState(false);
  const [existingDates, setExistingDates] = useState<FormationDate[]>([]);
  const [showAddForm, setShowAddForm] = useState(false);
  const [dateToDelete, setDateToDelete] = useState<FormationDate | null>(null);
  const [formData, setFormData] = useState({
    date: '',
    description: '',
  });

  useEffect(() => {
    loadFormationDates();
    const savedData = localStorage.getItem('addFormationDateForm');
    if (savedData) {
      try {
        setFormData(JSON.parse(savedData));
        setShowAddForm(true);
      } catch (e) {
        console.error('Error parsing saved form data:', e);
      }
    }
  }, []);

  useEffect(() => {
    if (formData.date || formData.description) {
      localStorage.setItem('addFormationDateForm', JSON.stringify(formData));
    }
  }, [formData]);

  const loadFormationDates = async () => {
    try {
      const { data, error } = await supabase
        .from('formation_dates')
        .select('*')
        .eq('is_active', true)
        .order('date');

      if (error) throw error;
      setExistingDates(data || []);
    } catch (error) {
      console.error('Error loading formation dates:', error);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      const { error } = await supabase
        .from('formation_dates')
        .insert({
          date: formData.date,
          description: formData.description || null,
          capacity: 20,
          created_by: user?.id,
        });

      if (error) {
        if (error.code === '23505') {
          throw new Error('Une date de formation existe déjà pour ce jour');
        }
        throw error;
      }

      showNotification('success', 'Date de formation ajoutée avec succès');
      setFormData({ date: '', description: '' });
      localStorage.removeItem('addFormationDateForm');
      setShowAddForm(false);
      loadFormationDates();
      onSuccess();
    } catch (error: any) {
      console.error('Error adding formation date:', error);
      showNotification('error', error.message || 'Erreur lors de l\'ajout de la date');
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async () => {
    if (!dateToDelete) return;

    try {
      const { error } = await supabase
        .from('formation_dates')
        .delete()
        .eq('id', dateToDelete.id);

      if (error) throw error;

      showNotification('success', 'Date de formation supprimée');
      setDateToDelete(null);
      loadFormationDates();
      onSuccess();
    } catch (error: any) {
      console.error('Error deleting formation date:', error);
      showNotification('error', error.message || 'Erreur lors de la suppression');
    }
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-lg shadow-xl max-w-2xl w-full max-h-[90vh] overflow-hidden flex flex-col">
        <div className="flex items-center justify-between p-6 border-b border-gray-200">
          <div className="flex items-center gap-2">
            <Calendar className="w-6 h-6 text-blue-600" />
            <h2 className="text-xl font-semibold text-gray-900">
              Gérer les dates de formation
            </h2>
          </div>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 transition-colors"
          >
            <X className="w-6 h-6" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6">
          <div className="mb-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold text-gray-900">Dates existantes</h3>
              <button
                onClick={() => setShowAddForm(!showAddForm)}
                className="flex items-center gap-2 px-3 py-2 text-sm bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
              >
                <Plus className="w-4 h-4" />
                Ajouter une date
              </button>
            </div>

            {showAddForm && (
              <form onSubmit={handleSubmit} className="bg-gray-50 border border-gray-200 rounded-lg p-4 mb-4">
                <div className="space-y-3">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Date de formation *
                    </label>
                    <input
                      type="date"
                      required
                      value={formData.date}
                      onChange={(e) => setFormData({ ...formData, date: e.target.value })}
                      min={new Date().toISOString().split('T')[0]}
                      className="w-full border border-gray-300 rounded-lg px-4 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Description (optionnel)
                    </label>
                    <textarea
                      value={formData.description}
                      onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                      rows={2}
                      placeholder="Ex: Formation initiale, Session avancée..."
                      className="w-full border border-gray-300 rounded-lg px-4 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>

                  <div className="flex gap-2">
                    <button
                      type="submit"
                      disabled={loading}
                      className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors disabled:opacity-50"
                    >
                      {loading ? 'Ajout...' : 'Ajouter'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setShowAddForm(false);
                        setFormData({ date: '', description: '' });
                        localStorage.removeItem('addFormationDateForm');
                      }}
                      className="flex-1 px-4 py-2 bg-gray-200 text-gray-700 rounded-lg hover:bg-gray-300 transition-colors"
                    >
                      Annuler
                    </button>
                  </div>
                </div>
              </form>
            )}

            {existingDates.length > 0 ? (
              <div className="space-y-2">
                {existingDates.map((date) => (
                  <div
                    key={date.id}
                    className="flex items-center justify-between bg-white border border-gray-200 rounded-lg p-4 hover:bg-gray-50 transition-colors"
                  >
                    <div className="flex items-center gap-3">
                      <Calendar className="w-5 h-5 text-blue-600" />
                      <div>
                        <p className="text-sm font-medium text-gray-900">
                          {new Date(date.date).toLocaleDateString('fr-FR', {
                            weekday: 'long',
                            year: 'numeric',
                            month: 'long',
                            day: 'numeric'
                          })}
                        </p>
                        {date.description && (
                          <p className="text-xs text-gray-500 mt-1">{date.description}</p>
                        )}
                      </div>
                    </div>
                    <button
                      onClick={() => setDateToDelete(date)}
                      className="p-2 text-red-600 hover:bg-red-50 rounded transition-colors"
                      title="Supprimer cette date"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-sm text-gray-500 text-center py-8">
                Aucune date de formation. Cliquez sur "Ajouter une date" pour commencer.
              </p>
            )}
          </div>
        </div>

        <div className="p-6 border-t border-gray-200">
          <button
            onClick={onClose}
            className="w-full px-4 py-2 bg-gray-200 text-gray-700 rounded-lg hover:bg-gray-300 transition-colors"
          >
            Fermer
          </button>
        </div>
      </div>

      {dateToDelete && (
        <DeleteFormationDateConfirmModal
          dateDisplay={new Date(dateToDelete.date).toLocaleDateString('fr-FR', {
            weekday: 'long',
            year: 'numeric',
            month: 'long',
            day: 'numeric'
          })}
          onClose={() => setDateToDelete(null)}
          onConfirm={handleDelete}
        />
      )}
    </div>
  );
}
