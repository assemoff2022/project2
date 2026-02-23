import { useState, useEffect } from 'react';
import { X, Plus, Trash2, ChevronDown, ChevronUp, Users } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useNotification } from '../../contexts/NotificationContext';
import { useAuth } from '../../contexts/AuthContext';

interface Question {
  id?: string;
  question_text: string;
  timer_seconds: number;
}

interface Participant {
  id: string;
  first_name: string;
  last_name: string;
  email: string;
  hasQuizAtLevel?: boolean;
  quizTitleAtLevel?: string;
}

interface Quiz {
  id: string;
  title: string;
  description: string;
  niveau: number;
  passing_score: number;
  is_active: boolean;
}

interface SubRole {
  id: string;
  name: string;
  display_name: string;
  quiz_type: 'closer_quiz' | 'general_quiz';
  category_key: string;
}

interface EditQuizModalProps {
  quiz: Quiz;
  subRole: SubRole;
  onClose: () => void;
  onSuccess: () => void;
}

export function EditQuizModal({ quiz, subRole, onClose, onSuccess }: EditQuizModalProps) {
  const { user } = useAuth();
  const { showNotification } = useNotification();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [expandedQuestions, setExpandedQuestions] = useState<Set<number>>(new Set());
  const [participants, setParticipants] = useState<Participant[]>([]);
  const [selectedParticipants, setSelectedParticipants] = useState<string[]>([]);
  const [loadingParticipants, setLoadingParticipants] = useState(true);

  const [formData, setFormData] = useState({
    title: quiz.title,
    description: quiz.description,
    niveau: quiz.niveau,
    is_active: quiz.is_active,
  });

  const [questions, setQuestions] = useState<Question[]>([]);

  useEffect(() => {
    loadQuestions();
    loadParticipantsAndAssignments();
  }, []);

  useEffect(() => {
    loadParticipantsAndAssignments();
  }, [formData.niveau]);

  const loadQuestions = async () => {
    try {
      const { data, error } = await supabase
        .from('simulator_quiz_questions')
        .select('*')
        .eq('quiz_id', quiz.id)
        .order('order_index');

      if (error) throw error;

      const formattedQuestions = (data || []).map(q => ({
        id: q.id,
        question_text: q.question_text,
        timer_seconds: q.timer_seconds || 60,
      }));

      setQuestions(formattedQuestions);
      if (formattedQuestions.length > 0) {
        setExpandedQuestions(new Set([0]));
      }
    } catch (error) {
      console.error('Error loading questions:', error);
      showNotification('error', 'Erreur lors du chargement des questions');
    } finally {
      setLoading(false);
    }
  };

  const loadParticipantsAndAssignments = async () => {
    try {
      const { data: participantsData, error: participantsError } = await supabase
        .from('users')
        .select('id, first_name, last_name, email')
        .eq('sub_role_id', subRole.id)
        .order('first_name', { ascending: true });

      if (participantsError) throw participantsError;

      const { data: assignmentsData, error: assignmentsError } = await supabase
        .from('simulator_quiz_assignments')
        .select('user_id')
        .eq('quiz_id', quiz.id);

      if (assignmentsError) throw assignmentsError;
      setSelectedParticipants((assignmentsData || []).map(a => a.user_id));

      const { data: allAssignmentsAtLevel, error: allAssignmentsError } = await supabase
        .from('simulator_quiz_assignments')
        .select(`
          user_id,
          simulator_quizzes!inner(id, title, niveau)
        `)
        .eq('simulator_quizzes.niveau', formData.niveau)
        .neq('simulator_quizzes.id', quiz.id);

      if (allAssignmentsError) throw allAssignmentsError;

      const assignmentMap = new Map();
      (allAssignmentsAtLevel || []).forEach((assignment: any) => {
        if (!assignmentMap.has(assignment.user_id)) {
          assignmentMap.set(assignment.user_id, assignment.simulator_quizzes.title);
        }
      });

      const enrichedParticipants = (participantsData || []).map(p => ({
        ...p,
        hasQuizAtLevel: assignmentMap.has(p.id),
        quizTitleAtLevel: assignmentMap.get(p.id) || '',
      }));

      setParticipants(enrichedParticipants);
    } catch (error) {
      console.error('Error loading participants:', error);
      showNotification('error', 'Erreur lors du chargement des participants');
    } finally {
      setLoadingParticipants(false);
    }
  };

  const toggleParticipant = (participantId: string) => {
    setSelectedParticipants(prev =>
      prev.includes(participantId)
        ? prev.filter(id => id !== participantId)
        : [...prev, participantId]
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

  const toggleQuestion = (index: number) => {
    const newExpanded = new Set(expandedQuestions);
    if (newExpanded.has(index)) {
      newExpanded.delete(index);
    } else {
      newExpanded.add(index);
    }
    setExpandedQuestions(newExpanded);
  };

  const addQuestion = () => {
    const newIndex = questions.length;
    setQuestions([
      ...questions,
      {
        question_text: '',
        timer_seconds: 60,
      },
    ]);
    setExpandedQuestions(new Set([...expandedQuestions, newIndex]));
  };

  const removeQuestion = (index: number) => {
    setQuestions(questions.filter((_, i) => i !== index));
  };

  const updateQuestion = (index: number, field: keyof Question, value: any) => {
    const updated = [...questions];
    updated[index] = { ...updated[index], [field]: value };
    setQuestions(updated);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!formData.title.trim()) {
      showNotification('error', 'Le titre est requis');
      return;
    }

    if (questions.some(q => !q.question_text.trim())) {
      showNotification('error', 'Toutes les questions doivent avoir un texte');
      return;
    }

    setSaving(true);
    try {
      const { error: quizError } = await supabase
        .from('simulator_quizzes')
        .update(formData)
        .eq('id', quiz.id);

      if (quizError) throw quizError;

      const { error: deleteError } = await supabase
        .from('simulator_quiz_questions')
        .delete()
        .eq('quiz_id', quiz.id);

      if (deleteError) throw deleteError;

      const questionsToInsert = questions.map((q, index) => ({
        question_text: q.question_text,
        question_type: 'open_ended',
        correct_answer: '',
        hints: null,
        points: 10,
        timer_seconds: q.timer_seconds,
        order_index: index,
        quiz_id: quiz.id,
      }));

      const { error: questionsError } = await supabase
        .from('simulator_quiz_questions')
        .insert(questionsToInsert);

      if (questionsError) throw questionsError;

      const { error: deleteAssignmentsError } = await supabase
        .from('simulator_quiz_assignments')
        .delete()
        .eq('quiz_id', quiz.id);

      if (deleteAssignmentsError) throw deleteAssignmentsError;

      if (selectedParticipants.length > 0) {
        const assignmentsToInsert = selectedParticipants.map(participantId => ({
          quiz_id: quiz.id,
          user_id: participantId,
          assigned_by: user?.id,
        }));

        const { error: assignmentsError } = await supabase
          .from('simulator_quiz_assignments')
          .insert(assignmentsToInsert);

        if (assignmentsError) throw assignmentsError;
      }

      showNotification('success', 'Quiz mis à jour avec succès');
      onSuccess();
    } catch (error) {
      console.error('Error updating quiz:', error);
      showNotification('error', 'Erreur lors de la mise à jour du quiz');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-lg max-w-4xl w-full max-h-[90vh] overflow-hidden flex flex-col">
        <div className="p-6 border-b border-gray-200 flex items-center justify-between">
          <h2 className="text-2xl font-bold text-gray-900">Modifier le Quiz</h2>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600 transition-colors">
            <X className="w-6 h-6" />
          </button>
        </div>

        {loading ? (
          <div className="flex-1 flex items-center justify-center p-8">
            <div className="text-center">
              <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-black mx-auto mb-4"></div>
              <p className="text-gray-600">Chargement...</p>
            </div>
          </div>
        ) : (
          <>
            <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 space-y-6">
              <div className="grid grid-cols-2 gap-4">
                <div className="col-span-2">
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Titre du quiz *
                  </label>
                  <input
                    type="text"
                    value={formData.title}
                    onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-black focus:border-transparent"
                    required
                  />
                </div>

                <div className="col-span-2">
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Description
                  </label>
                  <textarea
                    value={formData.description}
                    onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                    rows={3}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-black focus:border-transparent"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Niveau
                  </label>
                  <select
                    value={formData.niveau}
                    onChange={(e) => setFormData({ ...formData, niveau: parseInt(e.target.value) })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-black focus:border-transparent"
                  >
                    {[1, 2, 3, 4, 5].map((n) => (
                      <option key={n} value={n}>Niveau {n}</option>
                    ))}
                  </select>
                </div>

                <div className="col-span-2">
                  <label className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={formData.is_active}
                      onChange={(e) => setFormData({ ...formData, is_active: e.target.checked })}
                      className="rounded border-gray-300 text-black focus:ring-black"
                    />
                    <span className="text-sm font-medium text-gray-700">Quiz actif</span>
                  </label>
                </div>
              </div>

              <div className="border-t border-gray-200 pt-6">
                <div className="flex items-center gap-2 mb-4">
                  <Users className="w-5 h-5 text-gray-700" />
                  <h3 className="text-lg font-semibold text-gray-900">Assigner aux participants</h3>
                </div>

                {loadingParticipants ? (
                  <div className="text-sm text-gray-500">Chargement des participants...</div>
                ) : participants.length === 0 ? (
                  <div className="text-sm text-gray-500">Aucun participant {subRole.display_name} trouvé</div>
                ) : (
                  <div>
                    <div className="mb-3">
                      <button
                        type="button"
                        onClick={toggleAllParticipants}
                        className="text-sm text-black hover:text-gray-800 font-medium"
                      >
                        {selectedParticipants.length === participants.length ? 'Tout désélectionner' : 'Tout sélectionner'}
                      </button>
                    </div>

                    <div className="max-h-60 overflow-y-auto border border-gray-200 rounded-lg">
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
                          <div className="flex-1">
                            <div className="text-sm font-medium text-gray-900">
                              {participant.first_name} {participant.last_name}
                            </div>
                            <div className="text-xs text-gray-500">
                              {participant.email}
                            </div>
                            <div className="text-xs mt-1">
                              {participant.hasQuizAtLevel ? (
                                <span className="text-orange-600 font-medium">
                                  Déjà sélectionné dans un autre quiz Niveau {formData.niveau}: {participant.quizTitleAtLevel}
                                </span>
                              ) : (
                                <span className="text-green-600 font-medium">
                                  Pas encore assigné au Niveau {formData.niveau}
                                </span>
                              )}
                            </div>
                          </div>
                        </label>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              <div className="border-t border-gray-200 pt-6">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-lg font-semibold text-gray-900">Questions</h3>
                  <button
                    type="button"
                    onClick={addQuestion}
                    className="flex items-center gap-2 px-3 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors"
                  >
                    <Plus className="w-4 h-4" />
                    Ajouter une question
                  </button>
                </div>

                <div className="space-y-3">
                  {questions.map((question, index) => {
                    const isExpanded = expandedQuestions.has(index);
                    return (
                      <div key={index} className="border border-gray-200 rounded-lg bg-white overflow-hidden">
                        <div
                          className="flex items-center justify-between p-3 bg-gray-50 cursor-pointer hover:bg-gray-100 transition-colors"
                          onClick={() => toggleQuestion(index)}
                        >
                          <div className="flex items-center gap-2">
                            {isExpanded ? (
                              <ChevronUp className="w-4 h-4 text-gray-600" />
                            ) : (
                              <ChevronDown className="w-4 h-4 text-gray-600" />
                            )}
                            <span className="text-sm font-medium text-gray-700">
                              Question {index + 1}
                              {question.question_text && (
                                <span className="text-gray-500 ml-2">
                                  - {question.question_text.slice(0, 50)}{question.question_text.length > 50 ? '...' : ''}
                                </span>
                              )}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              removeQuestion(index);
                            }}
                            className="text-red-600 hover:text-red-800 p-1"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>

                        {isExpanded && (
                          <div className="p-4 space-y-3">
                            <div>
                              <label className="block text-sm font-medium text-gray-700 mb-1">
                                Texte de la question *
                              </label>
                              <textarea
                                value={question.question_text}
                                onChange={(e) => updateQuestion(index, 'question_text', e.target.value)}
                                rows={3}
                                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-black focus:border-transparent"
                                placeholder="Exemple: Un prospect vous dit qu'il n'a pas le budget. Comment répondez-vous?"
                                required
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
                                value={question.timer_seconds}
                                onChange={(e) => updateQuestion(index, 'timer_seconds', parseInt(e.target.value) || 60)}
                                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-black focus:border-transparent"
                              />
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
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
                className="px-4 py-2 bg-black text-white rounded-lg hover:bg-gray-800 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {saving ? 'Mise à jour...' : 'Enregistrer'}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
