import { useState } from 'react';
import { X } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useNotification } from '../../contexts/NotificationContext';

interface Task {
  id: string;
  mission_id: string;
  title: string;
  description: string;
  task_number: number;
  post_type: string;
  required_elements: any;
  example_content: string | null;
  hints: string | null;
  points: number;
  is_active: boolean;
}

interface EditCMTaskModalProps {
  task: Task;
  onClose: () => void;
  onSuccess: () => void;
}

export function EditCMTaskModal({ task, onClose, onSuccess }: EditCMTaskModalProps) {
  const { showNotification } = useNotification();
  const [saving, setSaving] = useState(false);

  const [formData, setFormData] = useState({
    title: task.title,
    description: task.description,
    task_number: task.task_number,
    is_active: task.is_active,
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!formData.title.trim() || !formData.description.trim()) {
      showNotification('error', 'Le titre et la description sont requis');
      return;
    }

    setSaving(true);
    try {
      const { error } = await supabase
        .from('cm_tasks')
        .update({
          title: formData.title,
          description: formData.description,
          task_number: formData.task_number,
          is_active: formData.is_active,
          updated_at: new Date().toISOString(),
        })
        .eq('id', task.id);

      if (error) throw error;

      showNotification('success', 'Tâche modifiée avec succès');
      onSuccess();
    } catch (error) {
      console.error('Error updating task:', error);
      showNotification('error', 'Erreur lors de la modification de la tâche');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-lg max-w-2xl w-full max-h-[90vh] overflow-hidden flex flex-col">
        <div className="p-6 border-b border-gray-200 flex items-center justify-between">
          <h2 className="text-2xl font-bold text-gray-900">Modifier la Tâche</h2>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600 transition-colors">
            <X className="w-6 h-6" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 space-y-6">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Numéro de la tâche
            </label>
            <input
              type="number"
              min="1"
              value={formData.task_number}
              onChange={(e) => setFormData({ ...formData, task_number: parseInt(e.target.value) })}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              required
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Titre de la tâche
            </label>
            <input
              type="text"
              value={formData.title}
              onChange={(e) => setFormData({ ...formData, title: e.target.value })}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              required
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Instructions de la tâche
            </label>
            <textarea
              value={formData.description}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              rows={6}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              required
            />
          </div>

          <div className="border-t border-gray-200 pt-6">
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={formData.is_active}
                onChange={(e) => setFormData({ ...formData, is_active: e.target.checked })}
                className="w-4 h-4 text-blue-600 border-gray-300 rounded focus:ring-blue-500"
              />
              <span className="text-sm font-medium text-gray-700">Tâche active</span>
            </label>
            <p className="text-xs text-gray-500 mt-1 ml-6">
              Désactivez pour cacher cette tâche aux trainees
            </p>
          </div>
        </form>

        <div className="p-6 border-t border-gray-200 flex justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-gray-700 hover:bg-gray-100 rounded-lg transition-colors"
          >
            Annuler
          </button>
          <button
            onClick={handleSubmit}
            disabled={saving}
            className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {saving ? 'Enregistrement...' : 'Enregistrer'}
          </button>
        </div>
      </div>
    </div>
  );
}
