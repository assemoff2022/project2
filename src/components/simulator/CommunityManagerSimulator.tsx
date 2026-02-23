import { useState, useEffect } from 'react';
import { AlertCircle, CheckCircle2, Clock, XCircle, Eye } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useNotification } from '../../contexts/NotificationContext';
import { useAuth } from '../../contexts/AuthContext';
import { TelegramChannelInterface } from './TelegramChannelInterface';
import { ViewCMResponseModal } from './ViewCMResponseModal';

interface Mission {
  id: string;
  title: string;
  description: string;
  mission_number: number;
  channel_name: string;
  channel_description: string;
  channel_avatar_url: string | null;
  subscriber_count: number;
}

interface Task {
  id: string;
  mission_id: string;
  title: string;
  description: string;
  task_number: number;
  post_type: string;
  required_elements: {
    text: boolean;
    emojis: boolean;
    formatting: boolean;
    images: boolean;
    link: boolean;
  };
  example_content: string | null;
  hints: string | null;
  points: number;
}

interface TaskAttempt {
  id: string;
  task_id: string;
  status: 'draft' | 'submitted' | 'pending_validation' | 'approved' | 'rejected';
  started_at: string;
  submitted_at: string | null;
}

interface Post {
  id: string;
  attempt_id: string;
  post_type: string;
  content: any;
  view_count: number;
  created_at: string;
}

interface Validation {
  id: string;
  status: 'approved' | 'rejected';
  score: number;
  feedback: string | null;
  validated_at: string;
}

