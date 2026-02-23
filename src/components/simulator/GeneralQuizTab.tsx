import { useState, useEffect, useRef } from 'react';
import { Plus, Play, Lock, CheckCircle, Clock, Edit, Trash2, Eye, Video, FileText, HelpCircle, Upload, Image as ImageIcon, FileUp, Youtube, X, ChevronDown, ChevronUp, Users } from 'lucide-react';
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
  category: string;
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

interface SubRole {
  id: string;
  name: string;
  display_name: string;
  quiz_type: 'closer_quiz' | 'general_quiz';
  category_key: string;
}

interface GeneralQuizTabProps {
  subRole: SubRole;
  title: string;
  description: string;
  isManagementView?: boolean;
}

export function GeneralQuizTab({ subRole, title, description, isManagementView = false }: GeneralQuizTabProps) {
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

  useEffect(() => {
    loadQuizzes();
    if (!isManagementView) {
      loadProgress();
      loadPendingValidations();
    }
  }, [subRole.id, isManagementView]);

  const loadQuizzes = async () => {
    try {
      setLoading(true);

      if (isManagementView) {
        const { data, error } = await supabase
          .from('training_quizzes')
          .select('*')
          .eq('sub_role_id', subRole.id)
          .order('niveau');

        if (error) throw error;
        setQuizzes(data || []);
      } else {
        console.log(`[GeneralQuizTab:${subRole.name}] Regular user - loading assigned quizzes only`);
        const { data: assignments, error: assignError } = await supabase
          .from('training_quiz_assignments')
          .select('quiz_id, training_quizzes(*)')
          .eq('user_id', user?.id)
          .eq('training_quizzes.sub_role_id', subRole.id);

        if (assignError) {
          console.error(`[GeneralQuizTab:${subRole.name}] Error loading assignments:`, assignError);
          throw assignError;
        }

        console.log(`[GeneralQuizTab:${subRole.name}] Raw assignments:`, assignments);

        const assignedQuizzes = assignments
          ?.map(a => a.training_quizzes)
          .filter((quiz): quiz is Quiz => quiz !== null)
          .sort((a, b) => a.niveau - b.niveau) || [];

        console.log(`[GeneralQuizTab:${subRole.name}] Filtered assigned quizzes:`, assignedQuizzes.length);
        setQuizzes(assignedQuizzes);
      }
    } catch (error) {
      console.error('Error loading quizzes:', error);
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
        .eq('category', subRole.category_key)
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
    if (isManagementView) return true;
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
        {isManagementView && (
          <div className="flex justify-between items-center">
            <div>
              <h2 className="text-xl font-semibold text-gray-900">{title}</h2>
              <p className="text-sm text-gray-600">{description}</p>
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

        {!isManagementView && (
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
                  {!quiz.is_published && isManagementView && (
                    <span className="px-2.5 py-1 bg-yellow-100 text-yellow-800 rounded-md text-xs font-medium">
                      Brouillon
                    </span>
                  )}
                  {pending && !isManagementView && (
                    <span className="px-2.5 py-1 bg-yellow-100 text-yellow-800 rounded-md text-xs font-medium">
                      En attente
                    </span>
                  )}
                </div>

                <div className="flex gap-2">
                  {isManagementView ? (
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
            <h3 className="text-lg font-medium text-gray-900 mb-2">Aucun quiz disponible</h3>
            <p className="text-gray-600">
              {isManagementView
                ? 'Créez votre premier quiz pour commencer'
                : 'Aucun quiz n\'est disponible pour le moment'}
            </p>
          </div>
        )}
      </div>

      {showCreateModal && (
        <CreateGeneralQuizModal
          quiz={selectedQuiz}
          subRole={subRole}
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
        <TakeGeneralQuizModal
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

interface CreateGeneralQuizModalProps {
  quiz: Quiz | null;
  subRole: SubRole;
  onClose: () => void;
  onSuccess: () => void;
}

function CreateGeneralQuizModal({ quiz, subRole, onClose, onSuccess }: CreateGeneralQuizModalProps) {
  const { user } = useAuth();
  const { showNotification } = useNotification();
  const [title, setTitle] = useState(quiz?.title || '');
  const [description, setDescription] = useState(quiz?.description || '');
  const [niveau, setNiveau] = useState(quiz?.niveau || 1);
  const [contentItems, setContentItems] = useState<Array<{
    content_type: 'question';
    question_text: string;
    video_url?: string;
    image_url?: string;
    document_url?: string;
    attachment_type: string;
    timer_seconds: number;
    uploadingFile?: boolean;
    expanded?: boolean;
  }>>([]);
  const [saving, setSaving] = useState(false);

  const [participants, setParticipants] = useState<Array<{
    id: string;
    first_name: string;
    last_name: string;
    email: string;
    hasQuizAtLevel: boolean;
    quizTitleAtLevel?: string;
  }>>([]);
  const [selectedParticipants, setSelectedParticipants] = useState<string[]>([]);
  const [loadingParticipants, setLoadingParticipants] = useState(false);
  const [subRoleName, setSubRoleName] = useState<string>('');

  useEffect(() => {
    if (quiz) {
      loadContent();
      loadParticipantsForEdit();
    }
  }, [quiz]);

  useEffect(() => {
    loadParticipants();
  }, [niveau, subRole.id]);

  const loadParticipants = async () => {
    try {
      setLoadingParticipants(true);
      console.log(`[CreateQuizModal] Loading participants for sub_role: ${subRole.name} (${subRole.id})`);

      setSubRoleName(subRole.display_name);

      // First, let's check all users with this sub_role_id
      const { data: allUsersWithSubRole, error: debugError } = await supabase
        .from('users')
        .select('id, first_name, last_name, email, sub_role_id, role_system')
        .eq('sub_role_id', subRole.id);

      console.log(`[CreateQuizModal] DEBUG: All users with sub_role_id ${subRole.id}:`, allUsersWithSubRole);

      // Load participants by sub_role_id, excluding admin/trainer roles
      // IMPORTANT: Use .neq() instead of .in() to avoid hardcoding role enum values
      // that might not exist or change over time. This pattern ensures compatibility
      // when new sub_roles are added without needing to update this code.
      const { data: users, error: usersError } = await supabase
        .from('users')
        .select('id, first_name, last_name, email, sub_role_id, role_system')
        .eq('sub_role_id', subRole.id)
        .neq('role_system', 'Admin')
        .neq('role_system', 'Formateur');

      if (usersError) {
        console.error('[CreateQuizModal] Error loading users:', usersError);
        throw usersError;
      }

      console.log(`[CreateQuizModal] Found ${users?.length || 0} participant users for sub_role ${subRole.display_name} (${subRole.id})`, users);

      const quizQuery = supabase
        .from('training_quizzes')
        .select('id, title')
        .eq('sub_role_id', subRole.id)
        .eq('niveau', niveau);

      if (quiz) {
        quizQuery.neq('id', quiz.id);
      }

      const { data: quizzesAtLevel, error: quizError } = await quizQuery;

      if (quizError) {
        console.error('[CreateQuizModal] Error loading quizzes:', quizError);
        throw quizError;
      }

      const quizIdsAtLevel = (quizzesAtLevel || []).map(q => q.id);
      console.log(`[CreateQuizModal] Found ${quizIdsAtLevel.length} quizzes at niveau ${niveau}:`, quizIdsAtLevel);

      const participantsWithQuizInfo = await Promise.all(
        (users || []).map(async (user) => {
          if (quizIdsAtLevel.length === 0) {
            return {
              id: user.id,
              first_name: user.first_name,
              last_name: user.last_name,
              email: user.email,
              hasQuizAtLevel: false,
              quizTitleAtLevel: undefined
            };
          }

          const { data: assignment } = await supabase
            .from('training_quiz_assignments')
            .select(`
              id,
              quiz_id,
              training_quizzes (
                id,
                title
              )
            `)
            .eq('user_id', user.id)
            .in('quiz_id', quizIdsAtLevel)
            .maybeSingle();

          return {
            id: user.id,
            first_name: user.first_name,
            last_name: user.last_name,
            email: user.email,
            hasQuizAtLevel: !!assignment,
            quizTitleAtLevel: assignment?.training_quizzes?.title
          };
        })
      );

      console.log(`[CreateQuizModal] Setting ${participantsWithQuizInfo.length} participants`);
      setParticipants(participantsWithQuizInfo);
    } catch (error) {
      console.error('[CreateQuizModal] Error loading participants:', error);
      setParticipants([]);
      setSubRoleName('');
    } finally {
      setLoadingParticipants(false);
    }
  };

  const loadParticipantsForEdit = async () => {
    if (!quiz) return;

    try {
      console.log(`[CreateQuizModal] Loading current assignments for quiz: ${quiz.id}`);

      const { data: assignments, error } = await supabase
        .from('training_quiz_assignments')
        .select('user_id')
        .eq('quiz_id', quiz.id);

      if (error) {
        console.error('[CreateQuizModal] Error loading assignments:', error);
        return;
      }

      const assignedUserIds = assignments?.map(a => a.user_id) || [];
      console.log(`[CreateQuizModal] Found ${assignedUserIds.length} assigned users:`, assignedUserIds);
      setSelectedParticipants(assignedUserIds);
    } catch (error) {
      console.error('[CreateQuizModal] Error loading assignments:', error);
    }
  };

  const toggleParticipant = (userId: string) => {
    setSelectedParticipants(prev =>
      prev.includes(userId)
        ? prev.filter(id => id !== userId)
        : [...prev, userId]
    );
  };

  const toggleAllParticipants = () => {
    const availableParticipants = participants.filter(p => !p.hasQuizAtLevel);
    if (selectedParticipants.length === availableParticipants.length) {
      setSelectedParticipants([]);
    } else {
      setSelectedParticipants(availableParticipants.map(p => p.id));
    }
  };

  const loadContent = async () => {
    if (!quiz) return;
    try {
      const { data } = await supabase
        .from('quiz_content_items')
        .select('*')
        .eq('quiz_id', quiz.id)
        .eq('content_type', 'question')
        .order('order_index');

      if (data) {
        setContentItems(data.map(item => ({
          content_type: 'question',
          question_text: item.question_text || '',
          video_url: item.video_url || '',
          image_url: item.image_url || '',
          document_url: item.document_url || '',
          attachment_type: item.attachment_type || 'none',
          timer_seconds: item.timer_seconds || 60,
          expanded: true,
        })));
      }
    } catch (error) {
      console.error('Error loading content:', error);
    }
  };

  const addContentItem = () => {
    setContentItems([...contentItems, {
      content_type: 'question',
      question_text: '',
      video_url: '',
      image_url: '',
      document_url: '',
      attachment_type: 'none',
      timer_seconds: 60,
      expanded: true,
    }]);
  };

  const toggleExpanded = (index: number) => {
    updateContentItem(index, 'expanded', !contentItems[index].expanded);
  };

  const updateContentItem = (index: number, field: string, value: any) => {
    const updated = [...contentItems];
    updated[index] = { ...updated[index], [field]: value };
    setContentItems(updated);
  };

  const updateContentItemMultiple = (index: number, updates: Record<string, any>) => {
    const updated = [...contentItems];
    updated[index] = { ...updated[index], ...updates };
    setContentItems(updated);
  };

  const removeContentItem = (index: number) => {
    setContentItems(contentItems.filter((_, i) => i !== index));
  };

  const handleFileUpload = async (index: number, file: File, type: 'image' | 'video' | 'document') => {
    try {
      updateContentItem(index, 'uploadingFile', true);

      const fileExt = file.name.split('.').pop();
      const fileName = `${Date.now()}-${Math.random().toString(36).substring(7)}.${fileExt}`;
      const filePath = `${type}s/${fileName}`;

      const { error: uploadError } = await supabase.storage
        .from('quiz-attachments')
        .upload(filePath, file);

      if (uploadError) throw uploadError;

      const { data: { publicUrl } } = supabase.storage
        .from('quiz-attachments')
        .getPublicUrl(filePath);

      if (type === 'image') {
        updateContentItemMultiple(index, {
          image_url: publicUrl,
          attachment_type: 'image',
          uploadingFile: false
        });
      } else if (type === 'video') {
        updateContentItemMultiple(index, {
          video_url: publicUrl,
          attachment_type: 'uploaded_video',
          uploadingFile: false
        });
      } else if (type === 'document') {
        updateContentItemMultiple(index, {
          document_url: publicUrl,
          attachment_type: 'document',
          uploadingFile: false
        });
      }

      showNotification('success', 'Fichier téléchargé');
    } catch (error: any) {
      showNotification('error', error.message || 'Erreur lors du téléchargement');
      updateContentItem(index, 'uploadingFile', false);
    }
  };

  const removeAttachment = (index: number, type: 'image' | 'video' | 'document') => {
    const updates: Record<string, any> = { attachment_type: 'none' };

    if (type === 'image') {
      updates.image_url = '';
    } else if (type === 'video') {
      updates.video_url = '';
    } else if (type === 'document') {
      updates.document_url = '';
    }

    updateContentItemMultiple(index, updates);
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
          .update({ title, description, niveau, is_published: true, updated_at: new Date().toISOString() })
          .eq('id', quizId);

        await supabase.from('quiz_content_items').delete().eq('quiz_id', quizId);
      } else {
        const { data, error } = await supabase
          .from('training_quizzes')
          .insert({
            title,
            description,
            category: subRole.category_key,
            sub_role_id: subRole.id,
            type: 'general_quiz',
            niveau,
            is_published: true,
            created_by: user?.id,
          })
          .select()
          .single();

        if (error) throw error;
        quizId = data.id;
      }

      if (contentItems.length > 0) {
        const items = contentItems.map((item, index) => ({
          quiz_id: quizId,
          content_type: 'question',
          order_index: index,
          question_text: item.question_text || null,
          video_url: item.video_url || null,
          image_url: item.image_url || null,
          document_url: item.document_url || null,
          attachment_type: item.attachment_type || 'none',
          timer_seconds: item.timer_seconds,
          points: 1,
        }));

        await supabase.from('quiz_content_items').insert(items);
      }

      if (quiz) {
        await supabase
          .from('training_quiz_assignments')
          .delete()
          .eq('quiz_id', quizId);
      }

      if (selectedParticipants.length > 0) {
        const assignments = selectedParticipants.map(userId => ({
          quiz_id: quizId,
          user_id: userId,
          assigned_by: user?.id,
        }));

        await supabase.from('training_quiz_assignments').insert(assignments);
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
      <div className="bg-white rounded-lg max-w-5xl w-full max-h-[90vh] overflow-y-auto">
        <div className="sticky top-0 bg-white border-b p-6 z-10">
          <h2 className="text-2xl font-bold text-gray-900">
            {quiz ? 'Modifier le quiz' : 'Nouveau quiz'}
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
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Description</label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={3}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-black"
            />
          </div>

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

          <div className="border-t border-gray-200 pt-4">
            <div className="flex items-center gap-2 mb-3">
              <Users className="w-5 h-5 text-gray-700" />
              <h3 className="text-sm font-medium text-gray-700">Assigner aux participants</h3>
            </div>

            {loadingParticipants ? (
              <div className="text-sm text-gray-500">Chargement des participants...</div>
            ) : participants.length === 0 ? (
              <div className="text-sm text-gray-500">
                Aucun participant {subRoleName} trouvé
              </div>
            ) : (
              <div>
                <div className="mb-2">
                  <button
                    type="button"
                    onClick={toggleAllParticipants}
                    className="text-sm text-black hover:text-gray-700 font-medium"
                  >
                    {selectedParticipants.length === participants.filter(p => !p.hasQuizAtLevel).length
                      ? 'Tout désélectionner'
                      : 'Tout sélectionner'}
                  </button>
                </div>

                <div className="max-h-48 overflow-y-auto border border-gray-200 rounded-lg">
                  {participants.map((participant) => (
                    <label
                      key={participant.id}
                      className={`flex items-center gap-3 p-3 border-b border-gray-100 last:border-b-0 ${
                        participant.hasQuizAtLevel
                          ? 'bg-gray-50 cursor-not-allowed opacity-60'
                          : 'hover:bg-gray-50 cursor-pointer'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={selectedParticipants.includes(participant.id)}
                        onChange={() => toggleParticipant(participant.id)}
                        disabled={participant.hasQuizAtLevel}
                        className="w-4 h-4 text-black border-gray-300 rounded focus:ring-2 focus:ring-black disabled:cursor-not-allowed disabled:opacity-50"
                      />
                      <div className="flex-1 min-w-0">
                        <div className="text-sm font-medium text-gray-900 truncate">
                          {participant.first_name} {participant.last_name}
                        </div>
                        <div className="text-xs text-gray-500 truncate">
                          {participant.email}
                        </div>
                        {participant.hasQuizAtLevel ? (
                          <div className="text-xs text-orange-600 font-medium mt-1">
                            Déjà assigné: {participant.quizTitleAtLevel}
                          </div>
                        ) : (
                          <div className="text-xs text-green-600 font-medium mt-1">
                            Disponible pour Niveau {niveau}
                          </div>
                        )}
                      </div>
                    </label>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div>
            <div className="flex items-center justify-between mb-3">
              <label className="block text-sm font-medium text-gray-700">Questions</label>
              <button
                onClick={addContentItem}
                className="flex items-center gap-2 px-4 py-2 bg-black text-white rounded-lg hover:bg-gray-800 transition-colors"
              >
                <Plus className="w-5 h-5" />
                Ajouter une question
              </button>
            </div>

            <div className="space-y-4">
              {contentItems.map((item, index) => (
                <div key={index} className="border border-gray-200 rounded-lg bg-gray-50">
                  <div className="flex items-center justify-between p-3 cursor-pointer hover:bg-gray-100" onClick={() => toggleExpanded(index)}>
                    <div className="flex items-center gap-2 flex-1 min-w-0">
                      <HelpCircle className="w-5 h-5 text-blue-600 flex-shrink-0" />
                      <span className="font-medium text-gray-900">Question {index + 1}</span>
                      {item.question_text && (
                        <span className="text-sm text-gray-500 truncate">
                          - {item.question_text.substring(0, 50)}{item.question_text.length > 50 ? '...' : ''}
                        </span>
                      )}
                      {(item.image_url || item.video_url || item.document_url) && (
                        <div className="flex items-center gap-1 flex-shrink-0">
                          {item.image_url && <ImageIcon className="w-4 h-4 text-green-600" />}
                          {item.video_url && (item.video_url.includes('youtube') ? <Youtube className="w-4 h-4 text-red-600" /> : <Video className="w-4 h-4 text-purple-600" />)}
                          {item.document_url && <FileUp className="w-4 h-4 text-blue-600" />}
                        </div>
                      )}
                    </div>
                    <div className="flex items-center gap-2 flex-shrink-0">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          removeContentItem(index);
                        }}
                        className="text-red-600 hover:text-red-800 transition-colors"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                      {item.expanded ? <ChevronUp className="w-5 h-5 text-gray-400" /> : <ChevronDown className="w-5 h-5 text-gray-400" />}
                    </div>
                  </div>

                  {item.expanded && (
                    <div className="p-4 pt-0 space-y-3">
                      <div className="border-t border-gray-200 pt-3">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        Question *
                      </label>
                      <textarea
                        value={item.question_text}
                        onChange={(e) => updateContentItem(index, 'question_text', e.target.value)}
                        rows={3}
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-black"
                        placeholder="Entrez votre question ici..."
                      />
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        Timer (secondes)
                      </label>
                      <input
                        type="number"
                        min="10"
                        max="600"
                        value={item.timer_seconds}
                        onChange={(e) => updateContentItem(index, 'timer_seconds', parseInt(e.target.value) || 60)}
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-black"
                      />
                    </div>

                        <div className="border-t border-gray-300 pt-3">
                          <label className="block text-sm font-medium text-gray-700 mb-2">
                            Pièces jointes
                          </label>

                          <div className="grid grid-cols-2 gap-3">
                            <div>
                              <label className="block">
                                <div className="flex items-center justify-center gap-2 px-3 py-2 border-2 border-dashed border-gray-300 rounded-lg cursor-pointer hover:border-black hover:bg-gray-100 transition-colors">
                                  <ImageIcon className="w-4 h-4 text-gray-600" />
                                  <span className="text-sm text-gray-600">Image</span>
                                </div>
                                <input
                                  type="file"
                                  accept="image/*"
                                  onChange={(e) => {
                                    const file = e.target.files?.[0];
                                    if (file) handleFileUpload(index, file, 'image');
                                  }}
                                  className="hidden"
                                  disabled={item.uploadingFile}
                                />
                              </label>
                              {item.image_url && (
                                <div className="mt-2 border border-gray-200 rounded-lg p-2 bg-white">
                                  <img src={item.image_url} alt="Preview" className="w-full h-24 object-cover rounded" />
                                  <button
                                    onClick={() => removeAttachment(index, 'image')}
                                    className="mt-1 w-full text-xs text-red-600 hover:text-red-800 flex items-center justify-center gap-1"
                                  >
                                    <X className="w-3 h-3" />
                                    Supprimer
                                  </button>
                                </div>
                              )}
                            </div>

                            <div>
                              <div className="flex items-center gap-2 px-3 py-2 border-2 border-dashed border-gray-300 rounded-lg">
                                <Youtube className="w-4 h-4 text-red-600 flex-shrink-0" />
                                <input
                                  type="text"
                                  value={item.video_url && item.video_url.includes('youtube') ? item.video_url : ''}
                                  onChange={(e) => {
                                    updateContentItem(index, 'video_url', e.target.value);
                                    if (e.target.value) {
                                      updateContentItem(index, 'attachment_type', 'youtube_video');
                                    }
                                  }}
                                  className="flex-1 text-sm focus:outline-none bg-transparent min-w-0"
                                  placeholder="YouTube URL"
                                />
                              </div>
                              {item.video_url && item.video_url.includes('youtube') && (
                                <div className="mt-2 border border-gray-200 rounded-lg p-2 bg-white">
                                  <div className="aspect-video w-full bg-gray-100 rounded flex items-center justify-center">
                                    <Youtube className="w-8 h-8 text-red-600" />
                                  </div>
                                  <button
                                    onClick={() => removeAttachment(index, 'video')}
                                    className="mt-1 w-full text-xs text-red-600 hover:text-red-800 flex items-center justify-center gap-1"
                                  >
                                    <X className="w-3 h-3" />
                                    Supprimer
                                  </button>
                                </div>
                              )}
                            </div>

                            <div>
                              <label className="block">
                                <div className="flex items-center justify-center gap-2 px-3 py-2 border-2 border-dashed border-gray-300 rounded-lg cursor-pointer hover:border-black hover:bg-gray-100 transition-colors">
                                  <Video className="w-4 h-4 text-gray-600" />
                                  <span className="text-sm text-gray-600">Vidéo</span>
                                </div>
                                <input
                                  type="file"
                                  accept="video/*"
                                  onChange={(e) => {
                                    const file = e.target.files?.[0];
                                    if (file) handleFileUpload(index, file, 'video');
                                  }}
                                  className="hidden"
                                  disabled={item.uploadingFile}
                                />
                              </label>
                              {item.video_url && !item.video_url.includes('youtube') && (
                                <div className="mt-2 border border-gray-200 rounded-lg p-2 bg-white">
                                  <video src={item.video_url} className="w-full h-24 object-cover rounded" />
                                  <button
                                    onClick={() => removeAttachment(index, 'video')}
                                    className="mt-1 w-full text-xs text-red-600 hover:text-red-800 flex items-center justify-center gap-1"
                                  >
                                    <X className="w-3 h-3" />
                                    Supprimer
                                  </button>
                                </div>
                              )}
                            </div>

                            <div>
                              <label className="block">
                                <div className="flex items-center justify-center gap-2 px-3 py-2 border-2 border-dashed border-gray-300 rounded-lg cursor-pointer hover:border-black hover:bg-gray-100 transition-colors">
                                  <FileUp className="w-4 h-4 text-gray-600" />
                                  <span className="text-sm text-gray-600">Document</span>
                                </div>
                                <input
                                  type="file"
                                  accept=".pdf,.doc,.docx,.txt"
                                  onChange={(e) => {
                                    const file = e.target.files?.[0];
                                    if (file) handleFileUpload(index, file, 'document');
                                  }}
                                  className="hidden"
                                  disabled={item.uploadingFile}
                                />
                              </label>
                              {item.document_url && (
                                <div className="mt-2 border border-gray-200 rounded-lg p-2 bg-white">
                                  <div className="flex items-center gap-2 mb-1">
                                    <FileText className="w-8 h-8 text-blue-600" />
                                    <span className="text-xs text-gray-600 truncate">{item.document_url.split('/').pop()}</span>
                                  </div>
                                  <button
                                    onClick={() => removeAttachment(index, 'document')}
                                    className="w-full text-xs text-red-600 hover:text-red-800 flex items-center justify-center gap-1"
                                  >
                                    <X className="w-3 h-3" />
                                    Supprimer
                                  </button>
                                </div>
                              )}
                            </div>
                          </div>

                          {item.uploadingFile && (
                            <div className="mt-2 text-xs text-blue-600">Téléchargement...</div>
                          )}
                        </div>
                      </div>
                    </div>
                  )}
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

interface TakeGeneralQuizModalProps {
  quiz: Quiz;
  isTestMode: boolean;
  onClose: () => void;
}

function TakeGeneralQuizModal({ quiz, isTestMode, onClose }: TakeGeneralQuizModalProps) {
  const { user } = useAuth();
  const { showNotification } = useNotification();
  const [contentItems, setContentItems] = useState<any[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState<{ [key: string]: string }>({});
  const [timeLeft, setTimeLeft] = useState(0);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const isSubmittingRef = useRef(false);

  useEffect(() => {
    loadContent();
  }, []);

  useEffect(() => {
    if (contentItems.length > 0 && contentItems[currentIndex]?.content_type === 'question') {
      setTimeLeft(contentItems[currentIndex].timer_seconds);
    }
  }, [currentIndex, contentItems]);

  useEffect(() => {
    if (timeLeft > 0 && contentItems[currentIndex]?.content_type === 'question' && !isSubmittingRef.current) {
      const timer = setInterval(() => {
        setTimeLeft((prev) => {
          if (prev === 1) {
            if (isSubmittingRef.current) {
              return 0;
            }

            const currentItem = contentItems[currentIndex];
            if (!answers[currentItem.id] || answers[currentItem.id].trim() === '') {
              setAnswers(prevAnswers => ({
                ...prevAnswers,
                [currentItem.id]: '[Pas de réponse - Temps écoulé]'
              }));
            }

            const isLastItem = currentIndex === contentItems.length - 1;
            if (isLastItem) {
              isSubmittingRef.current = true;
              handleSubmit();
            } else {
              handleNext();
            }
            return 0;
          }
          return prev > 0 ? prev - 1 : 0;
        });
      }, 1000);
      return () => clearInterval(timer);
    }
  }, [timeLeft, currentIndex, contentItems]);

  const loadContent = async () => {
    try {
      const { data, error } = await supabase
        .from('quiz_content_items')
        .select('*')
        .eq('quiz_id', quiz.id)
        .eq('content_type', 'question')
        .order('order_index');

      if (error) throw error;
      setContentItems(data || []);
    } catch (error) {
      console.error('Error loading content:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleNext = () => {
    if (currentIndex < contentItems.length - 1) {
      setCurrentIndex(currentIndex + 1);
    }
  };

  const handlePrevious = () => {
    if (currentIndex > 0) {
      setCurrentIndex(currentIndex - 1);
    }
  };

  const handleSubmit = async () => {
    if (submitting) {
      return;
    }

    try {
      setSubmitting(true);

      const totalQuestions = contentItems.length;

      const { data: completion, error: completionError } = await supabase
        .from('quiz_completions')
        .insert({
          user_id: user?.id,
          quiz_id: quiz.id,
          score: 0,
          total_possible: totalQuestions,
          percentage: 0,
          passed: false,
          is_test_mode: isTestMode,
          validation_status: 'pending',
        })
        .select()
        .single();

      if (completionError) throw completionError;

      const responses = contentItems.map((item) => ({
        completion_id: completion.id,
        content_item_id: item.id,
        user_answer: answers[item.id] || '',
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

  const currentItem = contentItems[currentIndex];
  const isLastItem = currentIndex === contentItems.length - 1;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-lg max-w-4xl w-full max-h-[90vh] overflow-y-auto">
        <div className="sticky top-0 bg-white border-b p-6 z-10">
          <div className="flex items-center justify-between">
            <h2 className="text-2xl font-bold text-gray-900">{quiz.title}</h2>
            {isTestMode && (
              <span className="px-3 py-1 bg-yellow-100 text-yellow-800 rounded text-sm font-medium">
                Mode Test
              </span>
            )}
          </div>
          <div className="flex items-center justify-between mt-2">
            <span className="text-sm text-gray-600">
              {currentIndex + 1} / {contentItems.length}
            </span>
            {currentItem?.content_type === 'question' && timeLeft > 0 && (
              <div className="flex items-center gap-2 text-orange-600">
                <Clock className="w-4 h-4" />
                <span className="font-mono font-semibold">{timeLeft}s</span>
              </div>
            )}
          </div>
        </div>

        <div className="p-6">
          {currentItem && (
            <>
              {currentItem.content_type === 'question' && (
                <div className="space-y-4">
                  <div>
                    <h3 className="text-lg font-semibold text-gray-900 mb-3">Question</h3>
                    <p className="text-gray-700 whitespace-pre-wrap">{currentItem.question_text}</p>
                  </div>

                  {currentItem.video_url && (
                    <div className="border border-gray-200 rounded-lg overflow-hidden">
                      <div className="bg-gray-100 px-3 py-2 border-b border-gray-200">
                        <div className="flex items-center gap-2 text-sm font-medium text-gray-700">
                          {currentItem.video_url.includes('youtube') ? (
                            <Youtube className="w-4 h-4" />
                          ) : (
                            <Video className="w-4 h-4" />
                          )}
                          Vidéo
                        </div>
                      </div>
                      <div className="aspect-video">
                        {currentItem.video_url.includes('youtube') ? (
                          <iframe
                            src={currentItem.video_url.replace('watch?v=', 'embed/')}
                            className="w-full h-full"
                            allowFullScreen
                          />
                        ) : (
                          <video
                            src={currentItem.video_url}
                            controls
                            className="w-full h-full"
                          />
                        )}
                      </div>
                    </div>
                  )}

                  {currentItem.image_url && (
                    <div className="border border-gray-200 rounded-lg overflow-hidden">
                      <div className="bg-gray-100 px-3 py-2 border-b border-gray-200">
                        <div className="flex items-center gap-2 text-sm font-medium text-gray-700">
                          <ImageIcon className="w-4 h-4" />
                          Image
                        </div>
                      </div>
                      <img
                        src={currentItem.image_url}
                        alt="Question attachment"
                        className="w-full h-auto"
                      />
                    </div>
                  )}

                  {currentItem.document_url && (
                    <div className="border border-gray-200 rounded-lg p-3 bg-gray-50">
                      <div className="flex items-center gap-2 text-sm text-gray-700">
                        <FileUp className="w-4 h-4" />
                        <a
                          href={currentItem.document_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-blue-600 hover:underline"
                        >
                          Voir le document
                        </a>
                      </div>
                    </div>
                  )}

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Votre réponse
                    </label>
                    <textarea
                      value={answers[currentItem.id] || ''}
                      onChange={(e) => setAnswers({ ...answers, [currentItem.id]: e.target.value })}
                      rows={6}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                      placeholder="Tapez votre réponse ici..."
                    />
                  </div>
                </div>
              )}

            </>
          )}
        </div>

        <div className="sticky bottom-0 bg-white border-t p-6 flex justify-between">
          <button
            onClick={handlePrevious}
            disabled={currentIndex === 0}
            className="px-4 py-2 text-gray-700 hover:bg-gray-100 rounded-lg disabled:opacity-50 disabled:cursor-not-allowed"
          >
            Précédent
          </button>
          {isLastItem ? (
            <button
              onClick={handleSubmit}
              disabled={submitting}
              className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50"
            >
              {submitting ? 'Soumission...' : isTestMode ? 'Terminer le test' : 'Soumettre'}
            </button>
          ) : (
            <button
              onClick={handleNext}
              className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
            >
              Suivant
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
