import { useState, useEffect } from 'react';
import { Clock, AlertCircle, Award, Eye, TestTube, CheckCircle, Lock, Play } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useNotification } from '../../contexts/NotificationContext';
import { useAuth } from '../../contexts/AuthContext';
import { TelegramQuizInterface } from './TelegramQuizInterface';
import { ViewQuizResponsesModal } from './ViewQuizResponsesModal';

interface Quiz {
  id: string;
  title: string;
  description: string;
  niveau: number;
  passing_score: number;
  order_index: number;
  attemptStatus?: 'available' | 'in_progress' | 'pending_validation' | 'approved' | 'rejected' | 'locked';
  attemptFeedback?: string;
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

interface CloserSimulatorProps {
  subRole: SubRole;
}

export function CloserSimulator({ subRole }: CloserSimulatorProps) {
  const { user } = useAuth();
  const { showNotification } = useNotification();
  const [quizzes, setQuizzes] = useState<Quiz[]>([]);
  const [selectedQuiz, setSelectedQuiz] = useState<Quiz | null>(null);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [attemptId, setAttemptId] = useState<string | null>(null);
  const [timeRemaining, setTimeRemaining] = useState<number | null>(null);
  const [isActive, setIsActive] = useState(false);
  const [isTestMode, setIsTestMode] = useState(false);
  const [responses, setResponses] = useState<Record<string, string>>({});
  const [viewResponseModal, setViewResponseModal] = useState<{
    isOpen: boolean;
    quizTitle: string;
    attemptId: string;
  } | null>(null);
  const [quizResponses, setQuizResponses] = useState<any[]>([]);
  const [niveauProgress, setNiveauProgress] = useState<{
    current_niveau: number;
    niveau_1_validated: boolean;
    niveau_2_validated: boolean;
    niveau_3_validated: boolean;
    niveau_4_validated: boolean;
    niveau_5_validated: boolean;
  } | null>(null);

  const isAdminOrFormateur = user?.role_system === 'Admin' || user?.role_system === 'Formateur';

  useEffect(() => {
    loadQuizzes();

    const progressSubscription = supabase
      .channel('closer_progress_changes')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'closer_niveau_progress',
          filter: `user_id=eq.${user?.id}`,
        },
        () => {
          loadQuizzes();
        }
      )
      .subscribe();

    return () => {
      progressSubscription.unsubscribe();
    };
  }, [user?.id, subRole.id]);

  useEffect(() => {
    if (isActive && timeRemaining !== null && timeRemaining > 0) {
      const timer = setTimeout(() => {
        setTimeRemaining(timeRemaining - 1);
      }, 1000);
      return () => clearTimeout(timer);
    } else if (timeRemaining === 0) {
      handleTimeUp();
    }
  }, [timeRemaining, isActive]);

  const loadQuizzes = async () => {
    try {
      const { data: progressData } = await supabase
        .from('closer_niveau_progress')
        .select('*')
        .eq('user_id', user?.id)
        .maybeSingle();

      let progress = progressData;
      if (!progress && user?.id) {
        const { data: newProgress } = await supabase
          .from('closer_niveau_progress')
          .insert({ user_id: user.id, current_niveau: 1 })
          .select()
          .single();
        progress = newProgress;
      }

      setNiveauProgress(progress);

      console.log('[CloserSimulator] Loading quizzes for user:', {
        userId: user?.id,
        roleSystem: user?.role_system,
        isAdminOrFormateur
      });

      let quizzesData;

      if (isAdminOrFormateur) {
        // Admins and Formateurs see all quizzes for the sub role
        console.log('[CloserSimulator] Admin/Formateur - loading all quizzes for sub role:', subRole.id);
        const { data, error: quizzesError } = await supabase
          .from('simulator_quizzes')
          .select('*')
          .eq('sub_role_id', subRole.id)
          .eq('is_active', true)
          .order('niveau', { ascending: true })
          .order('order_index', { ascending: true });

        if (quizzesError) throw quizzesError;
        quizzesData = data;
      } else {
        // Regular users only see assigned quizzes for their sub role
        console.log('[CloserSimulator] Regular user - loading assigned quizzes for sub role:', subRole.id);
        const { data: assignments, error: assignError } = await supabase
          .from('simulator_quiz_assignments')
          .select('quiz_id, simulator_quizzes!inner(*)')
          .eq('user_id', user?.id)
          .eq('simulator_quizzes.sub_role_id', subRole.id);

        if (assignError) throw assignError;

        console.log('[CloserSimulator] Assignments found:', assignments?.length || 0);

        quizzesData = assignments
          ?.map(a => a.simulator_quizzes)
          .filter(quiz => quiz !== null && quiz.is_active)
          .sort((a, b) => {
            if (a.niveau === b.niveau) return a.order_index - b.order_index;
            return a.niveau - b.niveau;
          }) || [];
      }

      const { data: attempts, error: attemptsError } = await supabase
        .from('simulator_quiz_attempts')
        .select('quiz_id, status, feedback')
        .eq('trainee_id', user?.id)
        .order('created_at', { ascending: false });

      if (attemptsError) throw attemptsError;

      const attemptsByQuiz = new Map();
      attempts?.forEach((attempt: any) => {
        if (!attemptsByQuiz.has(attempt.quiz_id)) {
          attemptsByQuiz.set(attempt.quiz_id, attempt);
        }
      });

      const quizzesWithStatus = (quizzesData || []).map((quiz: any) => {
        const attempt = attemptsByQuiz.get(quiz.id);
        let attemptStatus: Quiz['attemptStatus'] = 'available';

        if (progress && quiz.niveau > progress.current_niveau) {
          attemptStatus = 'locked';
        } else if (attempt) {
          if (attempt.status === 'in_progress') attemptStatus = 'in_progress';
          else if (attempt.status === 'pending_validation') attemptStatus = 'pending_validation';
          else if (attempt.status === 'approved') attemptStatus = 'approved';
          else if (attempt.status === 'rejected') attemptStatus = 'rejected';
        }

        return {
          ...quiz,
          attemptStatus,
          attemptFeedback: attempt?.feedback,
        };
      });

      setQuizzes(quizzesWithStatus);
    } catch (error) {
      console.error('Error loading quizzes:', error);
      showNotification('error', 'Erreur lors du chargement des quizzes');
    }
  };

  const startQuiz = async (quiz: Quiz, testMode = false) => {
    if (!testMode) {
      if (quiz.attemptStatus === 'pending_validation') {
        showNotification('info', 'Quiz en attente de validation par votre formateur');
        return;
      }

      if (quiz.attemptStatus === 'approved') {
        showNotification('info', 'Vous avez déjà complété ce quiz avec succès');
        return;
      }

      if (quiz.attemptStatus === 'in_progress') {
        showNotification('warning', 'Un quiz est déjà en cours. Réinitialisation...');
        await resetStuckQuiz(quiz.id);
      }
    }

    setIsTestMode(testMode);

    try {
      const { data: questionsData, error: questionsError } = await supabase
        .from('simulator_quiz_questions')
        .select('*')
        .eq('quiz_id', quiz.id)
        .order('order_index');

      if (questionsError) throw questionsError;

      const questionsWithOptions = (questionsData || []).map((q: any) => {
        if (q.question_type === 'multiple_choice' && q.correct_answer) {
          try {
            const options = JSON.parse(q.correct_answer);
            if (Array.isArray(options)) {
              return { ...q, options };
            }
          } catch (e) {
            const options = q.correct_answer.split('|').map((opt: string) => opt.trim());
            return { ...q, options };
          }
        }
        return q;
      });

      if (!testMode) {
        const { data: attempt, error: attemptError } = await supabase
          .from('simulator_quiz_attempts')
          .insert({
            quiz_id: quiz.id,
            trainee_id: user?.id,
            status: 'in_progress',
          })
          .select()
          .single();

        if (attemptError) throw attemptError;
        setAttemptId(attempt.id);
      } else {
        setAttemptId(null);
      }

      setSelectedQuiz(quiz);
      setQuestions(questionsWithOptions);
      setCurrentQuestionIndex(0);
      setTimeRemaining(null);
      setIsActive(true);
    } catch (error) {
      console.error('Error starting quiz:', error);
      showNotification('error', 'Erreur lors du démarrage du quiz');
    }
  };

  const resetStuckQuiz = async (quizId: string) => {
    try {
      const { error } = await supabase
        .from('simulator_quiz_attempts')
        .update({ status: 'rejected' })
        .eq('quiz_id', quizId)
        .eq('trainee_id', user?.id)
        .eq('status', 'in_progress');

      if (error) throw error;
      await loadQuizzes();
    } catch (error) {
      console.error('Error resetting quiz:', error);
    }
  };

  const handleSubmitResponse = async (questionId: string, response: string) => {
    const newResponses = { ...responses, [questionId]: response };
    setResponses(newResponses);

    if (!isTestMode && attemptId) {
      try {
        await supabase.from('simulator_quiz_responses').insert({
          attempt_id: attemptId,
          question_id: questionId,
          response_text: response,
        });
      } catch (error) {
        console.error('Error saving response:', error);
        showNotification('error', 'Erreur lors de l\'enregistrement de la réponse');
      }
    }
  };

  const handleQuestionAdvance = () => {
    if (currentQuestionIndex < questions.length - 1) {
      setCurrentQuestionIndex(currentQuestionIndex + 1);
    }
  };

  const handleQuizComplete = async () => {
    await completeQuiz();
  };

  const completeQuiz = async () => {
    setIsActive(false);

    if (isTestMode) {
      showNotification('success', 'Test terminé (aucune donnée enregistrée)');
      setTimeout(() => {
        resetSimulator();
      }, 2000);
      return;
    }

    try {
      await supabase
        .from('simulator_quiz_attempts')
        .update({
          status: 'pending_validation',
          time_completed: new Date().toISOString(),
        })
        .eq('id', attemptId);

      showNotification('success', 'Quiz complété et soumis pour validation');
      setTimeout(() => {
        resetSimulator();
      }, 3000);
    } catch (error) {
      console.error('Error completing quiz:', error);
      showNotification('error', 'Erreur lors de la soumission');
    }
  };

  const handleTimeUp = async () => {
    setIsActive(false);
    showNotification('warning', 'Temps écoulé ! Le quiz est automatiquement soumis.');
    await completeQuiz();
  };

  const resetSimulator = () => {
    setSelectedQuiz(null);
    setQuestions([]);
    setCurrentQuestionIndex(0);
    setAttemptId(null);
    setTimeRemaining(null);
    setIsActive(false);
    setIsTestMode(false);
    setResponses({});
    loadQuizzes();
  };

  const viewPendingResponses = async (quiz: Quiz) => {
    try {
      const { data: attemptData, error: attemptError } = await supabase
        .from('simulator_quiz_attempts')
        .select('id, time_completed')
        .eq('quiz_id', quiz.id)
        .eq('trainee_id', user?.id)
        .eq('status', 'pending_validation')
        .order('created_at', { ascending: false })
        .maybeSingle();

      if (attemptError) throw attemptError;
      if (!attemptData) {
        showNotification('error', 'Aucune tentative trouvée');
        return;
      }

      const { data: responsesData, error: responsesError } = await supabase
        .from('simulator_quiz_responses')
        .select(`
          response_text,
          question:simulator_quiz_questions(
            question_text,
            question_type,
            order_index
          )
        `)
        .eq('attempt_id', attemptData.id)
        .order('created_at');

      if (responsesError) throw responsesError;

      const formattedResponses = (responsesData || []).map((r: any) => ({
        question_text: r.question?.question_text || '',
        response_text: r.response_text,
        question_type: r.question?.question_type || '',
        order_index: r.question?.order_index || 0,
      }));

      setQuizResponses(formattedResponses);
      setViewResponseModal({
        isOpen: true,
        quizTitle: quiz.title,
        attemptId: attemptData.id,
      });
    } catch (error) {
      console.error('Error loading quiz responses:', error);
      showNotification('error', 'Erreur lors du chargement des réponses');
    }
  };

  if (!selectedQuiz) {
    return (
      <>
        {viewResponseModal && (
          <ViewQuizResponsesModal
            quizTitle={viewResponseModal.quizTitle}
            responses={quizResponses}
            submittedAt={new Date().toISOString()}
            onClose={() => {
              setViewResponseModal(null);
              setQuizResponses([]);
            }}
          />
        )}

        <div className="space-y-6">
        <div className="text-center">
          <h1 className="text-3xl font-bold text-gray-900 mb-2">Simulateur de Vente Closer</h1>
          <p className="text-gray-600">
            Entraînez-vous à des scénarios de vente réalistes dans une interface type Telegram
          </p>
        </div>

        {!isAdminOrFormateur && (
          <div className="bg-gray-100 border border-gray-300 rounded-lg p-4">
            <h3 className="font-semibold text-black mb-2">Votre progression</h3>
            <div className="flex items-center gap-4">
              {[1, 2, 3, 4, 5].map((n) => {
                const isCompleted = niveauProgress?.[`niveau_${n}_validated` as keyof typeof niveauProgress] as boolean;
                const isUnlocked = niveauProgress ? niveauProgress.current_niveau >= n : n === 1;
                return (
                  <div key={n} className="flex flex-col items-center">
                    <div
                      className={`w-10 h-10 rounded-full flex items-center justify-center font-semibold ${
                        isCompleted
                          ? 'bg-green-600 text-white'
                          : isUnlocked
                          ? 'bg-black text-white'
                          : 'bg-gray-300 text-gray-600'
                      }`}
                    >
                      {isCompleted ? <CheckCircle className="w-5 h-5" /> : n}
                    </div>
                    <span className="text-xs text-gray-600 mt-1">Niveau {n}</span>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {quizzes.map((quiz, index) => {
            const unlocked = quiz.attemptStatus !== 'locked';
            const completed = quiz.attemptStatus === 'approved';
            const pending = quiz.attemptStatus === 'pending_validation';

            return (
              <div
                key={quiz.id}
                className={`border rounded-lg p-4 ${
                  unlocked ? 'bg-white border-gray-200' : 'bg-gray-50 border-gray-300'
                }`}
              >
                <div className="flex items-start justify-between mb-3">
                  <div className="flex-1">
                    <h3 className="font-semibold text-gray-900">{quiz.title}</h3>
                    {quiz.description && (
                      <p className="text-sm text-gray-600 mt-1">{quiz.description}</p>
                    )}
                  </div>
                  {quiz.attemptStatus === 'locked' && <Lock className="w-5 h-5 text-gray-400" />}
                  {completed && <CheckCircle className="w-5 h-5 text-green-600" />}
                  {pending && <Clock className="w-5 h-5 text-yellow-600" />}
                </div>

                <div className="flex items-center gap-2 mb-3">
                  <span className="px-2 py-1 bg-gray-100 text-black rounded text-xs font-medium">
                    Niveau {quiz.niveau}
                  </span>
                  {pending && !isAdminOrFormateur && (
                    <span className="px-2 py-1 bg-yellow-100 text-yellow-800 rounded text-xs font-medium">
                      En attente
                    </span>
                  )}
                </div>

                {quiz.attemptStatus === 'locked' && (
                  <p className="text-sm text-orange-600 font-medium mb-3">
                    Validez le niveau précédent pour débloquer
                  </p>
                )}

                {quiz.attemptFeedback && quiz.attemptStatus === 'rejected' && (
                  <div className="mb-3 p-3 bg-red-50 border border-red-200 rounded-lg">
                    <p className="text-xs font-medium text-red-900 mb-1">Feedback:</p>
                    <p className="text-xs text-red-700">{quiz.attemptFeedback}</p>
                  </div>
                )}

                <div className="flex gap-2">
                  {isAdminOrFormateur ? (
                    <>
                      <button
                        onClick={() => startQuiz(quiz, true)}
                        className="flex-1 flex items-center justify-center gap-1 px-3 py-2 text-black hover:bg-gray-100 rounded transition-colors text-sm"
                      >
                        <Eye className="w-4 h-4" />
                        Tester
                      </button>
                    </>
                  ) : (
                    <button
                      onClick={() => startQuiz(quiz)}
                      disabled={quiz.attemptStatus === 'locked' || completed || pending}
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
          {quizzes.length === 0 && (
            <div className="text-center py-12 text-gray-500">
              <AlertCircle className="w-12 h-12 mx-auto mb-3 text-gray-400" />
              <p>Aucun quiz disponible pour le moment</p>
            </div>
          )}
        </div>
        </div>
      </>
    );
  }

  return (
    <TelegramQuizInterface
      quizTitle={selectedQuiz.title}
      questions={questions}
      timeRemaining={timeRemaining}
      onBack={resetSimulator}
      onSubmitResponse={handleSubmitResponse}
      onQuestionAdvance={handleQuestionAdvance}
      onComplete={handleQuizComplete}
      currentQuestionIndex={currentQuestionIndex}
    />
  );
}
