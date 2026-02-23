import { useState, useEffect } from 'react';
import { Plus, Edit, Trash2, Eye, Users, TestTube } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useNotification } from '../../contexts/NotificationContext';
import { TelegramQuizInterface } from './TelegramQuizInterface';
import { CreateQuizModal } from './CreateQuizModal';
import { EditQuizModal } from './EditQuizModal';
import { DeleteQuizConfirmModal } from './DeleteQuizConfirmModal';

interface Quiz {
  id: string;
  title: string;
  description: string;
  niveau: number;
  passing_score: number;
  order_index: number;
  is_active: boolean;
  created_at: string;
}

interface Question {
  id: string;
  question_text: string;
  question_type: string;
  correct_answer?: string;
  hints: string | null;
  points: number;
  timer_seconds: number;
  order_index: number;
  options?: string[];
}

interface SubRole {
  id: string;
  name: string;
  display_name: string;
  quiz_type: 'closer_quiz' | 'general_quiz';
  category_key: string;
}

interface CloserQuizManagementProps {
  subRole: SubRole;
}

export function CloserQuizManagement({ subRole }: CloserQuizManagementProps) {
  const { showNotification } = useNotification();
  const [quizzes, setQuizzes] = useState<Quiz[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [selectedQuiz, setSelectedQuiz] = useState<Quiz | null>(null);
  const [testMode, setTestMode] = useState<{ quiz: Quiz; questions: Question[] } | null>(null);
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [responses, setResponses] = useState<{ [key: string]: string }>({});
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [quizToDelete, setQuizToDelete] = useState<Quiz | null>(null);

  useEffect(() => {
    loadQuizzes();
  }, [subRole.id]);

  const loadQuizzes = async () => {
    try {
      setLoading(true);
      const { data, error } = await supabase
        .from('simulator_quizzes')
        .select('*')
        .eq('sub_role_id', subRole.id)
        .order('niveau', { ascending: true })
        .order('order_index', { ascending: true });

      if (error) throw error;
      setQuizzes(data || []);
    } catch (error) {
      console.error('Error loading quizzes:', error);
      showNotification('error', 'Erreur lors du chargement des quizzes');
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = (quiz: Quiz) => {
    setQuizToDelete(quiz);
    setShowDeleteModal(true);
  };

  const confirmDelete = async () => {
    if (!quizToDelete) return;

    try {
      const { error } = await supabase
        .from('simulator_quizzes')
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

  const handleToggleActive = async (quiz: Quiz) => {
    try {
      const { error } = await supabase
        .from('simulator_quizzes')
        .update({ is_active: !quiz.is_active })
        .eq('id', quiz.id);

      if (error) throw error;
      showNotification('success', quiz.is_active ? 'Quiz désactivé' : 'Quiz activé');
      loadQuizzes();
    } catch (error) {
      showNotification('error', 'Erreur lors de la mise à jour');
    }
  };

  const handleTestQuiz = async (quiz: Quiz) => {
    try {
      const { data: questionsData, error } = await supabase
        .from('simulator_quiz_questions')
        .select('*')
        .eq('quiz_id', quiz.id)
        .order('order_index', { ascending: true });

      if (error) throw error;

      const questionsWithOptions = await Promise.all(
        (questionsData || []).map(async (q) => {
          if (q.question_type === 'multiple_choice') {
            const { data: options } = await supabase
              .from('simulator_quiz_options')
              .select('option_text')
              .eq('question_id', q.id)
              .order('order_index');

            return { ...q, options: options?.map((o) => o.option_text) || [] };
          }
          return q;
        })
      );

      setCurrentQuestionIndex(0);
      setResponses({});
      setTestMode({ quiz, questions: questionsWithOptions });
    } catch (error) {
      console.error('Error loading quiz:', error);
      showNotification('error', 'Erreur lors du chargement du quiz');
    }
  };

  const handleTestSubmitResponse = (questionId: string, response: string) => {
    setResponses(prev => ({ ...prev, [questionId]: response }));
  };

  const handleTestQuestionAdvance = () => {
    if (testMode && currentQuestionIndex < testMode.questions.length - 1) {
      setCurrentQuestionIndex(currentQuestionIndex + 1);
    }
  };

  const handleTestComplete = () => {
    setTestMode(null);
    setCurrentQuestionIndex(0);
    setResponses({});
    showNotification('info', 'Test terminé (aucune donnée enregistrée)');
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-gray-600">Chargement...</div>
      </div>
    );
  }

  if (testMode) {
    return (
      <TelegramQuizInterface
        quizTitle={testMode.quiz.title}
        questions={testMode.questions}
        timeRemaining={null}
        onBack={handleTestComplete}
        onSubmitResponse={handleTestSubmitResponse}
        onQuestionAdvance={handleTestQuestionAdvance}
        onComplete={handleTestComplete}
        currentQuestionIndex={currentQuestionIndex}
      />
    );
  }

  return (
    <>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-xl font-semibold text-gray-900">Quizzes Closer (Telegram)</h2>
            <p className="text-sm text-gray-600">
              Gérez les quizzes de simulation Telegram pour les Closers
            </p>
          </div>
          <button
            onClick={() => setShowCreateModal(true)}
            className="flex items-center gap-2 px-4 py-2 bg-black text-white rounded-lg hover:bg-gray-800 transition-colors"
          >
            <Plus className="w-5 h-5" />
            Nouveau quiz
          </button>
        </div>

        {quizzes.length === 0 ? (
          <div className="text-center py-12 bg-gray-50 rounded-lg border-2 border-dashed border-gray-300">
            <Users className="w-12 h-12 text-gray-400 mx-auto mb-4" />
            <h3 className="text-lg font-medium text-gray-900 mb-2">Aucun quiz</h3>
            <p className="text-gray-600 mb-4">
              Créez votre premier quiz pour commencer
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {quizzes.map((quiz) => (
              <div
                key={quiz.id}
                className="border rounded-lg p-5 bg-white border-gray-200"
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
                  {!quiz.is_active && (
                    <span className="px-2.5 py-1 bg-gray-200 text-gray-700 rounded-md text-xs font-medium">
                      Inactif
                    </span>
                  )}
                </div>

                <div className="flex gap-2">
                  <button
                    onClick={() => handleTestQuiz(quiz)}
                    className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 bg-black text-white hover:bg-gray-800 rounded-md transition-colors text-sm font-medium"
                  >
                    <Eye className="w-4 h-4" />
                    Tester
                  </button>
                  <button
                    onClick={() => {
                      setSelectedQuiz(quiz);
                      setShowEditModal(true);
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
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {showCreateModal && (
        <CreateQuizModal
          subRole={subRole}
          onClose={() => setShowCreateModal(false)}
          onSuccess={() => {
            setShowCreateModal(false);
            loadQuizzes();
          }}
        />
      )}

      {showEditModal && selectedQuiz && (
        <EditQuizModal
          quiz={selectedQuiz}
          subRole={subRole}
          onClose={() => {
            setShowEditModal(false);
            setSelectedQuiz(null);
          }}
          onSuccess={() => {
            setShowEditModal(false);
            setSelectedQuiz(null);
            loadQuizzes();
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
