import { useState, useEffect } from 'react';
import { Clock, CheckCircle, XCircle, Eye, User } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../contexts/AuthContext';
import { useNotification } from '../../contexts/NotificationContext';

interface ValidationItem {
  id: string;
  user_id: string;
  quiz_id: string;
  first_name: string;
  last_name: string;
  email: string;
  role_system: string;
  quiz_title: string;
  category: string;
  niveau: number;
  score: number;
  percentage: number;
  completed_at: string;
  validation_status: string;
  is_simulator_attempt?: boolean;
}

interface ValidationTabProps {
  categoryKey?: string;
}

export function ValidationTab({ categoryKey }: ValidationTabProps) {
  const { user } = useAuth();
  const { showNotification } = useNotification();
  const [validationQueue, setValidationQueue] = useState<ValidationItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedItem, setSelectedItem] = useState<ValidationItem | null>(null);
  const [showDetailModal, setShowDetailModal] = useState(false);
  const [responses, setResponses] = useState<any[]>([]);
  const [feedback, setFeedback] = useState('');
  const [validating, setValidating] = useState(false);
  const [categoryMap, setCategoryMap] = useState<Record<string, string>>({});

  useEffect(() => {
    loadSubRoles();
    loadValidationQueue();
  }, [categoryKey]);

  const loadSubRoles = async () => {
    try {
      const { data, error } = await supabase
        .from('sub_roles')
        .select('category_key, display_name');

      if (error) throw error;

      const map: Record<string, string> = {};
      data?.forEach((role) => {
        map[role.category_key] = role.display_name;
      });
      setCategoryMap(map);
    } catch (error) {
      console.error('Error loading sub roles:', error);
    }
  };

  const loadValidationQueue = async () => {
    try {
      setLoading(true);

      const [newQuizzes, oldQuizzes] = await Promise.all([
        supabase
          .from('quiz_validation_queue')
          .select('*')
          .order('completed_at', { ascending: false }),
        supabase
          .from('simulator_quiz_attempts')
          .select(`
            id,
            quiz_id,
            trainee_id,
            status,
            time_completed,
            simulator_quizzes(title, niveau),
            trainee:users!trainee_id(first_name, last_name, email, role_system)
          `)
          .eq('status', 'pending_validation')
          .order('time_completed', { ascending: false })
      ]);

      const newItems: ValidationItem[] = (newQuizzes.data || []).map((item: any) => ({
        id: item.id,
        user_id: item.user_id,
        quiz_id: item.quiz_id,
        first_name: item.first_name,
        last_name: item.last_name,
        email: item.email,
        role_system: item.role_system,
        quiz_title: item.quiz_title,
        category: item.category,
        niveau: item.niveau,
        score: item.score || 0,
        percentage: item.percentage || 0,
        completed_at: item.completed_at,
        validation_status: item.validation_status,
      }));

      const oldItems: ValidationItem[] = (oldQuizzes.data || []).map((item: any) => ({
        id: item.id,
        user_id: item.trainee_id,
        quiz_id: item.quiz_id,
        first_name: item.trainee?.first_name || '',
        last_name: item.trainee?.last_name || '',
        email: item.trainee?.email || '',
        role_system: item.trainee?.role_system || 'Closer',
        quiz_title: item.simulator_quizzes?.title || '',
        category: 'closer',
        niveau: item.simulator_quizzes?.niveau || 1,
        score: 0,
        percentage: 0,
        completed_at: item.time_completed,
        validation_status: 'pending',
        is_simulator_attempt: true,
      }));

      const allItems = [...newItems, ...oldItems].sort((a, b) =>
        new Date(b.completed_at).getTime() - new Date(a.completed_at).getTime()
      );

      const filteredItems = categoryKey
        ? allItems.filter(item => item.category === categoryKey)
        : allItems;

      setValidationQueue(filteredItems);
    } catch (error) {
      console.error('Error loading validation queue:', error);
      showNotification('error', 'Erreur lors du chargement des validations');
    } finally {
      setLoading(false);
    }
  };

  const loadResponses = async (item: ValidationItem) => {
    try {
      if (item.is_simulator_attempt) {
        const { data, error } = await supabase
          .from('simulator_quiz_responses')
          .select(`
            *,
            question:simulator_quiz_questions(*)
          `)
          .eq('attempt_id', item.id)
          .order('created_at');

        if (error) throw error;

        const formattedData = (data || []).map((r: any) => ({
          id: r.id,
          user_answer: r.response_text,
          points_earned: 0,
          content_item: {
            question_text: r.question?.question_text || '',
            points: r.question?.points || 1,
          }
        }));

        setResponses(formattedData);
      } else {
        const { data, error } = await supabase
          .from('quiz_answer_responses')
          .select(`
            *,
            content_item:quiz_content_items(
              question_text,
              points,
              video_url,
              image_url,
              document_url
            )
          `)
          .eq('completion_id', item.id)
          .order('created_at');

        if (error) throw error;
        setResponses(data || []);
      }
    } catch (error) {
      console.error('Error loading responses:', error);
    }
  };

  const handleViewDetails = async (item: ValidationItem) => {
    setSelectedItem(item);
    setFeedback('');
    await loadResponses(item);
    setShowDetailModal(true);
  };

  const handleValidate = async (status: 'approved' | 'rejected') => {
    if (!selectedItem) return;

    try {
      setValidating(true);

      if (selectedItem.is_simulator_attempt) {
        const { error } = await supabase
          .from('simulator_quiz_attempts')
          .update({
            status: status,
            feedback: feedback || null,
            validated_by: user?.id,
            validated_at: new Date().toISOString(),
          })
          .eq('id', selectedItem.id);

        if (error) throw error;
      } else {
        const { error } = await supabase
          .from('quiz_completions')
          .update({
            validation_status: status,
            validated_by: user?.id,
            validated_at: new Date().toISOString(),
            validation_feedback: feedback || null,
          })
          .eq('id', selectedItem.id);

        if (error) throw error;
      }

      showNotification(
        'success',
        status === 'approved' ? 'Quiz approuvé avec succès' : 'Quiz rejeté'
      );
      setShowDetailModal(false);
      setSelectedItem(null);
      setResponses([]);
      setFeedback('');
      loadValidationQueue();
    } catch (error: any) {
      showNotification('error', 'Erreur lors de la validation');
      console.error('Error validating:', error);
    } finally {
      setValidating(false);
    }
  };

  const getCategoryLabel = (category: string) => {
    return categoryMap[category] || category;
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-gray-600">Chargement...</div>
      </div>
    );
  }

  return (
    <>
      <div className="space-y-4">
        {validationQueue.length === 0 ? (
          <div className="text-center py-12">
            <CheckCircle className="w-12 h-12 text-gray-400 mx-auto mb-4" />
            <h3 className="text-lg font-medium text-gray-900 mb-2">
              Aucune validation en attente
            </h3>
            <p className="text-gray-600">
              Tous les quizzes ont été validés
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {validationQueue.map((item) => (
              <div
                key={item.id}
                className="bg-white border border-gray-200 rounded-lg p-4 hover:shadow-md transition-shadow"
              >
                <div className="flex items-center justify-between">
                  <div className="flex-1">
                    <div className="flex items-center gap-3 mb-2">
                      <div className="w-10 h-10 bg-blue-100 rounded-full flex items-center justify-center">
                        <User className="w-5 h-5 text-blue-600" />
                      </div>
                      <div>
                        <h3 className="font-semibold text-gray-900">
                          {item.first_name} {item.last_name}
                        </h3>
                        <p className="text-sm text-gray-600">{item.email}</p>
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-2 ml-13">
                      <span className="px-2 py-1 bg-blue-100 text-blue-800 rounded text-xs font-medium">
                        {getCategoryLabel(item.category)}
                      </span>
                      <span className="px-2 py-1 bg-gray-100 text-gray-800 rounded text-xs font-medium">
                        Niveau {item.niveau || 1}
                      </span>
                    </div>
                    <p className="text-sm text-gray-700 mt-2 ml-13">{item.quiz_title}</p>
                    <div className="flex items-center gap-1 text-xs text-gray-500 mt-1 ml-13">
                      <Clock className="w-3 h-3" />
                      {new Date(item.completed_at).toLocaleString('fr-FR')}
                    </div>
                  </div>
                  <button
                    onClick={() => handleViewDetails(item)}
                    className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
                  >
                    <Eye className="w-4 h-4" />
                    Voir & Valider
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {showDetailModal && selectedItem && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg max-w-4xl w-full max-h-[90vh] overflow-y-auto">
            <div className="sticky top-0 bg-white border-b p-6 z-10">
              <h2 className="text-2xl font-bold text-gray-900">
                Validation - {selectedItem.first_name} {selectedItem.last_name}
              </h2>
              <p className="text-gray-600 mt-1">{selectedItem.quiz_title}</p>
              <div className="flex gap-2 mt-2">
                <span className="px-2 py-1 bg-blue-100 text-blue-800 rounded text-sm font-medium">
                  {getCategoryLabel(selectedItem.category)}
                </span>
                <span className="px-2 py-1 bg-gray-100 text-gray-800 rounded text-sm font-medium">
                  Niveau {selectedItem.niveau || 1}
                </span>
              </div>
            </div>

            <div className="p-6 space-y-4">
              {responses.map((response, index) => (
                <div key={response.id} className="border border-gray-200 rounded-lg p-4">
                  <h4 className="font-medium text-gray-900 mb-2">Question {index + 1}</h4>
                  {response.content_item?.question_text && (
                    <p className="text-gray-700 mb-3">{response.content_item.question_text}</p>
                  )}

                  {response.content_item?.video_url && (
                    <div className="mb-3 border border-gray-200 rounded-lg overflow-hidden">
                      <div className="aspect-video">
                        {response.content_item.video_url.includes('youtube') ? (
                          <iframe
                            src={response.content_item.video_url.replace('watch?v=', 'embed/')}
                            className="w-full h-full"
                            allowFullScreen
                          />
                        ) : (
                          <video
                            src={response.content_item.video_url}
                            controls
                            className="w-full h-full"
                          />
                        )}
                      </div>
                    </div>
                  )}

                  {response.content_item?.image_url && (
                    <div className="mb-3 border border-gray-200 rounded-lg overflow-hidden">
                      <img
                        src={response.content_item.image_url}
                        alt="Question attachment"
                        className="w-full h-auto"
                      />
                    </div>
                  )}

                  {response.content_item?.document_url && (
                    <div className="mb-3 border border-gray-200 rounded-lg p-3 bg-gray-50">
                      <a
                        href={response.content_item.document_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-blue-600 hover:underline text-sm"
                      >
                        Voir le document
                      </a>
                    </div>
                  )}

                  {response.user_answer === '[Pas de réponse - Temps écoulé]' ? (
                    <div className="bg-red-50 border border-red-200 rounded p-3">
                      <p className="text-sm font-medium text-red-900 mb-1">Réponse:</p>
                      <p className="text-red-700 italic">⏰ Aucune réponse - Le temps imparti est écoulé</p>
                    </div>
                  ) : (
                    <div className="bg-blue-50 border border-blue-200 rounded p-3">
                      <p className="text-sm font-medium text-blue-900 mb-1">Réponse:</p>
                      <p className="text-gray-800">
                        {response.user_answer && response.user_answer.trim() ?
                          response.user_answer :
                          <em className="text-gray-500">Pas de réponse</em>
                        }
                      </p>
                    </div>
                  )}
                </div>
              ))}

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Feedback (optionnel)
                </label>
                <textarea
                  value={feedback}
                  onChange={(e) => setFeedback(e.target.value)}
                  rows={4}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  placeholder="Ajoutez un commentaire pour le candidat..."
                />
              </div>
            </div>

            <div className="sticky bottom-0 bg-white border-t p-6 flex justify-end gap-3">
              <button
                onClick={() => setShowDetailModal(false)}
                className="px-4 py-2 text-gray-700 hover:bg-gray-100 rounded-lg transition-colors"
                disabled={validating}
              >
                Annuler
              </button>
              <button
                onClick={() => handleValidate('rejected')}
                disabled={validating}
                className="flex items-center gap-2 px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors disabled:opacity-50"
              >
                <XCircle className="w-5 h-5" />
                Rejeter
              </button>
              <button
                onClick={() => handleValidate('approved')}
                disabled={validating}
                className="flex items-center gap-2 px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors disabled:opacity-50"
              >
                <CheckCircle className="w-5 h-5" />
                Approuver
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
