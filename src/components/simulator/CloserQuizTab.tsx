import { useState, useEffect } from 'react';
import { Plus, Play, Lock, CheckCircle, Clock, Edit, Trash2, Eye } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../contexts/AuthContext';
import { useNotification } from '../../contexts/NotificationContext';
import { DeleteQuizConfirmModal } from './DeleteQuizConfirmModal';

interface Quiz {
  id: string;
  title: string;
  description: string | null;
  niveau: number;
  is_published: boolean;
  created_at: string;
}

interface QuizProgress {
  current_niveau: number;
  niveau_1_completed: boolean;
  niveau_2_completed: boolean;
  niveau_3_completed: boolean;
  niveau_4_completed: boolean;
  niveau_5_completed: boolean;
}

interface PendingValidation {
  quiz_id: string;
  niveau: number;
}

export function CloserQuizTab() {
  const { user } = useAuth();
  const { showNotification } = useNotification();
  const [quizzes, setQuizzes] = useState<Quiz[]>([]);
  const [progress, setProgress] = useState<QuizProgress | null>(null);
  const [pendingValidations, setPendingValidations] = useState<PendingValidation[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [selectedQuiz, setSelectedQuiz] = useState<Quiz | null>(null);
  const [showTakeQuizModal, setShowTakeQuizModal] = useState(false);
  const [isTestMode, setIsTestMode] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [quizToDelete, setQuizToDelete] = useState<Quiz | null>(null);

  const isAdminOrFormateur = user?.role_system === 'Admin' || user?.role_system === 'Formateur';

  useEffect(() => {
    loadQuizzes();
    if (!isAdminOrFormateur) {
      loadProgress();
      loadPendingValidations();
    }
  }, []);

  const loadQuizzes = async () => {
    try {
      setLoading(true);

      console.log('[CloserQuizTab] Loading quizzes for user:', {
        userId: user?.id,
        roleSystem: user?.role_system,
        isAdminOrFormateur,
        userObject: user
      });

      if (isAdminOrFormateur) {
        console.log('[CloserQuizTab] User is admin/formateur - loading all quizzes');
        const { data, error } = await supabase
          .from('training_quizzes')
          .select('*')
          .eq('category', 'closer')
          .order('niveau');

        if (error) throw error;
        console.log('[CloserQuizTab] Loaded all quizzes:', data?.length);
        setQuizzes(data || []);
      } else {
        console.log('[CloserQuizTab] Regular user - loading assigned quizzes only');
        const { data: assignments, error: assignError } = await supabase
          .from('training_quiz_assignments')
          .select('quiz_id, training_quizzes(*)')
          .eq('user_id', user?.id);

        if (assignError) {
          console.error('[CloserQuizTab] Error loading assignments:', assignError);
          throw assignError;
        }

        console.log('[CloserQuizTab] Raw assignments:', assignments);

        const assignedQuizzes = assignments
          ?.map(a => a.training_quizzes)
          .filter((quiz): quiz is Quiz => quiz !== null && quiz.category === 'closer')
          .sort((a, b) => a.niveau - b.niveau) || [];

        console.log('[CloserQuizTab] Filtered assigned quizzes:', assignedQuizzes.length);
        setQuizzes(assignedQuizzes);
      }
    } catch (error) {
      console.error('[CloserQuizTab] Error loading quizzes:', error);
      setQuizzes([]);
    } finally {
      setLoading(false);
    }
  };

  const loadProgress = async () => {
    try {
      const { data, error } = await supabase
        .from('quiz_progression')
        .select('*')
        .eq('user_id', user?.id)
        .eq('category', 'closer')
        .maybeSingle();

      if (error && error.code !== 'PGRST116') throw error;
      setProgress(data);
    } catch (error) {
      console.error('Error loading progress:', error);
    }
  };

  const loadPendingValidations = async () => {
    try {
      const { data, error } = await supabase
        .from('quiz_completions')
        .select(`
          quiz_id,
          training_quizzes(niveau)
        `)
        .eq('user_id', user?.id)
        .eq('validation_status', 'pending')
        .eq('is_test_mode', false);

      if (error) throw error;

      const pending = (data || []).map((item: any) => ({
        quiz_id: item.quiz_id,
        niveau: item.training_quizzes?.niveau || 0,
      }));

      setPendingValidations(pending);
    } catch (error) {
      console.error('Error loading pending validations:', error);
    }
  };

  const isQuizUnlocked = (niveau: number): boolean => {
    if (isAdminOrFormateur) return true;
    if (niveau === 1) return true;
    if (!progress) return false;

    return progress.current_niveau >= niveau;
  };

  const isQuizCompleted = (niveau: number): boolean => {
    if (!progress) return false;
    const key = `niveau_${niveau}_completed` as keyof QuizProgress;
    return progress[key] as boolean;
  };

  const isQuizPending = (quizId: string): boolean => {
    return pendingValidations.some(p => p.quiz_id === quizId);
  };

  const handleDelete = (quiz: Quiz) => {
    setQuizToDelete(quiz);
    setShowDeleteModal(true);
  };

  const confirmDelete = async () => {
    if (!quizToDelete) return;

    try {
      const { error } = await supabase
        .from('training_quizzes')
        .delete()
        .eq('id', quizToDelete.id);

      if (error) throw error;
      showNotification('success', 'Quiz supprimé');
      loadQuizzes();
    } catch (error) {
      showNotification('error', 'Erreur lors de la suppression');
    } finally {
      setShowDeleteModal(false);
      setQuizToDelete(null);
    }
  };

  const handleStartQuiz = (quiz: Quiz, testMode: boolean = false) => {
    setSelectedQuiz(quiz);
    setIsTestMode(testMode);
    setShowTakeQuizModal(true);
  };

  if (loading) {
    return <div className="text-center py-12 text-gray-600">Chargement...</div>;
  }

  return (
    <>
      <div className="space-y-6">
        {isAdminOrFormateur && (
          <div className="flex justify-between items-center">
            <div>
              <h2 className="text-xl font-semibold text-gray-900">Quizzes Closer</h2>
              <p className="text-sm text-gray-600">Gérez les quizzes pour les Closers</p>
            </div>
            <button
              onClick={() => {
                setSelectedQuiz(null);
                setShowCreateModal(true);
              }}
              className="flex items-center gap-2 px-4 py-2 bg-black text-white rounded-lg hover:bg-gray-800 transition-colors"
            >
              <Plus className="w-5 h-5" />
              Nouveau quiz
            </button>
          </div>
        )}

        {!isAdminOrFormateur && (
          <div className="bg-gray-100 border border-gray-300 rounded-lg p-4">
            <h3 className="font-semibold text-black mb-2">Votre progression</h3>
            <div className="flex items-center gap-4">
              {[1, 2, 3, 4, 5].map((n) => (
                <div key={n} className="flex flex-col items-center">
                  <div
                    className={`w-10 h-10 rounded-full flex items-center justify-center font-semibold ${
                      isQuizCompleted(n)
                        ? 'bg-green-600 text-white'
                        : isQuizUnlocked(n)
                        ? 'bg-black text-white'
                        : 'bg-gray-300 text-gray-600'
                    }`}
                  >
                    {isQuizCompleted(n) ? <CheckCircle className="w-5 h-5" /> : n}
                  </div>
                  <span className="text-xs text-gray-600 mt-1">Niveau {n}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {quizzes.map((quiz) => {
            const unlocked = isQuizUnlocked(quiz.niveau);
            const completed = isQuizCompleted(quiz.niveau);
            const pending = isQuizPending(quiz.id);

            return (
              <div
                key={quiz.id}
                className={`border rounded-lg p-5 ${
                  unlocked ? 'bg-white border-gray-200' : 'bg-gray-50 border-gray-300'
                }`}
              >
                <div className="mb-4">
                  <h3 className="font-bold text-gray-900 text-lg mb-1">{quiz.title}</h3>
                  {quiz.description && (
                    <p className="text-sm text-gray-500 leading-relaxed">{quiz.description}</p>
                  )}
                </div>

                <div className="flex items-center gap-2 mb-4">
                  <span className="px-2.5 py-1 bg-gray-100 text-gray-700 rounded-md text-xs font-medium">
                    Niveau {quiz.niveau}
                  </span>
                  {!unlocked && <Lock className="w-4 h-4 text-gray-400" />}
                  {completed && <CheckCircle className="w-4 h-4 text-green-600" />}
                  {pending && <Clock className="w-4 h-4 text-yellow-600" />}
                  {!quiz.is_published && isAdminOrFormateur && (
                    <span className="px-2.5 py-1 bg-yellow-100 text-yellow-800 rounded-md text-xs font-medium">
                      Brouillon
                    </span>
                  )}
                  {pending && !isAdminOrFormateur && (
                    <span className="px-2.5 py-1 bg-yellow-100 text-yellow-800 rounded-md text-xs font-medium">
                      En attente
                    </span>
                  )}
                </div>

                <div className="flex gap-2">
                  {isAdminOrFormateur ? (
                    <>
                      <button
                        onClick={() => handleStartQuiz(quiz, true)}
                        className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 bg-black text-white hover:bg-gray-800 rounded-md transition-colors text-sm font-medium"
                      >
                        <Eye className="w-4 h-4" />
                        Tester
                      </button>
                      <button
                        onClick={() => {
                          setSelectedQuiz(quiz);
                          setShowCreateModal(true);
                        }}
                        className="flex items-center justify-center p-2.5 text-gray-600 hover:bg-gray-100 rounded-md transition-colors"
                        title="Éditer"
                      >
                        <Edit className="w-5 h-5" />
                      </button>
                      <button
                        onClick={() => handleDelete(quiz)}
                        className="flex items-center justify-center p-2.5 text-gray-600 hover:bg-gray-100 rounded-md transition-colors"
                        title="Supprimer"
                      >
                        <Trash2 className="w-5 h-5" />
                      </button>
                    </>
                  ) : (
                    <button
                      onClick={() => handleStartQuiz(quiz)}
                      disabled={!unlocked || completed || pending}
                      className={`w-full flex items-center justify-center gap-2 px-4 py-2 rounded transition-colors ${
                        completed
                          ? 'bg-gray-400 text-white cursor-not-allowed'
                          : pending
                          ? 'bg-yellow-100 text-yellow-800 cursor-not-allowed'
                          : unlocked
                          ? 'bg-black text-white hover:bg-gray-800'
                          : 'bg-gray-400 text-white cursor-not-allowed'
                      }`}
                    >
                      {pending ? (
                        <>
                          <Clock className="w-4 h-4" />
                          En attente
                        </>
                      ) : completed ? (
                        <>
                          <CheckCircle className="w-4 h-4" />
                          Terminé
                        </>
                      ) : unlocked ? (
                        <>
                          <Play className="w-4 h-4" />
                          Commencer
                        </>
                      ) : (
                        <>
                          <Play className="w-4 h-4" />
                          Commencer
                        </>
                      )}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {quizzes.length === 0 && (
          <div className="text-center py-12">
            <Clock className="w-12 h-12 text-gray-400 mx-auto mb-4" />
            <h3 className="text-lg font-medium text-gray-900 mb-2">
              Aucun quiz disponible
            </h3>
            <p className="text-gray-600">
              {isAdminOrFormateur
                ? 'Créez votre premier quiz pour commencer'
                : 'Aucun quiz n\'est disponible pour le moment'}
            </p>
          </div>
        )}
      </div>

      {showCreateModal && (
        <CreateCloserQuizModal
          quiz={selectedQuiz}
          onClose={() => {
            setShowCreateModal(false);
            setSelectedQuiz(null);
          }}
          onSuccess={() => {
            setShowCreateModal(false);
            setSelectedQuiz(null);
            loadQuizzes();
          }}
        />
      )}

      {showTakeQuizModal && selectedQuiz && (
        <TakeCloserQuizModal
          quiz={selectedQuiz}
          isTestMode={isTestMode}
          onClose={() => {
            setShowTakeQuizModal(false);
            setSelectedQuiz(null);
            if (!isTestMode) {
              loadProgress();
              loadPendingValidations();
            }
          }}
        />
      )}

      {showDeleteModal && quizToDelete && (
        <DeleteQuizConfirmModal
          quizTitle={quizToDelete.title}
          onConfirm={confirmDelete}
          onCancel={() => {
            setShowDeleteModal(false);
            setQuizToDelete(null);
          }}
        />
      )}
    </>
  );
}

interface CreateCloserQuizModalProps {
  quiz: Quiz | null;
  onClose: () => void;
  onSuccess: () => void;
}

function CreateCloserQuizModal({ quiz, onClose, onSuccess }: CreateCloserQuizModalProps) {
  const { user } = useAuth();
  const { showNotification } = useNotification();
  const [title, setTitle] = useState(quiz?.title || '');
  const [description, setDescription] = useState(quiz?.description || '');
  const [niveau, setNiveau] = useState(quiz?.niveau || 1);
  const [isPublished, setIsPublished] = useState(quiz?.is_published ?? true);
  const [questions, setQuestions] = useState<Array<{ question_text: string; points: number }>>([]);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (quiz) {
      loadQuestions();
    }
  }, [quiz]);

  const loadQuestions = async () => {
    if (!quiz) return;
    try {
      const { data } = await supabase
        .from('quiz_content_items')
        .select('*')
        .eq('quiz_id', quiz.id)
        .order('order_index');

      if (data) {
        setQuestions(data.map(q => ({ question_text: q.question_text || '', points: q.points || 1 })));
      }
    } catch (error) {
      console.error('Error loading questions:', error);
    }
  };

  const addQuestion = () => {
    setQuestions([...questions, { question_text: '', points: 1 }]);
  };

  const updateQuestion = (index: number, field: keyof typeof questions[0], value: any) => {
    const updated = [...questions];
    updated[index] = { ...updated[index], [field]: value };
    setQuestions(updated);
  };

  const removeQuestion = (index: number) => {
    setQuestions(questions.filter((_, i) => i !== index));
  };

  const handleSave = async () => {
    if (!title.trim()) {
      showNotification('error', 'Le titre est requis');
      return;
    }

    try {
      setSaving(true);

      let quizId = quiz?.id;

      if (quizId) {
        await supabase
          .from('training_quizzes')
          .update({ title, description, niveau, is_published: isPublished, updated_at: new Date().toISOString() })
          .eq('id', quizId);

        await supabase.from('quiz_content_items').delete().eq('quiz_id', quizId);
      } else {
        const { data, error } = await supabase
          .from('training_quizzes')
          .insert({
            title,
            description,
            category: 'closer',
            type: 'closer_quiz',
            niveau,
            is_published: isPublished,
            created_by: user?.id,
          })
          .select()
          .single();

        if (error) throw error;
        quizId = data.id;
      }

      if (questions.length > 0) {
        const contentItems = questions.map((q, index) => ({
          quiz_id: quizId,
          content_type: 'question',
          order_index: index,
          question_text: q.question_text,
          points: q.points,
        }));

        await supabase.from('quiz_content_items').insert(contentItems);
      }

      showNotification('success', quiz ? 'Quiz mis à jour' : 'Quiz créé');
      onSuccess();
    } catch (error: any) {
      showNotification('error', error.message || 'Erreur lors de l\'enregistrement');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-lg max-w-4xl w-full max-h-[90vh] overflow-y-auto">
        <div className="sticky top-0 bg-white border-b p-6">
          <h2 className="text-2xl font-bold text-gray-900">
            {quiz ? 'Modifier le quiz' : 'Nouveau quiz Closer'}
          </h2>
        </div>

        <div className="p-6 space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Titre *</label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-black"
              placeholder="Ex: Quiz de closing - Niveau 1"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Description</label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={3}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-black"
              placeholder="Décrivez le quiz..."
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Niveau</label>
              <select
                value={niveau}
                onChange={(e) => setNiveau(parseInt(e.target.value))}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-black"
              >
                {[1, 2, 3, 4, 5].map((n) => (
                  <option key={n} value={n}>Niveau {n}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="flex items-center gap-2 cursor-pointer mt-7">
                <input
                  type="checkbox"
                  checked={isPublished}
                  onChange={(e) => setIsPublished(e.target.checked)}
                  className="w-4 h-4 text-black border-gray-300 rounded focus:ring-black"
                />
                <span className="text-sm font-medium text-gray-700">Publié</span>
              </label>
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-3">
              <label className="block text-sm font-medium text-gray-700">Questions</label>
              <button
                onClick={addQuestion}
                className="flex items-center gap-1 px-3 py-1 bg-green-600 text-white rounded hover:bg-green-700 text-sm"
              >
                <Plus className="w-4 h-4" />
                Ajouter
              </button>
            </div>

            <div className="space-y-3">
              {questions.map((q, index) => (
                <div key={index} className="border border-gray-200 rounded-lg p-3">
                  <div className="flex items-start gap-3">
                    <div className="flex-1">
                      <textarea
                        value={q.question_text}
                        onChange={(e) => updateQuestion(index, 'question_text', e.target.value)}
                        rows={2}
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-black"
                        placeholder="Question..."
                      />
                      <div className="mt-2">
                        <label className="text-xs text-gray-600">Points</label>
                        <input
                          type="number"
                          value={q.points}
                          onChange={(e) => updateQuestion(index, 'points', parseInt(e.target.value) || 1)}
                          className="w-20 px-2 py-1 border border-gray-300 rounded focus:ring-2 focus:ring-black text-sm"
                        />
                      </div>
                    </div>
                    <button
                      onClick={() => removeQuestion(index)}
                      className="text-red-600 hover:text-red-800"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="sticky bottom-0 bg-white border-t p-6 flex justify-end gap-3">
          <button
            onClick={onClose}
            className="px-4 py-2 text-gray-700 hover:bg-gray-100 rounded-lg"
            disabled={saving}
          >
            Annuler
          </button>
          <button
            onClick={handleSave}
            disabled={saving}
            className="px-4 py-2 bg-black text-white rounded-lg hover:bg-gray-800 disabled:opacity-50"
          >
            {saving ? 'Enregistrement...' : 'Enregistrer'}
          </button>
        </div>
      </div>
    </div>
  );
}

interface TakeCloserQuizModalProps {
  quiz: Quiz;
  isTestMode: boolean;
  onClose: () => void;
}

function TakeCloserQuizModal({ quiz, isTestMode, onClose }: TakeCloserQuizModalProps) {
  const { user } = useAuth();
  const { showNotification } = useNotification();
  const [questions, setQuestions] = useState<any[]>([]);
  const [answers, setAnswers] = useState<{ [key: string]: string }>({});
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    loadQuestions();
  }, []);

  const loadQuestions = async () => {
    try {
      const { data, error } = await supabase
        .from('quiz_content_items')
        .select('*')
        .eq('quiz_id', quiz.id)
        .order('order_index');

      if (error) throw error;
      setQuestions(data || []);
    } catch (error) {
      console.error('Error loading questions:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async () => {
    try {
      setSubmitting(true);

      const totalPoints = questions.reduce((sum, q) => sum + (q.points || 1), 0);

      const { data: completion, error: completionError } = await supabase
        .from('quiz_completions')
        .insert({
          user_id: user?.id,
          quiz_id: quiz.id,
          score: 0,
          total_possible: totalPoints,
          percentage: 0,
          passed: false,
          is_test_mode: isTestMode,
          validation_status: 'pending',
        })
        .select()
        .single();

      if (completionError) throw completionError;

      const responses = questions.map((q) => ({
        completion_id: completion.id,
        content_item_id: q.id,
        user_answer: answers[q.id] || '',
        points_earned: 0,
      }));

      await supabase.from('quiz_answer_responses').insert(responses);

      showNotification(
        'success',
        isTestMode ? 'Test terminé' : 'Quiz soumis pour validation'
      );
      onClose();
    } catch (error: any) {
      showNotification('error', error.message || 'Erreur lors de la soumission');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
        <div className="bg-white rounded-lg p-8">
          <div className="text-gray-600">Chargement...</div>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-lg max-w-4xl w-full max-h-[90vh] overflow-y-auto">
        <div className="sticky top-0 bg-white border-b p-6">
          <h2 className="text-2xl font-bold text-gray-900">{quiz.title}</h2>
          {isTestMode && (
            <span className="inline-block mt-2 px-3 py-1 bg-yellow-100 text-yellow-800 rounded text-sm font-medium">
              Mode Test
            </span>
          )}
        </div>

        <div className="p-6 space-y-6">
          {questions.map((question, index) => (
            <div key={question.id} className="border border-gray-200 rounded-lg p-4">
              <h3 className="font-semibold text-gray-900 mb-3">
                Question {index + 1} ({question.points} point{question.points > 1 ? 's' : ''})
              </h3>
              <p className="text-gray-700 mb-3">{question.question_text}</p>
              <textarea
                value={answers[question.id] || ''}
                onChange={(e) => setAnswers({ ...answers, [question.id]: e.target.value })}
                rows={4}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-black"
                placeholder="Votre réponse..."
              />
            </div>
          ))}
        </div>

        <div className="sticky bottom-0 bg-white border-t p-6 flex justify-end">
          <button
            onClick={handleSubmit}
            disabled={submitting}
            className="px-4 py-2 bg-black text-white rounded-lg hover:bg-gray-800 disabled:opacity-50"
          >
            {submitting ? 'Soumission...' : isTestMode ? 'Terminer le test' : 'Soumettre'}
          </button>
        </div>
      </div>
    </div>
  );
}
