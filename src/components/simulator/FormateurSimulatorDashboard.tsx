import { useState, useEffect } from 'react';
import { Plus, Edit, Trash2, Users, CheckCircle, XCircle, Clock, ChevronRight } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useNotification } from '../../contexts/NotificationContext';
import { EditQuizModal } from './EditQuizModal';
import { ValidationModal } from './ValidationModal';
import { CreateCMMissionModal } from './CreateCMMissionModal';
import { CreateCMTaskModal } from './CreateCMTaskModal';
import { EditCMMissionModal } from './EditCMMissionModal';
import { EditCMTaskModal } from './EditCMTaskModal';
import { MissionValidationModal } from './MissionValidationModal';

interface Quiz {
  id: string;
  title: string;
  description: string;
  difficulty_level: number;
  time_limit_minutes: number;
  passing_score: number;
  order_index: number;
  is_active: boolean;
  created_at: string;
  sub_role_id?: string;
  sub_roles?: {
    id: string;
    name: string;
    display_name: string;
    quiz_type: string;
    category_key: string;
  };
}

interface Task {
  id: string;
  title: string;
  description: string;
  task_number: number;
  required_elements: {
    text: boolean;
    emojis: boolean;
    images: boolean;
  };
  example_content: string;
  is_active: boolean;
  created_at: string;
}

interface CMMission {
  id: string;
  title: string;
  description: string;
  mission_number: number;
  channel_name: string;
  channel_description: string;
  subscriber_count: number;
  is_active: boolean;
  created_at: string;
}

interface CMTask {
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
  created_at: string;
}

interface PendingItem {
  id: string;
  type: 'quiz' | 'task' | 'cm_task' | 'cm_mission';
  trainee_name: string;
  title: string;
  submitted_at: string;
  trainee_id?: string;
  mission_id?: string;
}

