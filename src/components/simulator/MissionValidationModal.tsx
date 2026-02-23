import { useState, useEffect } from 'react';
import { X, CheckCircle, XCircle, Eye } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useNotification } from '../../contexts/NotificationContext';
import { useAuth } from '../../contexts/AuthContext';

interface MissionValidationModalProps {
  missionId: string;
  traineeId: string;
  traineeName: string;
  missionTitle: string;
  onClose: () => void;
  onSuccess: () => void;
}

interface TaskWithPost {
  id: string;
  task_id: string;
  task_title: string;
  task_description: string;
  task_number: number;
  post: any;
  submitted_at: string;
}

export function MissionValidationModal({
  missionId,
  traineeId,
  traineeName,
  missionTitle,
  onClose,
  onSuccess,
}: MissionValidationModalProps) {
  const { user } = useAuth();
  const { showNotification } = useNotification();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [tasksWithPosts, setTasksWithPosts] = useState<TaskWithPost[]>([]);
  const [feedback, setFeedback] = useState('');

  useEffect(() => {
    loadMissionData();
  }, [missionId, traineeId]);

  const loadMissionData = async () => {
    try {
      const { data: taskIds, error: taskIdsError } = await supabase
        .from('cm_tasks')
        .select('id')
        .eq('mission_id', missionId);

      if (taskIdsError) throw taskIdsError;

      const taskIdArray = (taskIds || []).map(t => t.id);

      if (taskIdArray.length === 0) {
        setTasksWithPosts([]);
        setLoading(false);
        return;
      }

      const { data: attempts, error: attemptsError } = await supabase
        .from('cm_task_attempts')
        .select(`
          id,
          task_id,
          submitted_at,
          task:cm_tasks(
            id,
            title,
            description,
            task_number
          )
        `)
        .eq('trainee_id', traineeId)
        .eq('status', 'pending_validation')
        .in('task_id', taskIdArray);

      if (attemptsError) throw attemptsError;

      const tasksData: TaskWithPost[] = [];

      for (const attempt of attempts || []) {
        if (!attempt.task) continue;

        const { data: post, error: postError } = await supabase
          .from('cm_posts')
          .select('*')
          .eq('attempt_id', attempt.id)
          .maybeSingle();

        if (postError) {
          console.error('Error loading post:', postError);
          continue;
        }

        tasksData.push({
          id: attempt.id,
          task_id: attempt.task.id,
          task_title: attempt.task.title,
          task_description: attempt.task.description,
          task_number: attempt.task.task_number,
          post: post?.content || {},
          submitted_at: attempt.submitted_at,
        });
      }

      tasksData.sort((a, b) => a.task_number - b.task_number);
      setTasksWithPosts(tasksData);
    } catch (error) {
      console.error('Error loading mission data:', error);
      showNotification('error', 'Erreur lors du chargement des données');
    } finally {
      setLoading(false);
    }
  };

  const renderFormattedText = (text: string) => {
    let formatted = text;
    formatted = formatted.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>');
    formatted = formatted.replace(/_(.*?)_/g, '<em>$1</em>');
    formatted = formatted.replace(/\[(.*?)\]\((.*?)\)/g, '<a href="$2" class="text-blue-500 hover:underline" target="_blank">$1</a>');
    return <span dangerouslySetInnerHTML={{ __html: formatted }} />;
  };

  const handleValidate = async (approved: boolean) => {
    if (tasksWithPosts.length === 0) {
      showNotification('error', 'Aucune tâche à valider');
      return;
    }

    setSaving(true);
    try {
      const attemptIds = tasksWithPosts.map(t => t.id);

      await Promise.all([
        supabase
          .from('cm_task_attempts')
          .update({
            status: approved ? 'approved' : 'rejected',
          })
          .in('id', attemptIds),
        ...attemptIds.map(attemptId =>
          supabase
            .from('cm_validations')
            .insert({
              attempt_id: attemptId,
              validator_id: user?.id,
              status: approved ? 'approved' : 'rejected',
              score: approved ? 100 : 0,
              feedback,
            })
        )
      ]);

      showNotification('success', approved ? 'Mission approuvée avec succès' : 'Mission rejetée');
      onSuccess();
    } catch (error) {
      console.error('Error validating mission:', error);
      showNotification('error', 'Erreur lors de la validation');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-lg max-w-5xl w-full max-h-[90vh] overflow-hidden flex flex-col">
        <div className="p-6 border-b border-gray-200 flex items-center justify-between">
          <div>
            <h2 className="text-2xl font-bold text-gray-900">Validation de Mission</h2>
            <p className="text-sm text-gray-600 mt-1">{traineeName} - {missionTitle}</p>
          </div>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600 transition-colors">
            <X className="w-6 h-6" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6">
          {loading ? (
            <div className="text-center py-12">
              <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-black mx-auto"></div>
            </div>
          ) : (
            <div className="space-y-6">
              {tasksWithPosts.length === 0 ? (
                <div className="text-center py-12 text-gray-500">
                  <p>Aucune tâche en attente de validation pour cette mission</p>
                </div>
              ) : (
                <>
                  <div className="bg-gray-50 border border-gray-200 rounded-lg p-4">
                    <h3 className="font-semibold text-gray-900 mb-1">Mission complète</h3>
                    <p className="text-sm text-gray-600">
                      {tasksWithPosts.length} tâche{tasksWithPosts.length > 1 ? 's' : ''} soumise{tasksWithPosts.length > 1 ? 's' : ''} pour validation
                    </p>
                    <p className="text-xs text-gray-500 mt-1">
                      Soumis le {new Date(tasksWithPosts[0].submitted_at).toLocaleDateString('fr-FR', {
                        day: 'numeric',
                        month: 'long',
                        year: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit'
                      })}
                    </p>
                  </div>

                  <div className="space-y-6">
                    {tasksWithPosts.map((taskData) => (
                      <div key={taskData.id} className="border-2 border-purple-200 rounded-xl overflow-hidden">
                        <div className="bg-purple-50 p-4 border-b border-purple-200">
                          <div className="flex items-center gap-3">
                            <span className="flex-shrink-0 w-10 h-10 bg-purple-500 text-white rounded-full flex items-center justify-center font-bold">
                              {taskData.task_number}
                            </span>
                            <div>
                              <h3 className="font-semibold text-gray-900">{taskData.task_title}</h3>
                              <p className="text-sm text-gray-600 mt-1">{taskData.task_description}</p>
                            </div>
                          </div>
                        </div>

                        <div className="p-5 bg-white">
                          <h4 className="text-sm font-semibold text-gray-900 mb-3 flex items-center gap-2">
                            <Eye className="w-4 h-4" />
                            Post créé par le trainee
                          </h4>

                          {taskData.post.text ? (
                            <div className="bg-gray-50 rounded-lg p-4 border border-gray-200">
                              <div className="text-gray-900 whitespace-pre-wrap leading-relaxed">
                                {taskData.post.formattedText ? (
                                  renderFormattedText(taskData.post.formattedText)
                                ) : (
                                  taskData.post.text
                                )}
                              </div>
                            </div>
                          ) : (
                            <p className="text-gray-500 text-sm italic">Aucun contenu disponible</p>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Feedback pour toute la mission
                    </label>
                    <textarea
                      value={feedback}
                      onChange={(e) => setFeedback(e.target.value)}
                      rows={4}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-black focus:border-transparent"
                      placeholder="Vos commentaires globaux sur la mission..."
                    />
                    <p className="text-xs text-gray-500 mt-1">
                      Ce feedback sera appliqué à toutes les tâches de cette mission
                    </p>
                  </div>
                </>
              )}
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
            onClick={() => handleValidate(false)}
            disabled={saving || tasksWithPosts.length === 0}
            className="flex items-center gap-2 px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <XCircle className="w-5 h-5" />
            Rejeter la mission
          </button>
          <button
            onClick={() => handleValidate(true)}
            disabled={saving || tasksWithPosts.length === 0}
            className="flex items-center gap-2 px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <CheckCircle className="w-5 h-5" />
            Approuver la mission
          </button>
        </div>
      </div>
    </div>
  );
}
