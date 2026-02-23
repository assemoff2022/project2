import { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import { useNotification } from '../contexts/NotificationContext';
import {
  ClipboardCheck,
  Users,
  CheckCircle,
  XCircle,
  Clock,
  TrendingUp,
  Search,
  Filter,
  Eye,
  MessageSquare,
  Award,
  AlertCircle,
  BarChart3,
  Calendar,
  User,
  Archive,
  Briefcase,
  Trash2
} from 'lucide-react';
import { CandidateEvaluationModal } from '../components/evaluations/CandidateEvaluationModal';

interface CandidateEvaluation {
  id: string;
  candidate_id: string;
  status: string;
  overall_score: number;
  quiz_score_avg: number;
  task_score_avg: number;
  simulator_completion_rate: number;
  total_time_spent: number;
  strengths: string | null;
  weaknesses: string | null;
  recommendation: string | null;
  created_at: string;
  updated_at: string;
  candidates: {
    first_name: string;
    last_name: string;
    email: string;
    phone: string;
  };
  evaluated_by_user: {
    first_name: string;
    last_name: string;
  } | null;
  notes_count: number;
}

interface EvaluationRequest {
  id: string;
  user_id: string;
  position: string;
  request_date: string;
  status: string;
  evaluated_by: string | null;
  evaluated_at: string | null;
  feedback: string | null;
  user: {
    first_name: string;
    last_name: string;
    email: string;
    phone: string | null;
    role_system: string;
    company_role?: {
      name: string;
    } | null;
    sub_role?: {
      display_name: string;
    } | null;
  };
  is_trainee_request?: boolean;
}

interface DashboardStats {
  total: number;
  pending: number;
  inReview: number;
  approved: number;
  archived: number;
  onHold: number;
  avgScore: number;
}

const STATUS_CONFIG = {
  PENDING: { label: 'En attente', color: 'bg-gray-100 text-gray-700', icon: Clock },
  IN_REVIEW: { label: 'En cours', color: 'bg-blue-100 text-blue-700', icon: Eye },
  APPROVED: { label: 'Approuvé', color: 'bg-green-100 text-green-700', icon: CheckCircle },
  REJECTED: { label: 'Refusé', color: 'bg-red-100 text-red-700', icon: XCircle },
  ON_HOLD: { label: 'En attente', color: 'bg-yellow-100 text-yellow-700', icon: AlertCircle }
};

export function EvaluationsPage() {
  const { user } = useAuth();
  const { showNotification } = useNotification();
  const [loading, setLoading] = useState(true);
  const [evaluations, setEvaluations] = useState<CandidateEvaluation[]>([]);
  const [evaluationRequests, setEvaluationRequests] = useState<EvaluationRequest[]>([]);
  const [stats, setStats] = useState<DashboardStats>({
    total: 0,
    pending: 0,
    inReview: 0,
    approved: 0,
    rejected: 0,
    onHold: 0,
    avgScore: 0
  });
  const [selectedStatus, setSelectedStatus] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedEvaluation, setSelectedEvaluation] = useState<CandidateEvaluation | null>(null);
  const [selectedRequest, setSelectedRequest] = useState<EvaluationRequest | null>(null);
  const [activeTab, setActiveTab] = useState<'pending' | 'approved' | 'archived'>('pending');
  const [deleteConfirmRequest, setDeleteConfirmRequest] = useState<EvaluationRequest | null>(null);

  useEffect(() => {
    loadEvaluations();
  }, []);

  const loadEvaluations = async () => {
    setLoading(true);
    try {
      const [candidateEvals, traineeRequests] = await Promise.all([
        supabase
          .from('candidate_evaluations')
          .select(`
            *,
            candidates!candidate_evaluations_candidate_id_fkey (
              first_name,
              last_name,
              email,
              phone
            ),
            evaluated_by_user:users!candidate_evaluations_evaluated_by_fkey (
              first_name,
              last_name
            )
          `)
          .order('created_at', { ascending: false }),
        supabase
          .from('evaluation_requests')
          .select(`
            *,
            user:users!evaluation_requests_user_id_fkey (
              first_name,
              last_name,
              email,
              phone,
              role_system,
              company_role:company_roles!users_role_id_fkey (
                name
              ),
              sub_role:sub_roles!users_sub_role_id_fkey (
                display_name
              )
            )
          `)
          .order('request_date', { ascending: false })
      ]);

      if (candidateEvals.error) throw candidateEvals.error;
      if (traineeRequests.error) throw traineeRequests.error;

      const evaluationsWithCounts = await Promise.all(
        (candidateEvals.data || []).map(async (evalItem) => {
          const { count } = await supabase
            .from('evaluation_notes')
            .select('*', { count: 'exact', head: true })
            .eq('evaluation_id', evalItem.id);

          return {
            ...evalItem,
            notes_count: count || 0
          };
        })
      );

      const requestsWithFlag = (traineeRequests.data || []).map((req: any) => ({
        ...req,
        is_trainee_request: true
      }));

      setEvaluations(evaluationsWithCounts);
      setEvaluationRequests(requestsWithFlag);

      const totalPending = evaluationsWithCounts.filter(e => e.status === 'PENDING' || e.status === 'IN_REVIEW').length + requestsWithFlag.filter((r: EvaluationRequest) => r.status === 'pending').length;

      const statsData: DashboardStats = {
        total: evaluationsWithCounts.length + requestsWithFlag.length,
        pending: totalPending,
        inReview: evaluationsWithCounts.filter(e => e.status === 'IN_REVIEW').length,
        approved: evaluationsWithCounts.filter(e => e.status === 'APPROVED').length + requestsWithFlag.filter((r: EvaluationRequest) => r.status === 'approved').length,
        archived: evaluationsWithCounts.filter(e => e.status === 'REJECTED').length + requestsWithFlag.filter((r: EvaluationRequest) => r.status === 'archived').length,
        onHold: evaluationsWithCounts.filter(e => e.status === 'ON_HOLD').length,
        avgScore: evaluationsWithCounts.reduce((sum, e) => sum + (e.overall_score || 0), 0) / (evaluationsWithCounts.length || 1)
      };

      setStats(statsData);
    } catch (error) {
      console.error('Error loading evaluations:', error);
      showNotification('error', 'Erreur lors du chargement');
    } finally {
      setLoading(false);
    }
  };

  const handleGenerateEvaluation = async (candidateId: string) => {
    try {
      const { data, error } = await supabase.rpc('create_or_update_candidate_evaluation', {
        p_candidate_id: candidateId
      });

      if (error) throw error;

      showNotification('success', 'Évaluation générée avec succès');
      loadEvaluations();
    } catch (error) {
      console.error('Error generating evaluation:', error);
      showNotification('error', 'Erreur lors de la génération');
    }
  };

  const handleEvaluateRequest = async (requestId: string, status: 'approved' | 'archived', feedback: string) => {
    try {
      const request = evaluationRequests.find(r => r.id === requestId);
      if (!request) throw new Error('Request not found');

      if (status === 'approved') {
        const { data: employeRole, error: roleError } = await supabase
          .from('roles')
          .select('id')
          .eq('name', 'Employé')
          .maybeSingle();

        if (roleError) throw roleError;
        if (!employeRole) throw new Error('Employé role not found');

        const { data: rolePermissions, error: permError } = await supabase
          .from('role_permissions')
          .select('permission_id, can_view, can_create, can_edit, can_delete')
          .eq('role_id', employeRole.id);

        if (permError) throw permError;

        const { error: updateError } = await supabase
          .from('users')
          .update({
            role_system: 'Employé',
            user_status: 'CONFIRMED'
          })
          .eq('id', request.user_id);

        if (updateError) throw updateError;

        if (rolePermissions && rolePermissions.length > 0) {
          const { error: deleteError } = await supabase
            .from('user_permissions')
            .delete()
            .eq('user_id', request.user_id);

          if (deleteError) throw deleteError;

          const userPermissions = rolePermissions.map(rp => ({
            user_id: request.user_id,
            permission_id: rp.permission_id,
            can_view: rp.can_view,
            can_create: rp.can_create,
            can_edit: rp.can_edit,
            can_delete: rp.can_delete
          }));

          const { error: insertError } = await supabase
            .from('user_permissions')
            .insert(userPermissions);

          if (insertError) throw insertError;
        }
      }

      const { error: reqError } = await supabase
        .from('evaluation_requests')
        .update({
          status,
          feedback,
          evaluated_by: user?.id,
          evaluated_at: new Date().toISOString()
        })
        .eq('id', requestId);

      if (reqError) throw reqError;

      showNotification('success', status === 'approved' ? 'Candidat approuvé et promu Employé' : 'Candidat archivé');
      setSelectedRequest(null);
      loadEvaluations();
    } catch (error: any) {
      console.error('Error evaluating request:', error);
      const errorMessage = error?.message || error?.error_description || error?.hint || 'Erreur lors de l\'évaluation';
      showNotification('error', errorMessage);
    }
  };

  const handleDeleteRequest = async (requestId: string) => {
    try {
      const { error } = await supabase
        .from('evaluation_requests')
        .delete()
        .eq('id', requestId);

      if (error) throw error;

      showNotification('success', 'Évaluation supprimée avec succès');
      setDeleteConfirmRequest(null);
      loadEvaluations();
    } catch (error: any) {
      console.error('Error deleting request:', error);
      const errorMessage = error?.message || 'Erreur lors de la suppression';
      showNotification('error', errorMessage);
    }
  };

  const getFilteredEvaluations = () => {
    let filtered = [...evaluations];

    if (selectedStatus !== 'ALL') {
      filtered = filtered.filter(e => e.status === selectedStatus);
    }

    if (searchQuery) {
      const query = searchQuery.toLowerCase();
      filtered = filtered.filter(e =>
        e.candidates.first_name.toLowerCase().includes(query) ||
        e.candidates.last_name.toLowerCase().includes(query) ||
        e.candidates.email.toLowerCase().includes(query) ||
        e.candidates.position?.toLowerCase().includes(query)
      );
    }

    return filtered;
  };

  const getFilteredRequests = () => {
    let filtered = [...evaluationRequests];

    // Filter by active tab (pending, approved, or archived)
    if (activeTab === 'pending') {
      filtered = filtered.filter(r => r.status === 'pending');
    } else if (activeTab === 'approved') {
      filtered = filtered.filter(r => r.status === 'approved');
    } else {
      filtered = filtered.filter(r => r.status === 'archived');
    }

    if (selectedStatus !== 'ALL') {
      const statusMap: Record<string, string> = {
        'PENDING': 'pending',
        'APPROVED': 'approved',
        'ARCHIVED': 'archived'
      };
      const mappedStatus = statusMap[selectedStatus];
      if (mappedStatus) {
        filtered = filtered.filter(r => r.status === mappedStatus);
      } else if (selectedStatus !== 'ALL') {
        return [];
      }
    }

    if (searchQuery) {
      const query = searchQuery.toLowerCase();
      filtered = filtered.filter(r =>
        r.user.first_name.toLowerCase().includes(query) ||
        r.user.last_name.toLowerCase().includes(query) ||
        r.user.email.toLowerCase().includes(query) ||
        r.position.toLowerCase().includes(query)
      );
    }

    return filtered;
  };

  const filteredEvaluations = getFilteredEvaluations();
  const filteredRequests = getFilteredRequests();

  const getScoreColor = (score: number) => {
    if (score >= 80) return 'text-green-600';
    if (score >= 60) return 'text-yellow-600';
    return 'text-red-600';
  };

  const getScoreBgColor = (score: number) => {
    if (score >= 80) return 'bg-green-100';
    if (score >= 60) return 'bg-yellow-100';
    return 'bg-red-100';
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-gray-500">Chargement...</div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl md:text-3xl font-bold text-gray-900 mb-2">Évaluations</h1>
        <p className="text-gray-600 text-sm md:text-base">
          Évaluation des performances et décisions d'affectation
        </p>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 md:gap-4">
        <div className="bg-white rounded-lg shadow p-4 md:p-6">
          <div className="flex flex-col md:flex-row items-start md:items-center md:justify-between gap-2">
            <div>
              <p className="text-xs md:text-sm text-gray-600 mb-1">Total</p>
              <p className="text-xl md:text-3xl font-bold text-gray-900">{stats.total}</p>
            </div>
            <div className="p-2 md:p-3 bg-blue-100 rounded-lg">
              <Users className="w-4 h-4 md:w-6 md:h-6 text-black" />
            </div>
          </div>
        </div>

        <div className="bg-white rounded-lg shadow p-4 md:p-6">
          <div className="flex flex-col md:flex-row items-start md:items-center md:justify-between gap-2">
            <div>
              <p className="text-xs md:text-sm text-gray-600 mb-1">En attente</p>
              <p className="text-xl md:text-3xl font-bold text-gray-900">{stats.pending + stats.inReview}</p>
            </div>
            <div className="p-2 md:p-3 bg-yellow-100 rounded-lg">
              <Clock className="w-4 h-4 md:w-6 md:h-6 text-yellow-600" />
            </div>
          </div>
        </div>

        <div className="bg-white rounded-lg shadow p-4 md:p-6">
          <div className="flex flex-col md:flex-row items-start md:items-center md:justify-between gap-2">
            <div>
              <p className="text-xs md:text-sm text-gray-600 mb-1">Approuvés</p>
              <p className="text-xl md:text-3xl font-bold text-green-600">{stats.approved}</p>
            </div>
            <div className="p-2 md:p-3 bg-green-100 rounded-lg">
              <CheckCircle className="w-4 h-4 md:w-6 md:h-6 text-green-600" />
            </div>
          </div>
        </div>

        <div className="bg-white rounded-lg shadow p-4 md:p-6">
          <div className="flex flex-col md:flex-row items-start md:items-center md:justify-between gap-2">
            <div>
              <p className="text-xs md:text-sm text-gray-600 mb-1">Archivés</p>
              <p className="text-xl md:text-3xl font-bold text-gray-600">{stats.archived}</p>
            </div>
            <div className="p-2 md:p-3 bg-gray-100 rounded-lg">
              <Archive className="w-4 h-4 md:w-6 md:h-6 text-gray-600" />
            </div>
          </div>
        </div>
      </div>

      <div className="bg-white rounded-lg shadow">
        <div className="border-b border-gray-200 overflow-x-auto">
          <div className="flex min-w-max md:min-w-0">
            <button
              onClick={() => setActiveTab('pending')}
              className={`flex-1 px-3 md:px-6 py-3 md:py-4 text-xs md:text-sm font-medium transition-colors whitespace-nowrap ${
                activeTab === 'pending'
                  ? 'border-b-2 border-black text-black'
                  : 'text-gray-600 hover:text-gray-900'
              }`}
            >
              <div className="flex items-center justify-center gap-1 md:gap-2">
                <Clock className="w-4 h-4 md:w-5 md:h-5" />
                <span className="hidden sm:inline">En attente d'évaluation</span>
                <span className="sm:hidden">En attente</span>
              </div>
            </button>
            <button
              onClick={() => setActiveTab('archived')}
              className={`flex-1 px-3 md:px-6 py-3 md:py-4 text-xs md:text-sm font-medium transition-colors whitespace-nowrap ${
                activeTab === 'archived'
                  ? 'border-b-2 border-black text-black'
                  : 'text-gray-600 hover:text-gray-900'
              }`}
            >
              <div className="flex items-center justify-center gap-1 md:gap-2">
                <Archive className="w-4 h-4 md:w-5 md:h-5" />
                Archive
              </div>
            </button>
            <button
              onClick={() => setActiveTab('approved')}
              className={`flex-1 px-3 md:px-6 py-3 md:py-4 text-xs md:text-sm font-medium transition-colors whitespace-nowrap ${
                activeTab === 'approved'
                  ? 'border-b-2 border-black text-black'
                  : 'text-gray-600 hover:text-gray-900'
              }`}
            >
              <div className="flex items-center justify-center gap-1 md:gap-2">
                <CheckCircle className="w-4 h-4 md:w-5 md:h-5" />
                Approuvés
              </div>
            </button>
          </div>
        </div>

        <div className="p-4">
          <div className="flex flex-col md:flex-row gap-4">
            <div className="flex-1 relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-5 h-5" />
              <input
                type="text"
                placeholder="Rechercher par nom, email, poste..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <div className="flex items-center gap-2">
              <Filter className="w-5 h-5 text-gray-400" />
              <select
                value={selectedStatus}
                onChange={(e) => setSelectedStatus(e.target.value)}
                className="border border-gray-300 rounded-lg px-4 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="ALL">Tous les statuts</option>
                <option value="PENDING">En attente</option>
                <option value="APPROVED">Approuvés</option>
                <option value="ARCHIVED">Archivés</option>
              </select>
            </div>
          </div>
        </div>
      </div>

      {filteredEvaluations.length === 0 && filteredRequests.length === 0 ? (
        <div className="bg-white rounded-lg shadow p-12 text-center">
          <ClipboardCheck className="w-16 h-16 text-gray-300 mx-auto mb-4" />
          <h3 className="text-xl font-semibold text-gray-900 mb-2">
            Aucune évaluation trouvée
          </h3>
          <p className="text-gray-600">
            {searchQuery || selectedStatus !== 'ALL'
              ? 'Ajustez vos filtres pour voir plus de résultats'
              : 'Les évaluations apparaîtront ici une fois créées'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {filteredRequests.map((request) => (
            <div
              key={request.id}
              className={`bg-white rounded-lg shadow hover:shadow-lg transition-shadow cursor-pointer ${
                request.status === 'archived' ? 'border-2 border-gray-300' : 'border-2 border-blue-200'
              }`}
              onClick={() => setSelectedRequest(request)}
            >
              <div className="p-6">
                <div className="flex items-start justify-between mb-4">
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-2">
                      <Award className="w-5 h-5 text-black" />
                      <span className="text-xs font-semibold text-black uppercase">Formation Complétée</span>
                    </div>
                    <h3 className="text-lg font-semibold text-gray-900 mb-1">
                      {request.user.first_name} {request.user.last_name}
                    </h3>
                    <div className="flex items-center gap-2 mb-2">
                      <Briefcase className="w-4 h-4 text-gray-500" />
                      <p className="text-sm font-medium text-gray-700">{request.user.sub_role?.display_name || request.position}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className={`px-3 py-1 rounded-full text-xs font-medium ${
                        request.status === 'pending' ? 'bg-yellow-100 text-yellow-700' :
                        request.status === 'approved' ? 'bg-green-100 text-green-700' :
                        'bg-gray-100 text-gray-700'
                      }`}>
                        {request.status === 'pending' ? 'En attente d\'évaluation' :
                         request.status === 'approved' ? 'Approuvé' : 'Archivé'}
                      </span>
                    </div>
                  </div>
                  <div className="text-center p-4 rounded-lg bg-blue-50">
                    <CheckCircle className="w-8 h-8 text-black mx-auto mb-1" />
                    <div className="text-xs text-gray-600">5 Niveaux</div>
                    <div className="text-xs text-gray-600">Complétés</div>
                  </div>
                </div>
                <div className="pt-4 border-t">
                  <div className="flex items-center justify-between text-sm text-gray-600">
                    <div className="flex items-center gap-1">
                      <Calendar className="w-4 h-4" />
                      <span>Complété le {new Date(request.request_date).toLocaleDateString('fr-FR')}</span>
                    </div>
                    {request.status === 'approved' && (
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          setDeleteConfirmRequest(request);
                        }}
                        className="p-1.5 text-gray-900 hover:bg-gray-100 rounded-lg transition-colors"
                        title="Supprimer l'évaluation"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>
          ))}
          {filteredEvaluations.map((evaluation) => {
            const StatusIcon = STATUS_CONFIG[evaluation.status as keyof typeof STATUS_CONFIG]?.icon || Clock;
            const statusConfig = STATUS_CONFIG[evaluation.status as keyof typeof STATUS_CONFIG];

            return (
              <div
                key={evaluation.id}
                className="bg-white rounded-lg shadow hover:shadow-lg transition-shadow cursor-pointer"
                onClick={() => setSelectedEvaluation(evaluation)}
              >
                <div className="p-6">
                  <div className="flex items-start justify-between mb-4">
                    <div className="flex-1">
                      <h3 className="text-lg font-semibold text-gray-900 mb-1">
                        {evaluation.candidates.first_name} {evaluation.candidates.last_name}
                      </h3>
                      <p className="text-sm text-gray-600 mb-2">
                        {evaluation.candidates.position || 'Poste non défini'}
                      </p>
                      <div className="flex items-center gap-2">
                        <span className={`px-3 py-1 rounded-full text-xs font-medium ${statusConfig?.color}`}>
                          {statusConfig?.label}
                        </span>
                      </div>
                    </div>
                    <div className={`text-center p-4 rounded-lg ${getScoreBgColor(evaluation.overall_score || 0)}`}>
                      <div className={`text-2xl font-bold ${getScoreColor(evaluation.overall_score || 0)}`}>
                        {evaluation.overall_score?.toFixed(0) || 0}
                      </div>
                      <div className="text-xs text-gray-600">Score Global</div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 md:gap-4 mb-4">
                    <div className="text-center p-3 bg-gray-50 rounded-lg">
                      <div className="flex items-center justify-center gap-1 mb-1">
                        <BarChart3 className="w-4 h-4 text-gray-600" />
                        <span className="text-xs text-gray-600">Quiz</span>
                      </div>
                      <div className="text-base md:text-lg font-semibold text-gray-900">
                        {evaluation.quiz_score_avg?.toFixed(0) || 0}%
                      </div>
                    </div>
                    <div className="text-center p-3 bg-gray-50 rounded-lg">
                      <div className="flex items-center justify-center gap-1 mb-1">
                        <Award className="w-4 h-4 text-gray-600" />
                        <span className="text-xs text-gray-600">Tâches</span>
                      </div>
                      <div className="text-base md:text-lg font-semibold text-gray-900">
                        {evaluation.task_score_avg?.toFixed(0) || 0}%
                      </div>
                    </div>
                    <div className="text-center p-3 bg-gray-50 rounded-lg">
                      <div className="flex items-center justify-center gap-1 mb-1">
                        <CheckCircle className="w-4 h-4 text-gray-600" />
                        <span className="text-xs text-gray-600">Complétion</span>
                      </div>
                      <div className="text-base md:text-lg font-semibold text-gray-900">
                        {evaluation.simulator_completion_rate?.toFixed(0) || 0}%
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-between text-sm text-gray-600 pt-4 border-t">
                    <div className="flex items-center gap-4">
                      <span className="flex items-center gap-1">
                        <Clock className="w-4 h-4" />
                        {evaluation.total_time_spent || 0} min
                      </span>
                      <span className="flex items-center gap-1">
                        <MessageSquare className="w-4 h-4" />
                        {evaluation.notes_count} notes
                      </span>
                    </div>
                    {evaluation.evaluated_by_user && (
                      <span className="flex items-center gap-1">
                        <User className="w-4 h-4" />
                        {evaluation.evaluated_by_user.first_name}
                      </span>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {selectedEvaluation && (
        <CandidateEvaluationModal
          evaluation={selectedEvaluation}
          onClose={() => setSelectedEvaluation(null)}
          onUpdate={loadEvaluations}
        />
      )}

      {selectedRequest && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg max-w-2xl w-full max-h-[90vh] overflow-y-auto">
            <div className="p-6">
              <div className="flex items-center justify-between mb-6">
                <h2 className="text-2xl font-bold text-gray-900">Évaluation de Formation</h2>
                <button
                  onClick={() => setSelectedRequest(null)}
                  className="text-gray-400 hover:text-gray-600"
                >
                  <XCircle className="w-6 h-6" />
                </button>
              </div>

              <div className="space-y-6">
                <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                  <div className="flex items-center gap-3 mb-3">
                    <Award className="w-6 h-6 text-black" />
                    <div>
                      <h3 className="text-lg font-semibold text-gray-900">
                        {selectedRequest.user.first_name} {selectedRequest.user.last_name}
                      </h3>
                      <div className="flex items-center gap-2 mt-1">
                        <Briefcase className="w-4 h-4 text-black" />
                        <span className="text-sm font-medium text-blue-700">{selectedRequest.user.sub_role?.display_name || selectedRequest.position}</span>
                      </div>
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 md:gap-4 text-sm">
                    <div>
                      <span className="text-gray-600">Rôle:</span>
                      <p className="font-medium text-gray-900">{selectedRequest.user.sub_role?.display_name || selectedRequest.position}</p>
                    </div>
                    <div>
                      <span className="text-gray-600">Date de complétion:</span>
                      <p className="font-medium text-gray-900">
                        {new Date(selectedRequest.request_date).toLocaleDateString('fr-FR')}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="bg-green-50 border border-green-200 rounded-lg p-4">
                  <div className="flex items-center gap-2 mb-2">
                    <CheckCircle className="w-5 h-5 text-green-600" />
                    <h4 className="font-semibold text-gray-900">Formation Complète</h4>
                  </div>
                  <p className="text-sm text-gray-700">
                    Ce candidat a complété avec succès les 5 niveaux de formation {selectedRequest.position}.
                    Tous les quiz ont été validés par les formateurs.
                  </p>
                </div>

                {selectedRequest.feedback && (
                  <div className="bg-gray-50 border border-gray-200 rounded-lg p-4">
                    <h4 className="font-semibold text-gray-900 mb-2">Feedback</h4>
                    <p className="text-sm text-gray-700">{selectedRequest.feedback}</p>
                  </div>
                )}

                {selectedRequest.status === 'pending' && (
                  <div className="space-y-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        Feedback (optionnel)
                      </label>
                      <textarea
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                        rows={4}
                        placeholder="Ajoutez un feedback pour le candidat..."
                        id="feedback-input"
                      />
                    </div>

                    <div className="flex gap-3">
                      <button
                        onClick={() => {
                          const feedbackInput = document.getElementById('feedback-input') as HTMLTextAreaElement;
                          handleEvaluateRequest(selectedRequest.id, 'approved', feedbackInput?.value || '');
                        }}
                        className="flex-1 px-4 py-3 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors font-medium flex items-center justify-center gap-2"
                      >
                        <CheckCircle className="w-5 h-5" />
                        Approuver comme Employé
                      </button>
                      <button
                        onClick={() => {
                          const feedbackInput = document.getElementById('feedback-input') as HTMLTextAreaElement;
                          handleEvaluateRequest(selectedRequest.id, 'archived', feedbackInput?.value || '');
                        }}
                        className="flex-1 px-4 py-3 bg-gray-600 text-white rounded-lg hover:bg-gray-700 transition-colors font-medium flex items-center justify-center gap-2"
                      >
                        <Archive className="w-5 h-5" />
                        Archiver
                      </button>
                    </div>
                  </div>
                )}

                {selectedRequest.status === 'archived' && (
                  <div className="space-y-4">
                    <div className="bg-gray-50 border border-gray-200 rounded-lg p-4">
                      <div className="flex items-center gap-2 mb-2">
                        <Archive className="w-5 h-5 text-gray-600" />
                        <h4 className="font-semibold text-gray-900">Candidat Archivé</h4>
                      </div>
                      <p className="text-sm text-gray-700 mb-3">
                        Ce candidat a été archivé. Vous pouvez le réapprouver comme employé si vous le souhaitez.
                      </p>
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        Feedback (optionnel)
                      </label>
                      <textarea
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                        rows={4}
                        placeholder="Ajoutez un feedback pour le candidat..."
                        id="feedback-input-archived"
                      />
                    </div>

                    <button
                      onClick={() => {
                        const feedbackInput = document.getElementById('feedback-input-archived') as HTMLTextAreaElement;
                        handleEvaluateRequest(selectedRequest.id, 'approved', feedbackInput?.value || '');
                      }}
                      className="w-full px-4 py-3 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors font-medium flex items-center justify-center gap-2"
                    >
                      <CheckCircle className="w-5 h-5" />
                      Approuver comme Employé
                    </button>
                  </div>
                )}

                {selectedRequest.status !== 'pending' && selectedRequest.status !== 'archived' && (
                  <div className={`p-4 rounded-lg ${
                    selectedRequest.status === 'approved' ? 'bg-green-50 border border-green-200' : 'bg-gray-50 border border-gray-200'
                  }`}>
                    <p className="text-sm font-medium">
                      {selectedRequest.status === 'approved' ? 'Candidat approuvé' : 'Candidat archivé'} le{' '}
                      {selectedRequest.evaluated_at && new Date(selectedRequest.evaluated_at).toLocaleDateString('fr-FR')}
                    </p>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {deleteConfirmRequest && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg max-w-md w-full p-6">
            <div className="flex items-center gap-3 mb-4">
              <div className="p-3 bg-red-100 rounded-full">
                <Trash2 className="w-6 h-6 text-red-600" />
              </div>
              <div>
                <h3 className="text-lg font-semibold text-gray-900">Confirmer la suppression</h3>
                <p className="text-sm text-gray-600">Cette action est irréversible</p>
              </div>
            </div>


            <div className="flex gap-3">
              <button
                onClick={() => setDeleteConfirmRequest(null)}
                className="flex-1 px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors font-medium"
              >
                Annuler
              </button>
              <button
                onClick={() => handleDeleteRequest(deleteConfirmRequest.id)}
                className="flex-1 px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors font-medium flex items-center justify-center gap-2"
              >
                <Trash2 className="w-4 h-4" />
                Supprimer
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
