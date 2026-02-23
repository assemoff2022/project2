import { useState, useEffect } from 'react';
import {
  X,
  CheckCircle,
  XCircle,
  Clock,
  Pause,
  TrendingUp,
  MessageSquare,
  Plus,
  Save,
  Eye,
  AlertTriangle,
  Lightbulb,
  Star,
  BarChart3,
  Award,
  Calendar,
  User,
  Activity
} from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../contexts/AuthContext';
import { useNotification } from '../../contexts/NotificationContext';

interface Note {
  id: string;
  note_type: string;
  content: string;
  is_private: boolean;
  created_at: string;
  author: {
    first_name: string;
    last_name: string;
  };
}

interface TimelineEvent {
  id: string;
  action_type: string;
  description: string;
  created_at: string;
  action_by_user: {
    first_name: string;
    last_name: string;
  } | null;
}

interface QuizResult {
  id: string;
  score: number;
  total_questions: number;
  correct_answers: number;
  completed_at: string;
  quiz: {
    title: string;
  };
}

interface TaskResult {
  id: string;
  completion_status: string;
  feedback: string | null;
  completed_at: string | null;
  task: {
    title: string;
    description: string;
  };
}

interface CandidateEvaluationModalProps {
  evaluation: any;
  onClose: () => void;
  onUpdate: () => void;
}

const NOTE_TYPES = [
  { value: 'OBSERVATION', label: 'Observation', icon: Eye, color: 'blue' },
  { value: 'FEEDBACK', label: 'Feedback', icon: MessageSquare, color: 'green' },
  { value: 'CONCERN', label: 'Préoccupation', icon: AlertTriangle, color: 'red' },
  { value: 'HIGHLIGHT', label: 'Point fort', icon: Star, color: 'yellow' }
];

const STATUS_OPTIONS = [
  { value: 'PENDING', label: 'En attente', icon: Clock, color: 'gray' },
  { value: 'IN_REVIEW', label: 'En cours de révision', icon: Eye, color: 'blue' },
  { value: 'APPROVED', label: 'Approuvé', icon: CheckCircle, color: 'green' },
  { value: 'REJECTED', label: 'Refusé', icon: XCircle, color: 'red' },
  { value: 'ON_HOLD', label: 'En pause', icon: Pause, color: 'yellow' }
];

