import { useState, useEffect } from 'react';
import { X, CheckCircle, XCircle } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useNotification } from '../../contexts/NotificationContext';
import { useAuth } from '../../contexts/AuthContext';

interface PendingItem {
  id: string;
  type: 'quiz' | 'task' | 'cm_task';
  trainee_name: string;
  title: string;
  submitted_at: string;
}

interface ValidationModalProps {
  item: PendingItem;
  onClose: () => void;
  onSuccess: () => void;
}

export function ValidationModal({ item, onClose, onSuccess }: ValidationModalProps) {
  const { user } = useAuth();
  const { showNotification } = useNotification();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [data, setData] = useState<any>(null);
  const [feedback, setFeedback] = useState('');

  useEffect(() => {
    loadData();
  }, [item]);

  const loadData = async () => {
    try {
      if (item.type === 'quiz') {
        const { data: attempt, error: attemptError } = await supabase
          .from('simulator_quiz_attempts')
          .select(`
            *,
            quiz:simulator_quizzes(*),
            trainee:users!trainee_id(first_name, last_name, email)
          `)
          .eq('id', item.id)
          .single();

        if (attemptError) throw attemptError;

        const { data: responses, error: responsesError } = await supabase
          .from('simulator_quiz_responses')
          .select(`
            *,
            question:simulator_quiz_questions(*)
          `)
          .eq('attempt_id', item.id)
          .order('responded_at');

        if (responsesError) throw responsesError;

        setData({ ...attempt, responses });
      } else if (item.type === 'task') {
        const { data: submission, error } = await supabase
          .from('simulator_task_submissions')
          .select(`
            *,
            task:simulator_tasks(*),
            trainee:users!trainee_id(first_name, last_name, email)
          `)
          .eq('id', item.id)
          .single();

        if (error) throw error;
        setData(submission);
      } else if (item.type === 'cm_task') {
        const { data: attempt, error: attemptError } = await supabase
          .from('cm_task_attempts')
          .select(`
            *,
            task:cm_tasks(*),
            trainee:users!trainee_id(first_name, last_name, email)
          `)
          .eq('id', item.id)
          .single();

        if (attemptError) throw attemptError;

        const { data: post, error: postError } = await supabase
          .from('cm_posts')
          .select('*')
          .eq('attempt_id', item.id)
          .maybeSingle();

        if (postError) throw postError;

        setData({ ...attempt, post });
      }
    } catch (error) {
      console.error('Error loading data:', error);
      showNotification('error', 'Erreur lors du chargement des données');
    } finally {
      setLoading(false);
    }
  };

  const handleValidate = async (approved: boolean) => {
    setSaving(true);
    try {
      if (item.type === 'quiz') {
        const { error } = await supabase
          .from('simulator_quiz_attempts')
          .update({
            status: approved ? 'approved' : 'rejected',
            validated_by: user?.id,
            validated_at: new Date().toISOString(),
            feedback,
          })
          .eq('id', item.id);

        if (error) throw error;
      } else if (item.type === 'task') {
        const { error } = await supabase
          .from('simulator_task_submissions')
          .update({
            status: approved ? 'approved' : 'rejected',
            validated_by: user?.id,
            validated_at: new Date().toISOString(),
            feedback,
          })
          .eq('id', item.id);

        if (error) throw error;
      } else if (item.type === 'cm_task') {
        const [attemptError, validationError] = await Promise.all([
          supabase
            .from('cm_task_attempts')
            .update({
              status: approved ? 'approved' : 'rejected',
            })
            .eq('id', item.id),
          supabase
            .from('cm_validations')
            .insert({
              attempt_id: item.id,
              validator_id: user?.id,
              status: approved ? 'approved' : 'rejected',
              score: approved ? 100 : 0,
              feedback,
            })
        ]);

        if (attemptError.error) throw attemptError.error;
        if (validationError.error) throw validationError.error;
      }

      showNotification('success', approved ? 'Approuvé avec succès' : 'Rejeté');
      onSuccess();
    } catch (error) {
      console.error('Error validating:', error);
      showNotification('error', 'Erreur lors de la validation');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-lg max-w-4xl w-full max-h-[90vh] overflow-hidden flex flex-col">
        <div className="p-6 border-b border-gray-200 flex items-center justify-between">
          <div>
            <h2 className="text-2xl font-bold text-gray-900">Évaluation</h2>
            <p className="text-sm text-gray-600 mt-1">{item.trainee_name} - {item.title}</p>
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
              {item.type === 'quiz' && data?.responses && (
                <div className="space-y-4">
                  <div className="bg-gray-50 border border-gray-200 rounded-lg p-4">
                    <h3 className="font-semibold text-gray-900 mb-2">Informations du quiz</h3>
                    <div className="text-sm text-gray-600 space-y-1">
                      <p>Quiz: {data.quiz.title}</p>
                      <p>Soumis le: {new Date(data.time_completed).toLocaleString('fr-FR')}</p>
                    </div>
                  </div>

                  <div>
                    <h3 className="font-semibold text-gray-900 mb-3">Réponses du trainee</h3>
                    <div className="space-y-4">
                      {data.responses.map((response: any, index: number) => (
                        <div key={response.id} className="border border-gray-200 rounded-lg p-4">
                          <h4 className="font-medium text-gray-900 mb-2">
                            Question {index + 1}: {response.question.question_text}
                          </h4>
                          <div className="bg-gray-50 rounded p-3 mb-2">
                            <p className="text-sm text-gray-700">{response.response_text}</p>
                          </div>
                          {response.question.correct_answer && (
                            <div className="text-xs text-gray-500">
                              <strong>Points clés attendus:</strong> {response.question.correct_answer}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {item.type === 'task' && data?.submission_data && (
                <div className="space-y-4">
                  <div className="bg-gray-50 border border-gray-200 rounded-lg p-4">
                    <h3 className="font-semibold text-gray-900 mb-2">Instructions de la tâche</h3>
                    <p className="text-sm text-gray-600">{data.task.description}</p>
                  </div>

                  <div>
                    <h3 className="font-semibold text-gray-900 mb-3">Soumission du trainee</h3>
                    <div className="border border-gray-200 rounded-lg p-4 bg-gray-50">
                      {data.submission_data.text && (
                        <div className="mb-3">
                          <p className="text-sm font-medium text-gray-700 mb-1">Texte:</p>
                          <p className="text-gray-900">{data.submission_data.text}</p>
                        </div>
                      )}
                      {data.submission_data.emojis && (
                        <div className="mb-3">
                          <p className="text-sm font-medium text-gray-700 mb-1">Emojis utilisés:</p>
                          <p className="text-2xl">{data.submission_data.emojis}</p>
                        </div>
                      )}
                      {data.submission_data.image_urls && data.submission_data.image_urls.length > 0 && (
                        <div>
                          <p className="text-sm font-medium text-gray-700 mb-2">Images:</p>
                          <div className="grid grid-cols-2 gap-2">
                            {data.submission_data.image_urls.map((url: string, index: number) => (
                              <img
                                key={index}
                                src={url}
                                alt={`Image ${index + 1}`}
                                className="w-full h-auto rounded border border-gray-300"
                              />
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {item.type === 'cm_task' && data?.post && (
                <div className="space-y-4">
                  <div className="bg-purple-50 border border-purple-200 rounded-lg p-4">
                    <h3 className="font-semibold text-gray-900 mb-2">Instructions de la tâche</h3>
                    <p className="text-sm text-gray-600">{data.task.description}</p>
                    {data.task.hints && (
                      <div className="mt-3 p-3 bg-gray-50 border-l-4 border-black rounded-r">
                        <p className="text-sm font-semibold text-gray-900 mb-1">Conseils donnés:</p>
                        <p className="text-sm text-gray-800">{data.task.hints}</p>
                      </div>
                    )}
                  </div>

                  <div>
                    <h3 className="font-semibold text-gray-900 mb-3">Post créé par le trainee</h3>
                    <div className="border-2 border-purple-200 rounded-xl p-5 bg-white">
                      <div className="flex items-center gap-2 mb-3 pb-3 border-b border-gray-200">
                        <div className="w-8 h-8 bg-gradient-to-br from-purple-400 to-purple-600 rounded-full"></div>
                        <div>
                          <p className="text-sm font-semibold text-gray-900">Canal de Formation</p>
                          <p className="text-xs text-gray-500">{new Date(data.post.created_at).toLocaleString('fr-FR')}</p>
                        </div>
                      </div>

                      <div className="space-y-3">
                        {data.post.content.text && (
                          <div>
                            <p className="text-sm font-medium text-gray-700 mb-1">Contenu du post:</p>
                            <div className="text-gray-900 whitespace-pre-wrap bg-gray-50 p-3 rounded">
                              {data.post.content.text}
                            </div>
                          </div>
                        )}

                        {data.post.content.images && data.post.content.images.length > 0 && (
                          <div>
                            <p className="text-sm font-medium text-gray-700 mb-2">Images:</p>
                            <div className="grid grid-cols-2 gap-2">
                              {data.post.content.images.map((img: any, index: number) => (
                                <img
                                  key={index}
                                  src={img.url}
                                  alt={img.caption || `Image ${index + 1}`}
                                  className="w-full h-auto rounded border border-gray-300"
                                />
                              ))}
                            </div>
                          </div>
                        )}

                        {data.post.content.poll && (
                          <div className="bg-gray-50 p-3 rounded">
                            <p className="text-sm font-medium text-gray-700 mb-2">Sondage:</p>
                            <p className="font-semibold text-gray-900 mb-2">{data.post.content.poll.question}</p>
                            <div className="space-y-1">
                              {data.post.content.poll.options.map((option: string, index: number) => (
                                <div key={index} className="bg-white px-3 py-2 rounded text-sm">
                                  {option}
                                </div>
                              ))}
                            </div>
                          </div>
                        )}

                        <div className="flex items-center gap-4 text-xs text-gray-500 pt-2 border-t border-gray-100">
                          <span>{data.post.view_count || 0} vues</span>
                          <span>Type: {data.post.post_type}</span>
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="bg-gray-50 border border-gray-200 rounded-lg p-4">
                    <h4 className="text-sm font-semibold text-gray-900 mb-2">Éléments requis:</h4>
                    <div className="flex flex-wrap gap-2">
                      {data.task.required_elements.text && (
                        <span className="px-2 py-1 bg-green-100 text-green-700 text-xs rounded">Texte requis</span>
                      )}
                      {data.task.required_elements.emojis && (
                        <span className="px-2 py-1 bg-yellow-100 text-yellow-700 text-xs rounded">Emojis requis</span>
                      )}
                      {data.task.required_elements.formatting && (
                        <span className="px-2 py-1 bg-blue-100 text-blue-700 text-xs rounded">Formatage requis</span>
                      )}
                      {data.task.required_elements.images && (
                        <span className="px-2 py-1 bg-purple-100 text-purple-700 text-xs rounded">Images requises</span>
                      )}
                      {data.task.required_elements.link && (
                        <span className="px-2 py-1 bg-red-100 text-red-700 text-xs rounded">Lien requis</span>
                      )}
                    </div>
                  </div>
                </div>
              )}

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Feedback pour le trainee
                </label>
                <textarea
                  value={feedback}
                  onChange={(e) => setFeedback(e.target.value)}
                  rows={4}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-black focus:border-transparent"
                  placeholder="Vos commentaires et conseils..."
                />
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
            onClick={() => handleValidate(false)}
            disabled={saving}
            className="flex items-center gap-2 px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors disabled:opacity-50"
          >
            <XCircle className="w-5 h-5" />
            Rejeter
          </button>
          <button
            onClick={() => handleValidate(true)}
            disabled={saving}
            className="flex items-center gap-2 px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors disabled:opacity-50"
          >
            <CheckCircle className="w-5 h-5" />
            Approuver
          </button>
        </div>
      </div>
    </div>
  );
}