export function CommunityManagerSimulator() {
  const { user } = useAuth();
  const { showNotification } = useNotification();

  const [missions, setMissions] = useState<Mission[]>([]);
  const [selectedMission, setSelectedMission] = useState<Mission | null>(null);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [selectedTask, setSelectedTask] = useState<Task | null>(null);
  const [currentAttempt, setCurrentAttempt] = useState<TaskAttempt | null>(null);
  const [currentPost, setCurrentPost] = useState<Post | null>(null);
  const [taskAttempts, setTaskAttempts] = useState<Record<string, TaskAttempt>>({});
  const [taskValidations, setTaskValidations] = useState<Record<string, Validation>>({});
  const [loading, setLoading] = useState(true);
  const [viewResponseModal, setViewResponseModal] = useState<{
    isOpen: boolean;
    taskTitle: string;
    postContent: any;
    submittedAt: string;
  } | null>(null);

  useEffect(() => {
    loadMissions();
  }, []);

  const loadMissions = async () => {
    try {
      setLoading(true);

      // Load missions
      const { data: missionsData, error: missionsError } = await supabase
        .from('cm_missions')
        .select('*')
        .eq('is_active', true)
        .order('mission_number');

      if (missionsError) throw missionsError;
      setMissions(missionsData || []);

      // Load all attempts for current user
      const { data: attemptsData, error: attemptsError } = await supabase
        .from('cm_task_attempts')
        .select('*')
        .eq('trainee_id', user?.id);

      if (attemptsError) throw attemptsError;

      const attemptsMap: Record<string, TaskAttempt> = {};
      (attemptsData || []).forEach((attempt: any) => {
        attemptsMap[attempt.task_id] = attempt;
      });
      setTaskAttempts(attemptsMap);

      // Load validations for completed attempts
      const attemptIds = (attemptsData || []).map((a: any) => a.id);
      if (attemptIds.length > 0) {
        const { data: validationsData, error: validationsError } = await supabase
          .from('cm_validations')
          .select('*')
          .in('attempt_id', attemptIds);

        if (validationsError) throw validationsError;

        const validationsMap: Record<string, Validation> = {};
        (validationsData || []).forEach((validation: any) => {
          const attempt = attemptsData.find((a: any) => a.id === validation.attempt_id);
          if (attempt) {
            validationsMap[attempt.task_id] = validation;
          }
        });
        setTaskValidations(validationsMap);
      }
    } catch (error) {
      console.error('Error loading missions:', error);
      showNotification('error', 'Erreur lors du chargement des missions');
    } finally {
      setLoading(false);
    }
  };

  const startMission = async (mission: Mission) => {
    try {
      // Load tasks for this mission
      const { data: tasksData, error: tasksError } = await supabase
        .from('cm_tasks')
        .select('*')
        .eq('mission_id', mission.id)
        .eq('is_active', true)
        .order('task_number');

      if (tasksError) throw tasksError;

      setTasks(tasksData || []);
      setSelectedMission(mission);
    } catch (error) {
      console.error('Error loading tasks:', error);
      showNotification('error', 'Erreur lors du chargement des tâches');
    }
  };

  const startTask = async (task: Task) => {
    const existing = taskAttempts[task.id];

    // Check if already approved
    if (existing && existing.status === 'approved') {
      showNotification('info', 'Cette tâche a déjà été approuvée');
      return;
    }

    // Check if awaiting validation
    if (existing && (existing.status === 'pending_validation' || existing.status === 'submitted')) {
      showNotification('info', 'Cette tâche est en attente de validation');
      return;
    }

    try {
      let attempt: TaskAttempt;
      let post: Post | null = null;

      if (existing) {
        // Continue existing draft
        attempt = existing;

        // Load existing post
        const { data: postData, error: postError } = await supabase
          .from('cm_posts')
          .select('*')
          .eq('attempt_id', attempt.id)
          .maybeSingle();

        if (postError && postError.code !== 'PGRST116') throw postError;
        post = postData;
      } else {
        // Create new attempt
        const { data: newAttempt, error: attemptError } = await supabase
          .from('cm_task_attempts')
          .insert({
            task_id: task.id,
            trainee_id: user?.id,
            status: 'draft',
          })
          .select()
          .single();

        if (attemptError) throw attemptError;
        attempt = newAttempt;
      }

      setCurrentAttempt(attempt);
      setCurrentPost(post);
      setSelectedTask(task);
    } catch (error) {
      console.error('Error starting task:', error);
      showNotification('error', 'Erreur lors du démarrage de la tâche');
    }
  };

  const handleSaveDraft = async (postContent: any) => {
    if (!currentAttempt || !selectedTask) return;

    try {
      // Upsert post
      if (currentPost) {
        // Update existing post
        const { error: updateError } = await supabase
          .from('cm_posts')
          .update({
            content: postContent,
            post_type: selectedTask.post_type,
          })
          .eq('id', currentPost.id);

        if (updateError) throw updateError;
      } else {
        // Create new post
        const { data: newPost, error: insertError } = await supabase
          .from('cm_posts')
          .insert({
            attempt_id: currentAttempt.id,
            post_type: selectedTask.post_type,
            content: postContent,
            view_count: Math.floor(Math.random() * 500) + 50,
          })
          .select()
          .single();

        if (insertError) throw insertError;
        setCurrentPost(newPost);
      }

      showNotification('success', 'Brouillon sauvegardé');
    } catch (error) {
      console.error('Error saving draft:', error);
      showNotification('error', 'Erreur lors de la sauvegarde');
    }
  };

  const handleSubmit = async (postContent: any) => {
    if (!currentAttempt || !selectedTask) return;

    try {
      // Save/update post
      if (currentPost) {
        const { error: updateError } = await supabase
          .from('cm_posts')
          .update({
            content: postContent,
            post_type: selectedTask.post_type,
          })
          .eq('id', currentPost.id);

        if (updateError) throw updateError;
      } else {
        const { error: insertError } = await supabase
          .from('cm_posts')
          .insert({
            attempt_id: currentAttempt.id,
            post_type: selectedTask.post_type,
            content: postContent,
            view_count: Math.floor(Math.random() * 500) + 50,
          });

        if (insertError) throw insertError;
      }

      // Update attempt status
      const { error: attemptError } = await supabase
        .from('cm_task_attempts')
        .update({
          status: 'pending_validation',
          submitted_at: new Date().toISOString(),
        })
        .eq('id', currentAttempt.id);

      if (attemptError) throw attemptError;

      showNotification('success', 'Tâche soumise pour validation !');

      setTimeout(() => {
        resetEditor();
        loadMissions();
      }, 1500);
    } catch (error) {
      console.error('Error submitting task:', error);
      showNotification('error', 'Erreur lors de la soumission');
    }
  };

  const resetEditor = () => {
    setSelectedTask(null);
    setCurrentAttempt(null);
    setCurrentPost(null);
  };

  const backToMissions = () => {
    setSelectedMission(null);
    setTasks([]);
  };

  const viewPendingResponse = async (task: Task) => {
    const attempt = taskAttempts[task.id];
    if (!attempt) return;

    try {
      const { data: post, error } = await supabase
        .from('cm_posts')
        .select('*')
        .eq('attempt_id', attempt.id)
        .maybeSingle();

      if (error) throw error;

      if (post) {
        setViewResponseModal({
          isOpen: true,
          taskTitle: task.title,
          postContent: post.content,
          submittedAt: attempt.submitted_at || attempt.started_at,
        });
      } else {
        showNotification('error', 'Aucune réponse trouvée');
      }
    } catch (error) {
      console.error('Error loading response:', error);
      showNotification('error', 'Erreur lors du chargement de la réponse');
    }
  };

  const getTaskStatus = (taskId: string) => {
    const attempt = taskAttempts[taskId];
    const validation = taskValidations[taskId];

    if (!attempt) return null;

    if (attempt.status === 'approved' || validation?.status === 'approved') {
      return {
        label: 'Approuvé',
        color: 'bg-green-100 text-green-700',
        icon: <CheckCircle2 className="w-4 h-4" />,
      };
    }

    if (attempt.status === 'rejected' || validation?.status === 'rejected') {
      return {
        label: 'À revoir',
        color: 'bg-red-100 text-red-700',
        icon: <XCircle className="w-4 h-4" />,
        feedback: validation?.feedback,
      };
    }

    if (attempt.status === 'pending_validation' || attempt.status === 'submitted') {
      return {
        label: 'En attente',
        color: 'bg-yellow-100 text-yellow-700',
        icon: <Clock className="w-4 h-4" />,
      };
    }

    if (attempt.status === 'draft') {
      return {
        label: 'Brouillon',
        color: 'bg-gray-100 text-gray-700',
        icon: <AlertCircle className="w-4 h-4" />,
      };
    }

    return null;
  };

  // Render task with Telegram interface
  if (selectedTask && selectedMission) {
    const posts = currentPost
      ? [
          {
            id: currentPost.id,
            type: currentPost.post_type as any,
            content: currentPost.content,
            timestamp: new Date(currentPost.created_at),
            viewCount: currentPost.view_count,
            isPreview: true,
          },
        ]
      : [];

    return (
      <TelegramChannelInterface
        channelInfo={{
          name: selectedMission.channel_name,
          description: selectedMission.channel_description,
          avatar: selectedMission.channel_avatar_url || undefined,
          subscriberCount: selectedMission.subscriber_count,
        }}
        posts={posts}
        taskInstructions={selectedTask.description}
        requiredElements={selectedTask.required_elements}
        onBack={resetEditor}
        onSubmit={handleSubmit}
        onSaveDraft={handleSaveDraft}
      />
    );
  }

  // Render task list for selected mission
  if (selectedMission) {
    return (
      <div className="max-w-6xl mx-auto space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <button
              onClick={backToMissions}
              className="text-black hover:text-gray-800 text-sm mb-2"
            >
              ← Retour aux missions
            </button>
            <h1 className="text-3xl font-bold text-gray-900">
              {selectedMission.title}
            </h1>
            <p className="text-gray-600 mt-1">{selectedMission.description}</p>
          </div>
        </div>

        <div className="grid gap-4">
          {tasks.map((task) => {
            const status = getTaskStatus(task.id);
            const isDisabled =
              taskAttempts[task.id]?.status === 'pending_validation' ||
              taskAttempts[task.id]?.status === 'submitted';

            return (
              <div
                key={task.id}
                className={`bg-white border-2 rounded-xl p-6 transition-all ${
                  isDisabled
                    ? 'border-gray-200 opacity-75'
                    : 'border-gray-200 hover:shadow-xl hover:border-black'
                }`}
              >
                <div className="flex items-start justify-between">
                  <div className="flex-1">
                    <div className="flex items-center gap-3 mb-3">
                      <span className="flex items-center justify-center w-10 h-10 bg-black text-white rounded-full font-bold text-lg">
                        {task.task_number}
                      </span>
                      <h3 className="text-xl font-bold text-gray-900">{task.title}</h3>
                      {status && (
                        <span
                          className={`px-3 py-1 text-xs font-semibold rounded-full ${status.color} flex items-center gap-1`}
                        >
                          {status.icon}
                          {status.label}
                        </span>
                      )}
                    </div>
                    <p className="text-gray-700 mb-4 leading-relaxed">{task.description}</p>

                    {task.hints && (
                      <div className="mb-4 p-3 bg-blue-50 border-l-4 border-blue-500 rounded-r-lg">
                        <p className="text-sm font-semibold text-blue-900 mb-1">💡 Conseil:</p>
                        <p className="text-sm text-blue-800">{task.hints}</p>
                      </div>
                    )}

                    {status?.feedback && (
                      <div className="mt-4 p-4 bg-red-50 border-l-4 border-red-500 rounded-r-lg">
                        <p className="text-sm font-semibold text-red-900 mb-1">
                          📋 Feedback du formateur:
                        </p>
                        <p className="text-sm text-red-800">{status.feedback}</p>
                      </div>
                    )}
                  </div>
                  <div className="ml-4 flex items-center gap-2">
                    {isDisabled && (
                      <button
                        onClick={() => viewPendingResponse(task)}
                        className="px-4 py-3 bg-gray-100 text-black rounded-xl font-semibold transition-all hover:bg-gray-200 flex items-center gap-2"
                      >
                        <Eye className="w-4 h-4" />
                        Voir ma réponse
                      </button>
                    )}
                    <button
                      onClick={() => startTask(task)}
                      disabled={isDisabled}
                      className={`px-8 py-3 rounded-xl font-semibold transition-all ${
                        isDisabled
                          ? 'bg-gray-300 text-gray-500 cursor-not-allowed'
                          : 'bg-gradient-to-r from-black to-gray-800 text-white hover:from-gray-800 hover:to-black hover:shadow-lg transform hover:scale-105'
                      }`}
                    >
                      {isDisabled
                        ? 'En attente'
                        : status?.label === 'Approuvé'
                        ? 'Voir'
                        : status?.label === 'Brouillon'
                        ? 'Continuer'
                        : status?.label === 'À revoir'
                        ? 'Réessayer'
                        : 'Commencer'}
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
          {tasks.length === 0 && (
            <div className="text-center py-12 text-gray-500">
              <AlertCircle className="w-12 h-12 mx-auto mb-3 text-gray-400" />
              <p>Aucune tâche disponible pour cette mission</p>
            </div>
          )}
        </div>
      </div>
    );
  }

  // Render mission list
  return (
    <>
      {viewResponseModal && (
        <ViewCMResponseModal
          taskTitle={viewResponseModal.taskTitle}
          postContent={viewResponseModal.postContent}
          submittedAt={viewResponseModal.submittedAt}
          onClose={() => setViewResponseModal(null)}
        />
      )}

      <div className="max-w-6xl mx-auto space-y-6">
      <div className="text-center">
        <h1 className="text-3xl font-bold text-gray-900 mb-2">
          Simulateur Community Manager
        </h1>
        <p className="text-gray-600">
          Maîtrisez les compétences essentielles du Community Manager
        </p>
      </div>

      {loading ? (
        <div className="text-center py-12">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-black mx-auto"></div>
          <p className="text-gray-500 mt-4">Chargement...</p>
        </div>
      ) : (
        <div className="grid gap-6 md:grid-cols-2">
          {missions.map((mission) => (
            <div
              key={mission.id}
              className="bg-white border-2 border-gray-200 rounded-xl p-6 hover:shadow-xl hover:border-black transition-all cursor-pointer"
              onClick={() => startMission(mission)}
            >
              <div className="flex items-start gap-4">
                <div className="flex-shrink-0 w-16 h-16 bg-gradient-to-br from-black to-gray-800 rounded-2xl flex items-center justify-center">
                  <span className="text-white font-bold text-2xl">{mission.mission_number}</span>
                </div>
                <div className="flex-1">
                  <h3 className="text-xl font-bold text-gray-900 mb-2">{mission.title}</h3>
                  <p className="text-gray-600 text-sm leading-relaxed mb-4">
                    {mission.description}
                  </p>
                  <div className="flex items-center gap-2 text-xs text-gray-500">
                    <span className="px-3 py-1 bg-gray-100 text-black rounded-full font-medium">
                      {mission.channel_name}
                    </span>
                    <span>•</span>
                    <span>{mission.subscriber_count.toLocaleString()} abonnés</span>
                  </div>
                </div>
              </div>
            </div>
          ))}
          {missions.length === 0 && (
            <div className="col-span-2 text-center py-12 text-gray-500">
              <AlertCircle className="w-12 h-12 mx-auto mb-3 text-gray-400" />
              <p>Aucune mission disponible pour le moment</p>
            </div>
          )}
        </div>
      )}
      </div>
    </>
  );
}