export function CandidateEvaluationModal({ evaluation, onClose, onUpdate }: CandidateEvaluationModalProps) {
  const { user } = useAuth();
  const { showNotification } = useNotification();
  const [activeTab, setActiveTab] = useState<'overview' | 'details' | 'notes' | 'timeline'>('overview');
  const [notes, setNotes] = useState<Note[]>([]);
  const [timeline, setTimeline] = useState<TimelineEvent[]>([]);
  const [quizResults, setQuizResults] = useState<QuizResult[]>([]);
  const [taskResults, setTaskResults] = useState<TaskResult[]>([]);
  const [loading, setLoading] = useState(false);

  const [newNote, setNewNote] = useState({
    type: 'OBSERVATION',
    content: '',
    is_private: false
  });

  const [evaluationData, setEvaluationData] = useState({
    status: evaluation.status,
    strengths: evaluation.strengths || '',
    weaknesses: evaluation.weaknesses || '',
    recommendation: evaluation.recommendation || '',
    decision_reason: evaluation.decision_reason || '',
    next_steps: evaluation.next_steps || ''
  });

  useEffect(() => {
    loadNotes();
    loadTimeline();
    loadQuizResults();
    loadTaskResults();
  }, [evaluation.id]);

  const loadNotes = async () => {
    try {
      const { data, error } = await supabase
        .from('evaluation_notes')
        .select(`
          *,
          author:author_id(first_name, last_name)
        `)
        .eq('evaluation_id', evaluation.id)
        .order('created_at', { ascending: false });

      if (error) throw error;
      setNotes(data || []);
    } catch (error) {
      console.error('Error loading notes:', error);
    }
  };

  const loadTimeline = async () => {
    try {
      const { data, error } = await supabase
        .from('evaluation_timeline')
        .select(`
          *,
          action_by_user:action_by(first_name, last_name)
        `)
        .eq('evaluation_id', evaluation.id)
        .order('created_at', { ascending: false });

      if (error) throw error;
      setTimeline(data || []);
    } catch (error) {
      console.error('Error loading timeline:', error);
    }
  };

  const loadQuizResults = async () => {
    try {
      const { data: candidateData } = await supabase
        .from('candidates')
        .select('user_id')
        .eq('id', evaluation.candidate_id)
        .single();

      if (!candidateData) return;

      const { data, error } = await supabase
        .from('quiz_results')
        .select(`
          *,
          quiz:quiz_id(title)
        `)
        .eq('user_id', candidateData.user_id)
        .order('completed_at', { ascending: false });

      if (error) throw error;
      setQuizResults(data || []);
    } catch (error) {
      console.error('Error loading quiz results:', error);
    }
  };

  const loadTaskResults = async () => {
    try {
      const { data: candidateData } = await supabase
        .from('candidates')
        .select('user_id')
        .eq('id', evaluation.candidate_id)
        .single();

      if (!candidateData) return;

      const { data, error } = await supabase
        .from('simulator_user_tasks')
        .select(`
          *,
          task:task_id(title, description)
        `)
        .eq('user_id', candidateData.user_id)
        .order('created_at', { ascending: false });

      if (error) throw error;
      setTaskResults(data || []);
    } catch (error) {
      console.error('Error loading task results:', error);
    }
  };

  const handleAddNote = async () => {
    if (!newNote.content.trim()) {
      showNotification('error', 'Le contenu de la note est requis');
      return;
    }

    try {
      const { error } = await supabase
        .from('evaluation_notes')
        .insert({
          evaluation_id: evaluation.id,
          author_id: user?.id,
          note_type: newNote.type,
          content: newNote.content,
          is_private: newNote.is_private
        });

      if (error) throw error;

      showNotification('success', 'Note ajoutée');
      setNewNote({ type: 'OBSERVATION', content: '', is_private: false });
      loadNotes();
    } catch (error: any) {
      console.error('Error adding note:', error);
      showNotification('error', error.message || 'Erreur lors de l\'ajout');
    }
  };

  const handleSaveEvaluation = async () => {
    setLoading(true);
    try {
      const { error } = await supabase
        .from('candidate_evaluations')
        .update({
          strengths: evaluationData.strengths,
          weaknesses: evaluationData.weaknesses,
          recommendation: evaluationData.recommendation,
          evaluated_by: user?.id
        })
        .eq('id', evaluation.id);

      if (error) throw error;

      showNotification('success', 'Évaluation sauvegardée');
      onUpdate();
    } catch (error: any) {
      console.error('Error saving evaluation:', error);
      showNotification('error', error.message || 'Erreur lors de la sauvegarde');
    } finally {
      setLoading(false);
    }
  };

  const handleMakeDecision = async (newStatus: string) => {
    if (!evaluationData.decision_reason.trim()) {
      showNotification('error', 'Veuillez fournir une raison pour cette décision');
      return;
    }

    if (!confirm(`Êtes-vous sûr de vouloir ${STATUS_OPTIONS.find(s => s.value === newStatus)?.label.toLowerCase()} ce candidat ?`)) {
      return;
    }

    setLoading(true);
    try {
      const { error } = await supabase
        .from('candidate_evaluations')
        .update({
          status: newStatus,
          decision_date: new Date().toISOString(),
          decision_reason: evaluationData.decision_reason,
          next_steps: evaluationData.next_steps,
          evaluated_by: user?.id
        })
        .eq('id', evaluation.id);

      if (error) throw error;

      showNotification('success', 'Décision enregistrée');
      onUpdate();
      onClose();
    } catch (error: any) {
      console.error('Error making decision:', error);
      showNotification('error', error.message || 'Erreur lors de la décision');
    } finally {
      setLoading(false);
    }
  };

  const canMakeDecision = user?.role_system === 'Admin' || user?.role_system === 'Manager';

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-lg shadow-xl w-full max-w-6xl max-h-[95vh] overflow-hidden flex flex-col">
        <div className="flex items-center justify-between p-6 border-b border-gray-200">
          <div>
            <h2 className="text-2xl font-bold text-gray-900">
              {evaluation.candidates.first_name} {evaluation.candidates.last_name}
            </h2>
            <p className="text-gray-600 mt-1">
              {evaluation.candidates.position || 'Poste non défini'}
            </p>
          </div>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 transition-colors"
          >
            <X className="w-6 h-6" />
          </button>
        </div>

        <div className="border-b border-gray-200">
          <div className="flex gap-1 p-2">
            <button
              onClick={() => setActiveTab('overview')}
              className={`flex-1 px-4 py-2 rounded-lg transition-colors ${
                activeTab === 'overview'
                  ? 'bg-blue-100 text-blue-700 font-medium'
                  : 'text-gray-600 hover:bg-gray-100'
              }`}
            >
              Vue d'ensemble
            </button>
            <button
              onClick={() => setActiveTab('details')}
              className={`flex-1 px-4 py-2 rounded-lg transition-colors ${
                activeTab === 'details'
                  ? 'bg-blue-100 text-blue-700 font-medium'
                  : 'text-gray-600 hover:bg-gray-100'
              }`}
            >
              Résultats détaillés
            </button>
            <button
              onClick={() => setActiveTab('notes')}
              className={`flex-1 px-4 py-2 rounded-lg transition-colors ${
                activeTab === 'notes'
                  ? 'bg-blue-100 text-blue-700 font-medium'
                  : 'text-gray-600 hover:bg-gray-100'
              }`}
            >
              Notes ({notes.length})
            </button>
            <button
              onClick={() => setActiveTab('timeline')}
              className={`flex-1 px-4 py-2 rounded-lg transition-colors ${
                activeTab === 'timeline'
                  ? 'bg-blue-100 text-blue-700 font-medium'
                  : 'text-gray-600 hover:bg-gray-100'
              }`}
            >
              Historique
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-6">
          {activeTab === 'overview' && (
            <div className="space-y-6">
              <div className="grid grid-cols-4 gap-4">
                <div className="bg-gradient-to-br from-blue-50 to-blue-100 rounded-lg p-6 text-center">
                  <TrendingUp className="w-8 h-8 text-blue-600 mx-auto mb-2" />
                  <div className="text-3xl font-bold text-blue-900">{evaluation.overall_score?.toFixed(0) || 0}</div>
                  <div className="text-sm text-blue-700">Score Global</div>
                </div>
                <div className="bg-gradient-to-br from-green-50 to-green-100 rounded-lg p-6 text-center">
                  <BarChart3 className="w-8 h-8 text-green-600 mx-auto mb-2" />
                  <div className="text-3xl font-bold text-green-900">{evaluation.quiz_score_avg?.toFixed(0) || 0}%</div>
                  <div className="text-sm text-green-700">Moy. Quiz</div>
                </div>
                <div className="bg-gradient-to-br from-purple-50 to-purple-100 rounded-lg p-6 text-center">
                  <Award className="w-8 h-8 text-purple-600 mx-auto mb-2" />
                  <div className="text-3xl font-bold text-purple-900">{evaluation.task_score_avg?.toFixed(0) || 0}%</div>
                  <div className="text-sm text-purple-700">Moy. Tâches</div>
                </div>
                <div className="bg-gradient-to-br from-orange-50 to-orange-100 rounded-lg p-6 text-center">
                  <CheckCircle className="w-8 h-8 text-orange-600 mx-auto mb-2" />
                  <div className="text-3xl font-bold text-orange-900">{evaluation.simulator_completion_rate?.toFixed(0) || 0}%</div>
                  <div className="text-sm text-orange-700">Complétion</div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-6">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Points forts
                  </label>
                  <textarea
                    value={evaluationData.strengths}
                    onChange={(e) => setEvaluationData({ ...evaluationData, strengths: e.target.value })}
                    rows={4}
                    placeholder="Identifiez les points forts du candidat..."
                    className="w-full border border-gray-300 rounded-lg px-4 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Points à améliorer
                  </label>
                  <textarea
                    value={evaluationData.weaknesses}
                    onChange={(e) => setEvaluationData({ ...evaluationData, weaknesses: e.target.value })}
                    rows={4}
                    placeholder="Notez les axes d'amélioration..."
                    className="w-full border border-gray-300 rounded-lg px-4 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Recommandation générale
                </label>
                <textarea
                  value={evaluationData.recommendation}
                  onChange={(e) => setEvaluationData({ ...evaluationData, recommendation: e.target.value })}
                  rows={3}
                  placeholder="Votre recommandation pour ce candidat..."
                  className="w-full border border-gray-300 rounded-lg px-4 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div className="flex gap-3">
                <button
                  onClick={handleSaveEvaluation}
                  disabled={loading}
                  className="px-6 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors disabled:opacity-50 flex items-center gap-2"
                >
                  <Save className="w-4 h-4" />
                  Sauvegarder l'évaluation
                </button>
              </div>

              {canMakeDecision && (
                <div className="border-t pt-6 mt-6">
                  <h3 className="text-lg font-semibold text-gray-900 mb-4">Prendre une décision</h3>

                  <div className="space-y-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        Raison de la décision *
                      </label>
                      <textarea
                        value={evaluationData.decision_reason}
                        onChange={(e) => setEvaluationData({ ...evaluationData, decision_reason: e.target.value })}
                        rows={3}
                        placeholder="Expliquez votre décision..."
                        className="w-full border border-gray-300 rounded-lg px-4 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
                      />
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        Prochaines étapes
                      </label>
                      <textarea
                        value={evaluationData.next_steps}
                        onChange={(e) => setEvaluationData({ ...evaluationData, next_steps: e.target.value })}
                        rows={2}
                        placeholder="Que se passe-t-il ensuite pour ce candidat ?"
                        className="w-full border border-gray-300 rounded-lg px-4 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <button
                        onClick={() => handleMakeDecision('APPROVED')}
                        disabled={loading}
                        className="px-6 py-3 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
                      >
                        <CheckCircle className="w-5 h-5" />
                        Approuver le candidat
                      </button>
                      <button
                        onClick={() => handleMakeDecision('REJECTED')}
                        disabled={loading}
                        className="px-6 py-3 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
                      >
                        <XCircle className="w-5 h-5" />
                        Refuser le candidat
                      </button>
                      <button
                        onClick={() => handleMakeDecision('ON_HOLD')}
                        disabled={loading}
                        className="px-6 py-3 bg-yellow-600 text-white rounded-lg hover:bg-yellow-700 transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
                      >
                        <Pause className="w-5 h-5" />
                        Mettre en attente
                      </button>
                      <button
                        onClick={() => handleMakeDecision('IN_REVIEW')}
                        disabled={loading}
                        className="px-6 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
                      >
                        <Eye className="w-5 h-5" />
                        Marquer en révision
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {activeTab === 'details' && (
            <div className="space-y-6">
              <div>
                <h3 className="text-lg font-semibold text-gray-900 mb-4">Résultats des Quiz</h3>
                {quizResults.length === 0 ? (
                  <p className="text-gray-500">Aucun quiz complété</p>
                ) : (
                  <div className="space-y-3">
                    {quizResults.map((result) => (
                      <div key={result.id} className="bg-gray-50 rounded-lg p-4">
                        <div className="flex items-center justify-between mb-2">
                          <span className="font-medium text-gray-900">{result.quiz.title}</span>
                          <span className={`text-lg font-bold ${
                            result.score >= 80 ? 'text-green-600' :
                            result.score >= 60 ? 'text-yellow-600' : 'text-red-600'
                          }`}>
                            {result.score}%
                          </span>
                        </div>
                        <div className="flex items-center justify-between text-sm text-gray-600">
                          <span>{result.correct_answers}/{result.total_questions} réponses correctes</span>
                          <span>{new Date(result.completed_at).toLocaleDateString('fr-FR')}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div>
                <h3 className="text-lg font-semibold text-gray-900 mb-4">Résultats des Tâches</h3>
                {taskResults.length === 0 ? (
                  <p className="text-gray-500">Aucune tâche</p>
                ) : (
                  <div className="space-y-3">
                    {taskResults.map((result) => (
                      <div key={result.id} className="bg-gray-50 rounded-lg p-4">
                        <div className="flex items-center justify-between mb-2">
                          <span className="font-medium text-gray-900">{result.task.title}</span>
                          <span className={`px-3 py-1 rounded-full text-xs font-medium ${
                            result.completion_status === 'COMPLETED' ? 'bg-green-100 text-green-700' :
                            result.completion_status === 'IN_PROGRESS' ? 'bg-yellow-100 text-yellow-700' :
                            'bg-gray-100 text-gray-700'
                          }`}>
                            {result.completion_status === 'COMPLETED' ? 'Complété' :
                             result.completion_status === 'IN_PROGRESS' ? 'En cours' : 'Non commencé'}
                          </span>
                        </div>
                        {result.feedback && (
                          <p className="text-sm text-gray-600 mt-2">{result.feedback}</p>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {activeTab === 'notes' && (
            <div className="space-y-6">
              <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                <h3 className="font-semibold text-gray-900 mb-4">Ajouter une note</h3>
                <div className="space-y-3">
                  <div className="grid grid-cols-2 gap-3">
                    <select
                      value={newNote.type}
                      onChange={(e) => setNewNote({ ...newNote, type: e.target.value })}
                      className="border border-gray-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    >
                      {NOTE_TYPES.map(type => (
                        <option key={type.value} value={type.value}>{type.label}</option>
                      ))}
                    </select>
                    <label className="flex items-center gap-2 px-3 py-2 bg-white border border-gray-300 rounded-lg">
                      <input
                        type="checkbox"
                        checked={newNote.is_private}
                        onChange={(e) => setNewNote({ ...newNote, is_private: e.target.checked })}
                        className="rounded"
                      />
                      <span className="text-sm">Note privée</span>
                    </label>
                  </div>
                  <textarea
                    value={newNote.content}
                    onChange={(e) => setNewNote({ ...newNote, content: e.target.value })}
                    rows={3}
                    placeholder="Ajoutez vos observations..."
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                  <button
                    onClick={handleAddNote}
                    className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors flex items-center gap-2"
                  >
                    <Plus className="w-4 h-4" />
                    Ajouter la note
                  </button>
                </div>
              </div>

              <div className="space-y-3">
                {notes.map((note) => {
                  const noteType = NOTE_TYPES.find(t => t.value === note.note_type);
                  const NoteIcon = noteType?.icon || MessageSquare;

                  return (
                    <div key={note.id} className="bg-white border border-gray-200 rounded-lg p-4">
                      <div className="flex items-start justify-between mb-2">
                        <div className="flex items-center gap-2">
                          <NoteIcon className={`w-5 h-5 text-${noteType?.color}-600`} />
                          <span className="font-medium text-gray-900">{noteType?.label}</span>
                          {note.is_private && (
                            <span className="px-2 py-1 bg-gray-100 text-gray-600 text-xs rounded">Privé</span>
                          )}
                        </div>
                        <span className="text-sm text-gray-500">
                          {new Date(note.created_at).toLocaleDateString('fr-FR')}
                        </span>
                      </div>
                      <p className="text-gray-700 mb-2">{note.content}</p>
                      <div className="text-sm text-gray-500">
                        Par {note.author.first_name} {note.author.last_name}
                      </div>
                    </div>
                  );
                })}
                {notes.length === 0 && (
                  <p className="text-center text-gray-500 py-8">Aucune note pour le moment</p>
                )}
              </div>
            </div>
          )}

          {activeTab === 'timeline' && (
            <div className="space-y-3">
              {timeline.map((event) => (
                <div key={event.id} className="flex gap-4">
                  <div className="flex flex-col items-center">
                    <div className="w-3 h-3 rounded-full bg-blue-600"></div>
                    <div className="w-0.5 h-full bg-gray-200"></div>
                  </div>
                  <div className="flex-1 pb-6">
                    <div className="bg-gray-50 rounded-lg p-4">
                      <div className="flex items-center justify-between mb-2">
                        <span className="font-medium text-gray-900">{event.action_type}</span>
                        <span className="text-sm text-gray-500">
                          {new Date(event.created_at).toLocaleDateString('fr-FR')} à{' '}
                          {new Date(event.created_at).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}
                        </span>
                      </div>
                      <p className="text-gray-700 mb-2">{event.description}</p>
                      {event.action_by_user && (
                        <div className="text-sm text-gray-500">
                          Par {event.action_by_user.first_name} {event.action_by_user.last_name}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              ))}
              {timeline.length === 0 && (
                <p className="text-center text-gray-500 py-8">Aucun événement dans l'historique</p>
              )}
            </div>
          )}
        </div>

        <div className="p-6 border-t border-gray-200">
          <button
            onClick={onClose}
            className="w-full px-4 py-2 bg-gray-200 text-gray-700 rounded-lg hover:bg-gray-300 transition-colors"
          >
            Fermer
          </button>
        </div>
      </div>
    </div>
  );
}