export function FormateurSimulatorDashboard() {
  const [activeTab, setActiveTab] = useState<'quizzes' | 'cm_missions' | 'pending'>('quizzes');
  const [quizzes, setQuizzes] = useState<Quiz[]>([]);
  const [cmMissions, setCmMissions] = useState<CMMission[]>([]);
  const [cmTasks, setCmTasks] = useState<CMTask[]>([]);
  const [selectedMission, setSelectedMission] = useState<CMMission | null>(null);
  const [pendingItems, setPendingItems] = useState<PendingItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [showEditQuizModal, setShowEditQuizModal] = useState(false);
  const [showValidationModal, setShowValidationModal] = useState(false);
  const [showCreateCMMissionModal, setShowCreateCMMissionModal] = useState(false);
  const [showCreateCMTaskModal, setShowCreateCMTaskModal] = useState(false);
  const [showEditCMMissionModal, setShowEditCMMissionModal] = useState(false);
  const [showEditCMTaskModal, setShowEditCMTaskModal] = useState(false);
  const [selectedItem, setSelectedItem] = useState<PendingItem | null>(null);
  const [selectedQuiz, setSelectedQuiz] = useState<Quiz | null>(null);
  const [selectedCMMission, setSelectedCMMission] = useState<CMMission | null>(null);
  const [selectedCMTask, setSelectedCMTask] = useState<CMTask | null>(null);
  const [showMissionValidationModal, setShowMissionValidationModal] = useState(false);
  const [selectedMissionForValidation, setSelectedMissionForValidation] = useState<{
    missionId: string;
    traineeId: string;
    traineeName: string;
    missionTitle: string;
  } | null>(null);
  const { showNotification } = useNotification();

  useEffect(() => {
    loadData();
  }, [activeTab]);

  const loadData = async () => {
    setLoading(true);
    try {
      if (activeTab === 'quizzes') {
        const { data, error } = await supabase
          .from('simulator_quizzes')
          .select('*, sub_roles(*)')
          .order('order_index');

        if (error) throw error;
        setQuizzes(data || []);
      } else if (activeTab === 'cm_missions') {
        const { data, error } = await supabase
          .from('cm_missions')
          .select('*')
          .order('mission_number');

        if (error) throw error;
        setCmMissions(data || []);
      } else if (activeTab === 'pending') {
        const [attemptsResult, cmAttemptsResult] = await Promise.all([
          supabase
            .from('simulator_quiz_attempts')
            .select(`
              id,
              time_completed,
              quiz_id,
              trainee_id,
              simulator_quizzes(title),
              trainee:users!trainee_id(first_name, last_name)
            `)
            .eq('status', 'pending_validation')
            .order('time_completed', { ascending: false }),
          supabase
            .from('cm_task_attempts')
            .select(`
              id,
              submitted_at,
              task_id,
              trainee_id,
              task:cm_tasks(title),
              trainee:users!trainee_id(first_name, last_name)
            `)
            .eq('status', 'pending_validation')
            .order('submitted_at', { ascending: false })
        ]);

        if (attemptsResult.error) {
          console.error('Quiz attempts error:', attemptsResult.error);
          showNotification('error', 'Erreur lors du chargement des quiz: ' + attemptsResult.error.message);
        }
        if (cmAttemptsResult.error) {
          console.error('CM task attempts error:', cmAttemptsResult.error);
          showNotification('error', 'Erreur lors du chargement des tâches CM: ' + cmAttemptsResult.error.message);
        }

        const pending: PendingItem[] = [];

        (attemptsResult.data || []).forEach((attempt: any) => {
          if (attempt.simulator_quizzes && attempt.trainee) {
            pending.push({
              id: attempt.id,
              type: 'quiz',
              trainee_name: `${attempt.trainee.first_name} ${attempt.trainee.last_name}`,
              title: attempt.simulator_quizzes.title,
              submitted_at: attempt.time_completed,
            });
          }
        });

        const missionAttempts = new Map<string, {
          missionId: string;
          missionTitle: string;
          traineeId: string;
          traineeName: string;
          submitted_at: string;
        }>();

        for (const attempt of cmAttemptsResult.data || []) {
          if (!attempt.task || !attempt.trainee) continue;

          const { data: taskInfo, error: taskError } = await supabase
            .from('cm_tasks')
            .select('mission_id, mission:cm_missions(id, title)')
            .eq('id', attempt.task_id)
            .single();

          if (taskError || !taskInfo?.mission) continue;

          const key = `${taskInfo.mission_id}-${attempt.trainee_id}`;

          if (!missionAttempts.has(key)) {
            missionAttempts.set(key, {
              missionId: taskInfo.mission_id,
              missionTitle: taskInfo.mission.title,
              traineeId: attempt.trainee_id,
              traineeName: `${attempt.trainee.first_name} ${attempt.trainee.last_name}`,
              submitted_at: attempt.submitted_at,
            });
          }
        }

        missionAttempts.forEach((value) => {
          pending.push({
            id: `${value.missionId}-${value.traineeId}`,
            type: 'cm_mission',
            trainee_name: value.traineeName,
            title: value.missionTitle,
            submitted_at: value.submitted_at,
            trainee_id: value.traineeId,
            mission_id: value.missionId,
          });
        });

        pending.sort((a, b) => new Date(b.submitted_at).getTime() - new Date(a.submitted_at).getTime());
        setPendingItems(pending);
      }
    } catch (error) {
      console.error('Error loading data:', error);
      showNotification('error', 'Erreur lors du chargement des données');
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteQuiz = async (id: string) => {
    if (!confirm('Êtes-vous sûr de vouloir supprimer ce quiz ?')) return;

    try {
      const { error } = await supabase
        .from('simulator_quizzes')
        .delete()
        .eq('id', id);

      if (error) throw error;
      showNotification('success', 'Quiz supprimé');
      loadData();
    } catch (error) {
      console.error('Error deleting quiz:', error);
      showNotification('error', 'Erreur lors de la suppression');
    }
  };

  const handleValidate = (item: PendingItem) => {
    if (item.type === 'cm_mission' && item.mission_id && item.trainee_id) {
      setSelectedMissionForValidation({
        missionId: item.mission_id,
        traineeId: item.trainee_id,
        traineeName: item.trainee_name,
        missionTitle: item.title,
      });
      setShowMissionValidationModal(true);
    } else {
      setSelectedItem(item);
      setShowValidationModal(true);
    }
  };

  const handleEditQuiz = (quiz: Quiz) => {
    setSelectedQuiz(quiz);
    setShowEditQuizModal(true);
  };

  const handleDeleteCMMission = async (id: string) => {
    if (!confirm('Êtes-vous sûr de vouloir supprimer cette mission ? Toutes les tâches associées seront également supprimées.')) return;

    try {
      const { error } = await supabase
        .from('cm_missions')
        .delete()
        .eq('id', id);

      if (error) throw error;
      showNotification('success', 'Mission supprimée');
      loadData();
    } catch (error) {
      console.error('Error deleting mission:', error);
      showNotification('error', 'Erreur lors de la suppression');
    }
  };

  const handleDeleteCMTask = async (id: string) => {
    if (!confirm('Êtes-vous sûr de vouloir supprimer cette tâche ?')) return;

    try {
      const { error } = await supabase
        .from('cm_tasks')
        .delete()
        .eq('id', id);

      if (error) throw error;
      showNotification('success', 'Tâche supprimée');
      loadMissionTasks(selectedMission!.id);
    } catch (error) {
      console.error('Error deleting task:', error);
      showNotification('error', 'Erreur lors de la suppression');
    }
  };

  const handleEditCMMission = (mission: CMMission) => {
    setSelectedCMMission(mission);
    setShowEditCMMissionModal(true);
  };

  const handleEditCMTask = (task: CMTask) => {
    setSelectedCMTask(task);
    setShowEditCMTaskModal(true);
  };

  const loadMissionTasks = async (missionId: string) => {
    try {
      const { data, error } = await supabase
        .from('cm_tasks')
        .select('*')
        .eq('mission_id', missionId)
        .order('task_number');

      if (error) throw error;
      setCmTasks(data || []);
    } catch (error) {
      console.error('Error loading tasks:', error);
      showNotification('error', 'Erreur lors du chargement des tâches');
    }
  };

  const handleSelectMission = async (mission: CMMission) => {
    setSelectedMission(mission);
    await loadMissionTasks(mission.id);
  };

  const handleBackToMissions = () => {
    setSelectedMission(null);
    setCmTasks([]);
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Tableau de bord Formateur</h1>
          <p className="text-gray-600 mt-1">Gérez les quizzes et tâches de formation</p>
        </div>
      </div>

      <div className="flex gap-2 border-b border-gray-200">
        <button
          onClick={() => {
            setActiveTab('quizzes');
            setSelectedMission(null);
          }}
          className={`px-4 py-2 font-medium transition-colors ${
            activeTab === 'quizzes'
              ? 'text-black border-b-2 border-black bg-gray-50'
              : 'text-gray-600 hover:text-gray-900'
          }`}
        >
          Quizzes Closer
        </button>
        <button
          onClick={() => {
            setActiveTab('cm_missions');
            setSelectedMission(null);
          }}
          className={`px-4 py-2 font-medium transition-colors ${
            activeTab === 'cm_missions'
              ? 'text-black border-b-2 border-black bg-gray-50'
              : 'text-gray-600 hover:text-gray-900'
          }`}
        >
          Missions CM
        </button>
        <button
          onClick={() => {
            setActiveTab('pending');
            setSelectedMission(null);
          }}
          className={`px-4 py-2 font-medium transition-colors relative ${
            activeTab === 'pending'
              ? 'text-black border-b-2 border-black bg-gray-50'
              : 'text-gray-600 hover:text-gray-900'
          }`}
        >
          Validations
          {pendingItems.length > 0 && (
            <span className="absolute -top-1 -right-1 w-5 h-5 bg-red-500 text-white text-xs rounded-full flex items-center justify-center">
              {pendingItems.length}
            </span>
          )}
        </button>
      </div>

      {loading ? (
        <div className="text-center py-12">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-black mx-auto"></div>
        </div>
      ) : (
        <>
          {activeTab === 'quizzes' && (
            <div className="space-y-4">
              <div className="grid gap-4">
                {quizzes.map((quiz) => (
                  <div key={quiz.id} className="bg-white border border-gray-200 rounded-lg p-6">
                    <div className="flex items-start justify-between">
                      <div className="flex-1">
                        <div className="flex items-center gap-3">
                          <h3 className="text-lg font-semibold text-gray-900">{quiz.title}</h3>
                          <span className={`px-2 py-1 text-xs rounded-full ${
                            quiz.is_active ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-600'
                          }`}>
                            {quiz.is_active ? 'Actif' : 'Inactif'}
                          </span>
                        </div>
                        <p className="text-gray-600 mt-2">{quiz.description}</p>
                        <div className="flex items-center gap-6 mt-4 text-sm text-gray-500">
                          <span className="flex items-center gap-1">
                            <Clock className="w-4 h-4" />
                            {quiz.time_limit_minutes} min
                          </span>
                          <span>Niveau {quiz.difficulty_level}/5</span>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => handleEditQuiz(quiz)}
                          className="p-2 text-gray-600 hover:bg-gray-100 rounded-lg transition-colors"
                        >
                          <Edit className="w-5 h-5" />
                        </button>
                        <button
                          onClick={() => handleDeleteQuiz(quiz.id)}
                          className="p-2 text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                        >
                          <Trash2 className="w-5 h-5" />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
                {quizzes.length === 0 && (
                  <div className="text-center py-12 text-gray-500">
                    Aucun quiz créé. Créez des quizzes depuis les onglets spécifiques des rôles.
                  </div>
                )}
              </div>
            </div>
          )}

          {activeTab === 'cm_missions' && !selectedMission && (
            <div className="space-y-4">
              <button
                onClick={() => setShowCreateCMMissionModal(true)}
                className="flex items-center gap-2 px-4 py-2 bg-black text-white rounded-lg hover:bg-gray-800 transition-colors"
              >
                <Plus className="w-5 h-5" />
                Créer une nouvelle mission
              </button>

              <div className="grid gap-4">
                {cmMissions.map((mission) => (
                  <div key={mission.id} className="bg-white border border-gray-200 rounded-lg p-6 hover:shadow-lg transition-all">
                    <div className="flex items-start justify-between">
                      <div className="flex-1">
                        <div className="flex items-center gap-3 mb-2">
                          <span className="flex items-center justify-center w-10 h-10 bg-black text-white rounded-full font-bold">
                            {mission.mission_number}
                          </span>
                          <h3 className="text-lg font-semibold text-gray-900">{mission.title}</h3>
                          <span className={`px-2 py-1 text-xs rounded-full ${
                            mission.is_active ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-600'
                          }`}>
                            {mission.is_active ? 'Active' : 'Inactive'}
                          </span>
                        </div>
                        <p className="text-gray-600 mb-3">{mission.description}</p>
                        <div className="flex items-center gap-2 text-sm text-gray-500">
                          <span className="px-3 py-1 bg-gray-100 text-black rounded-full">
                            {mission.channel_name}
                          </span>
                          <span>{mission.subscriber_count.toLocaleString()} abonnés</span>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => handleSelectMission(mission)}
                          className="flex items-center gap-1 px-3 py-2 text-black hover:bg-gray-100 rounded-lg transition-colors"
                        >
                          Voir tâches
                          <ChevronRight className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => handleEditCMMission(mission)}
                          className="p-2 text-gray-600 hover:bg-gray-100 rounded-lg transition-colors"
                        >
                          <Edit className="w-5 h-5" />
                        </button>
                        <button
                          onClick={() => handleDeleteCMMission(mission.id)}
                          className="p-2 text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                        >
                          <Trash2 className="w-5 h-5" />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
                {cmMissions.length === 0 && (
                  <div className="text-center py-12 text-gray-500">
                    Aucune mission créée. Cliquez sur "Créer une nouvelle mission" pour commencer.
                  </div>
                )}
              </div>
            </div>
          )}

          {activeTab === 'cm_missions' && selectedMission && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <button
                  onClick={handleBackToMissions}
                  className="text-black hover:text-gray-800 font-medium"
                >
                  ← Retour aux missions
                </button>
                <button
                  onClick={() => setShowCreateCMTaskModal(true)}
                  className="flex items-center gap-2 px-4 py-2 bg-black text-white rounded-lg hover:bg-gray-800 transition-colors"
                >
                  <Plus className="w-5 h-5" />
                  Ajouter une tâche
                </button>
              </div>

              <div className="bg-gray-50 border border-gray-200 rounded-lg p-6">
                <h2 className="text-xl font-bold text-gray-900 mb-2">{selectedMission.title}</h2>
                <p className="text-gray-700">{selectedMission.description}</p>
              </div>

              <div className="grid gap-4">
                {cmTasks.map((task) => (
                  <div key={task.id} className="bg-white border border-gray-200 rounded-lg p-6">
                    <div className="flex items-start justify-between">
                      <div className="flex-1">
                        <div className="flex items-center gap-3">
                          <span className="flex items-center justify-center w-8 h-8 bg-gray-100 text-black rounded-full font-semibold text-sm">
                            {task.task_number}
                          </span>
                          <h3 className="text-lg font-semibold text-gray-900">{task.title}</h3>
                          <span className={`px-2 py-1 text-xs rounded-full ${
                            task.is_active ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-600'
                          }`}>
                            {task.is_active ? 'Active' : 'Inactive'}
                          </span>
                        </div>
                        <p className="text-gray-600 mt-2">{task.description}</p>
                        <div className="flex items-center gap-4 mt-3 text-sm text-gray-500">
                          <span>Type: {task.post_type}</span>
                          <span>{task.points} points</span>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => handleEditCMTask(task)}
                          className="p-2 text-gray-600 hover:bg-gray-100 rounded-lg transition-colors"
                        >
                          <Edit className="w-5 h-5" />
                        </button>
                        <button
                          onClick={() => handleDeleteCMTask(task.id)}
                          className="p-2 text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                        >
                          <Trash2 className="w-5 h-5" />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
                {cmTasks.length === 0 && (
                  <div className="text-center py-12 text-gray-500">
                    Aucune tâche dans cette mission. Cliquez sur "Ajouter une tâche" pour commencer.
                  </div>
                )}
              </div>
            </div>
          )}

          {activeTab === 'pending' && (
            <div className="space-y-6">
              <div>
                <h3 className="text-lg font-semibold text-gray-900 mb-3 flex items-center gap-2">
                  <span className="w-2 h-2 bg-blue-500 rounded-full"></span>
                  Quizzes Closer
                </h3>
                <div className="space-y-3">
                  {pendingItems.filter(item => item.type === 'quiz').map((item) => (
                    <div key={`${item.type}-${item.id}`} className="bg-white border border-gray-200 rounded-lg p-5">
                      <div className="flex items-center justify-between">
                        <div className="flex-1">
                          <div className="flex items-center gap-3">
                            <Users className="w-5 h-5 text-black" />
                            <div>
                              <h4 className="font-semibold text-gray-900">{item.trainee_name}</h4>
                              <p className="text-sm text-gray-600">Quiz: {item.title}</p>
                            </div>
                          </div>
                          <p className="text-xs text-gray-500 mt-2">
                            Soumis le {new Date(item.submitted_at).toLocaleString('fr-FR')}
                          </p>
                        </div>
                        <button
                          onClick={() => handleValidate(item)}
                          className="flex items-center gap-2 px-4 py-2 bg-black text-white rounded-lg hover:bg-gray-800 transition-colors"
                        >
                          Évaluer
                        </button>
                      </div>
                    </div>
                  ))}
                  {pendingItems.filter(item => item.type === 'quiz').length === 0 && (
                    <div className="text-center py-8 text-gray-500 bg-gray-50 rounded-lg">
                      Aucun quiz en attente de validation
                    </div>
                  )}
                </div>
              </div>

              <div>
                <h3 className="text-lg font-semibold text-gray-900 mb-3 flex items-center gap-2">
                  <span className="w-2 h-2 bg-purple-500 rounded-full"></span>
                  Missions Community Manager
                </h3>
                <div className="space-y-3">
                  {pendingItems.filter(item => item.type === 'cm_mission').map((item) => (
                    <div key={`${item.type}-${item.id}`} className="bg-white border border-gray-200 rounded-lg p-5">
                      <div className="flex items-center justify-between">
                        <div className="flex-1">
                          <div className="flex items-center gap-3">
                            <Users className="w-5 h-5 text-purple-600" />
                            <div>
                              <h4 className="font-semibold text-gray-900">{item.trainee_name}</h4>
                              <p className="text-sm text-gray-600">Mission: {item.title}</p>
                            </div>
                          </div>
                          <p className="text-xs text-gray-500 mt-2">
                            Soumis le {new Date(item.submitted_at).toLocaleString('fr-FR')}
                          </p>
                        </div>
                        <button
                          onClick={() => handleValidate(item)}
                          className="flex items-center gap-2 px-4 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700 transition-colors"
                        >
                          Évaluer la mission
                        </button>
                      </div>
                    </div>
                  ))}
                  {pendingItems.filter(item => item.type === 'cm_mission').length === 0 && (
                    <div className="text-center py-8 text-gray-500 bg-gray-50 rounded-lg">
                      Aucune mission CM en attente de validation
                    </div>
                  )}
                </div>
              </div>

              {pendingItems.length === 0 && (
                <div className="text-center py-12 text-gray-500">
                  Aucune soumission en attente de validation
                </div>
              )}
            </div>
          )}
        </>
      )}

      {showEditQuizModal && selectedQuiz && selectedQuiz.sub_roles && (
        <EditQuizModal
          quiz={selectedQuiz}
          subRole={selectedQuiz.sub_roles}
          onClose={() => {
            setShowEditQuizModal(false);
            setSelectedQuiz(null);
          }}
          onSuccess={() => {
            setShowEditQuizModal(false);
            setSelectedQuiz(null);
            loadData();
          }}
        />
      )}

      {showValidationModal && selectedItem && (
        <ValidationModal
          item={selectedItem}
          onClose={() => {
            setShowValidationModal(false);
            setSelectedItem(null);
          }}
          onSuccess={() => {
            setShowValidationModal(false);
            setSelectedItem(null);
            loadData();
          }}
        />
      )}

      {showCreateCMMissionModal && (
        <CreateCMMissionModal
          onClose={() => setShowCreateCMMissionModal(false)}
          onSuccess={() => {
            setShowCreateCMMissionModal(false);
            loadData();
          }}
        />
      )}

      {showCreateCMTaskModal && selectedMission && (
        <CreateCMTaskModal
          missionId={selectedMission.id}
          onClose={() => setShowCreateCMTaskModal(false)}
          onSuccess={() => {
            setShowCreateCMTaskModal(false);
            loadMissionTasks(selectedMission.id);
          }}
        />
      )}

      {showEditCMMissionModal && selectedCMMission && (
        <EditCMMissionModal
          mission={selectedCMMission}
          onClose={() => {
            setShowEditCMMissionModal(false);
            setSelectedCMMission(null);
          }}
          onSuccess={() => {
            setShowEditCMMissionModal(false);
            setSelectedCMMission(null);
            loadData();
          }}
        />
      )}

      {showEditCMTaskModal && selectedCMTask && (
        <EditCMTaskModal
          task={selectedCMTask}
          onClose={() => {
            setShowEditCMTaskModal(false);
            setSelectedCMTask(null);
          }}
          onSuccess={() => {
            setShowEditCMTaskModal(false);
            setSelectedCMTask(null);
            if (selectedMission) {
              loadMissionTasks(selectedMission.id);
            }
          }}
        />
      )}

      {showMissionValidationModal && selectedMissionForValidation && (
        <MissionValidationModal
          missionId={selectedMissionForValidation.missionId}
          traineeId={selectedMissionForValidation.traineeId}
          traineeName={selectedMissionForValidation.traineeName}
          missionTitle={selectedMissionForValidation.missionTitle}
          onClose={() => {
            setShowMissionValidationModal(false);
            setSelectedMissionForValidation(null);
          }}
          onSuccess={() => {
            setShowMissionValidationModal(false);
            setSelectedMissionForValidation(null);
            loadData();
          }}
        />
      )}
    </div>
  );
}
