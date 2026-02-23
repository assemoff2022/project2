import { useState, useEffect } from 'react';
import { Briefcase, Mail, Phone, Calendar, Tag, Key, Copy, X, Check, Edit2, Trash2 } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { format } from 'date-fns';
import { useNotification } from '../contexts/NotificationContext';

interface Candidate {
  id: string;
  first_name: string;
  last_name: string;
  email: string;
  phone: string | null;
  status: string;
  source: string;
  assigned_position_id: string | null;
  sub_role_id: string | null;
  created_at: string;
  position: {
    name: string;
    description: string | null;
  } | null;
  sub_role: {
    name: string;
    display_name: string;
  } | null;
}

interface UserCredentials {
  username: string;
  password_plain: string;
  created_at: string;
}

export function PositionsPage() {
  const [candidates, setCandidates] = useState<Candidate[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedCandidate, setSelectedCandidate] = useState<Candidate | null>(null);
  const [credentials, setCredentials] = useState<UserCredentials | null>(null);
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [copiedUsername, setCopiedUsername] = useState(false);
  const [copiedPassword, setCopiedPassword] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [editData, setEditData] = useState({
    first_name: '',
    last_name: '',
    phone: '',
    sub_role_id: ''
  });
  const [subRoles, setSubRoles] = useState<Array<{ id: string; name: string; display_name: string }>>([]);
  const { showNotification } = useNotification();

  useEffect(() => {
    loadAssignedCandidates();
    loadSubRoles();
  }, []);

  const loadSubRoles = async () => {
    try {
      const { data, error } = await supabase
        .from('sub_roles')
        .select('id, name, display_name')
        .order('display_name');

      if (error) {
        console.error('Error loading sub roles:', error);
        throw error;
      }
      setSubRoles(data || []);
    } catch (error: any) {
      console.error('Error loading sub roles:', error);
      showNotification('error', error.message || 'Erreur lors du chargement des sous-rôles');
    }
  };

  const loadAssignedCandidates = async () => {
    try {
      const { data: candidatesData, error: candidatesError } = await supabase
        .from('candidates')
        .select(`
          *,
          position:positions!assigned_position_id(name, description),
          sub_role:sub_roles!sub_role_id(name, display_name)
        `)
        .not('sub_role_id', 'is', null)
        .order('created_at', { ascending: false });

      if (candidatesError) throw candidatesError;

      const { data: credentialsData, error: credentialsError } = await supabase
        .from('user_credentials')
        .select('candidate_id, username');

      if (credentialsError) throw credentialsError;

      const usernames = credentialsData?.map(c => `user${c.username}@internal.system`) || [];

      if (usernames.length > 0) {
        const { data: usersWithEvals, error: evalsError } = await supabase
          .from('users')
          .select('id, email')
          .in('email', usernames);

        if (evalsError) throw evalsError;

        const userIds = usersWithEvals?.map(u => u.id) || [];

        if (userIds.length > 0) {
          const { data: evalRequests, error: evalError } = await supabase
            .from('evaluation_requests')
            .select('user_id')
            .in('user_id', userIds)
            .neq('status', 'archived');

          if (evalError) throw evalError;

          const usersWithEvalIds = new Set(evalRequests?.map(e => e.user_id) || []);
          const emailToUserId = new Map(usersWithEvals?.map(u => [u.email, u.id]) || []);
          const candidateIdToEmail = new Map(
            credentialsData?.map(c => [c.candidate_id, `user${c.username}@internal.system`]) || []
          );

          const filteredCandidates = candidatesData?.filter(candidate => {
            const email = candidateIdToEmail.get(candidate.id);
            if (!email) return true;
            const userId = emailToUserId.get(email);
            if (!userId) return true;
            return !usersWithEvalIds.has(userId);
          }) || [];

          setCandidates(filteredCandidates);
          return;
        }
      }

      setCandidates(candidatesData || []);
    } catch (error: any) {
      console.error('Error loading assigned candidates:', error);
      showNotification('error', error.message || 'Erreur lors du chargement des candidats');
    } finally {
      setLoading(false);
    }
  };

  const loadCredentials = async (candidateId: string) => {
    try {
      const { data, error } = await supabase
        .from('user_credentials')
        .select('username, password_plain, created_at')
        .eq('candidate_id', candidateId)
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle();

      if (error) {
        console.error('Error loading credentials:', error);
        throw error;
      }
      setCredentials(data);
    } catch (error: any) {
      console.error('Error loading credentials:', error);
      showNotification('error', error.message || 'Erreur lors du chargement des identifiants');
    }
  };

  const handleCandidateClick = async (candidate: Candidate) => {
    setSelectedCandidate(candidate);
    setCredentials(null);
    setIsEditing(false);
    setCopiedUsername(false);
    setCopiedPassword(false);
    setEditData({
      first_name: candidate.first_name,
      last_name: candidate.last_name,
      phone: candidate.phone || '',
      sub_role_id: candidate.sub_role_id || ''
    });
    await loadCredentials(candidate.id);
  };

  const handleEdit = () => {
    setIsEditing(true);
  };

  const handleSaveEdit = async () => {
    if (!selectedCandidate) return;

    try {
      const { error } = await supabase
        .from('candidates')
        .update({
          first_name: editData.first_name,
          last_name: editData.last_name,
          phone: editData.phone,
          sub_role_id: editData.sub_role_id || null
        })
        .eq('id', selectedCandidate.id);

      if (error) throw error;

      showNotification('success', 'Candidat mis à jour avec succès');
      setIsEditing(false);
      loadAssignedCandidates();
    } catch (error) {
      console.error('Error updating candidate:', error);
      showNotification('error', 'Erreur lors de la mise à jour');
    }
  };

  const handleDelete = async (candidateId: string) => {
    if (!confirm('Êtes-vous sûr de vouloir supprimer ce candidat du poste ?')) return;

    try {
      const { error } = await supabase
        .from('candidates')
        .update({ sub_role_id: null })
        .eq('id', candidateId);

      if (error) throw error;

      showNotification('success', 'Candidat retiré du poste');
      setSelectedCandidate(null);
      loadAssignedCandidates();
    } catch (error) {
      console.error('Error removing candidate from position:', error);
      showNotification('error', 'Erreur lors de la suppression');
    }
  };

  const copyLoginUrl = () => {
    const loginUrl = window.location.origin;
    navigator.clipboard.writeText(loginUrl);
    setCopiedUrl(true);
    showNotification('URL de connexion copiée', 'success');
    setTimeout(() => setCopiedUrl(false), 2000);
  };

  const getStatusColor = (status: string) => {
    const colors: Record<string, string> = {
      'Recruté': 'bg-green-100 text-green-700',
      'CV reçu': 'bg-blue-100 text-blue-700',
      'À analyser': 'bg-yellow-100 text-yellow-700',
      'À contacter': 'bg-orange-100 text-orange-700',
      'Contacté': 'bg-purple-100 text-purple-700',
      'Entretien prévu': 'bg-indigo-100 text-indigo-700',
      'Entretien réalisé': 'bg-teal-100 text-teal-700',
    };
    return colors[status] || 'bg-gray-100 text-gray-700';
  };

  const getSourceBadgeColor = (source: string) => {
    const colors: Record<string, string> = {
      Upload: 'bg-blue-100 text-blue-700',
      Email: 'bg-green-100 text-green-700',
      WhatsApp: 'bg-green-100 text-green-700',
      Scan: 'bg-orange-100 text-orange-700',
      Interne: 'bg-blue-100 text-blue-700',
    };
    return colors[source] || 'bg-gray-100 text-gray-700';
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Postes</h1>
          <p className="text-gray-600 mt-1">Candidats affectés à un poste</p>
        </div>
        <div className="flex justify-center items-center h-64">
          <div className="text-gray-500">Chargement...</div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-gray-900">Postes</h1>
        <p className="text-gray-600 mt-1">Candidats affectés à un poste</p>
      </div>

      <div className="bg-white rounded-lg shadow">
        {candidates.length === 0 ? (
          <div className="text-center py-12">
            <Briefcase className="w-12 h-12 text-gray-400 mx-auto mb-4" />
            <h3 className="text-lg font-medium text-gray-900 mb-2">
              Aucun candidat affecté
            </h3>
            <p className="text-gray-600">
              Les candidats affectés à un poste apparaîtront ici
            </p>
          </div>
        ) : (
          <div className="p-6 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {candidates.map((candidate) => (
              <div
                key={candidate.id}
                className="bg-white rounded-lg border border-gray-200 p-4 hover:shadow-md transition-shadow"
              >
                <div className="flex items-start justify-between mb-3">
                  <div
                    onClick={() => handleCandidateClick(candidate)}
                    className="flex-1 cursor-pointer"
                  >
                    <h3 className="text-lg font-semibold text-gray-900">
                      {candidate.first_name} {candidate.last_name}
                    </h3>
                  </div>
                </div>

                <div className="space-y-2">
                  {candidate.email && (
                    <div className="flex items-center gap-2 text-sm text-gray-600">
                      <Mail className="w-4 h-4" />
                      <span className="truncate">{candidate.email}</span>
                    </div>
                  )}
                  {candidate.phone && (
                    <div className="flex items-center gap-2 text-sm text-gray-600">
                      <Phone className="w-4 h-4" />
                      <span>{candidate.phone}</span>
                    </div>
                  )}
                  <div className="flex items-center gap-2 text-sm text-gray-600">
                    <Calendar className="w-4 h-4" />
                    <span>Ajouté le {format(new Date(candidate.created_at), 'dd/MM/yyyy')}</span>
                  </div>
                </div>

                {candidate.sub_role && (
                  <div className="mt-3 pt-3 border-t border-gray-200">
                    <div className="flex items-center gap-2 text-sm">
                      <Briefcase className="w-4 h-4 text-black" />
                      <span className="font-medium text-gray-900">{candidate.sub_role.display_name}</span>
                    </div>
                  </div>
                )}

                <div className="mt-3 pt-3 border-t border-gray-200 flex gap-2">
                  <button
                    onClick={() => handleCandidateClick(candidate)}
                    className="flex-1 flex items-center justify-center gap-1 px-3 py-2 bg-black text-white text-sm font-medium rounded-lg hover:bg-gray-800 transition-colors"
                  >
                    Détails
                  </button>
                  <button
                    onClick={() => {
                      handleCandidateClick(candidate).then(() => setIsEditing(true));
                    }}
                    className="p-2 text-gray-600 hover:text-black hover:bg-gray-100 rounded-lg transition-colors"
                    title="Modifier"
                  >
                    <Edit2 className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => handleDelete(candidate.id)}
                    className="p-2 text-gray-600 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                    title="Retirer du poste"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {selectedCandidate && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-lg max-w-2xl w-full max-h-[90vh] overflow-y-auto">
            <div className="sticky top-0 bg-white border-b border-gray-200 px-6 py-4 flex items-center justify-between">
              <h2 className="text-2xl font-bold text-gray-900">
                {selectedCandidate.first_name} {selectedCandidate.last_name}
              </h2>
              <button
                onClick={() => setSelectedCandidate(null)}
                className="text-gray-400 hover:text-gray-600 transition-colors"
              >
                <X className="w-6 h-6" />
              </button>
            </div>

            <div className="p-6 space-y-6">
              <div className="space-y-4">
                <h3 className="text-lg font-semibold text-gray-900 flex items-center gap-2">
                  <Key className="w-5 h-5 text-black" />
                  Identifiants de connexion
                </h3>

                {credentials ? (
                  <div className="bg-blue-50 rounded-lg p-4 space-y-3">
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-medium text-gray-700 mb-1">
                          Numéro de connexion
                        </label>
                        <div className="flex items-center gap-1">
                          <input
                            type="text"
                            readOnly
                            value={credentials.username}
                            className="flex-1 px-2 py-1.5 bg-white border border-gray-300 rounded text-sm font-mono"
                          />
                          <button
                            onClick={() => {
                              navigator.clipboard.writeText(credentials.username);
                              setCopiedUsername(true);
                              setTimeout(() => setCopiedUsername(false), 2000);
                            }}
                            className="p-1.5 bg-black text-white rounded hover:bg-gray-800 transition-colors"
                          >
                            {copiedUsername ? (
                              <Check className="w-4 h-4" />
                            ) : (
                              <Copy className="w-4 h-4" />
                            )}
                          </button>
                        </div>
                      </div>

                      <div>
                        <label className="block text-xs font-medium text-gray-700 mb-1">
                          Mot de passe
                        </label>
                        <div className="flex items-center gap-1">
                          <input
                            type="text"
                            readOnly
                            value={credentials.password_plain}
                            className="flex-1 px-2 py-1.5 bg-white border border-gray-300 rounded text-sm font-mono"
                          />
                          <button
                            onClick={() => {
                              navigator.clipboard.writeText(credentials.password_plain);
                              setCopiedPassword(true);
                              setTimeout(() => setCopiedPassword(false), 2000);
                            }}
                            className="p-1.5 bg-black text-white rounded hover:bg-gray-800 transition-colors"
                          >
                            {copiedPassword ? (
                              <Check className="w-4 h-4" />
                            ) : (
                              <Copy className="w-4 h-4" />
                            )}
                          </button>
                        </div>
                      </div>
                    </div>

                    <div className="pt-2 border-t border-blue-200">
                      <button
                        onClick={copyLoginUrl}
                        className="w-full flex items-center justify-center gap-2 px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors font-medium text-sm"
                      >
                        {copiedUrl ? (
                          <>
                            <Check className="w-4 h-4" />
                            URL copiée
                          </>
                        ) : (
                          <>
                            <Copy className="w-4 h-4" />
                            Copier l'URL de connexion
                          </>
                        )}
                      </button>
                      <p className="text-xs text-gray-500 mt-1.5 text-center">
                        {window.location.origin}
                      </p>
                      <p className="text-xs text-gray-400 mt-1 text-center">
                        Créé le {format(new Date(credentials.created_at), 'dd/MM/yyyy à HH:mm')}
                      </p>
                    </div>
                  </div>
                ) : (
                  <div className="bg-gray-50 rounded-lg p-4 text-center">
                    <p className="text-gray-500 text-sm">Chargement des identifiants...</p>
                  </div>
                )}
              </div>

              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-lg font-semibold text-gray-900">Informations</h3>
                  {!isEditing && (
                    <button
                      onClick={handleEdit}
                      className="px-3 py-1 text-sm bg-black text-white rounded-lg hover:bg-gray-800 transition-colors"
                    >
                      Modifier
                    </button>
                  )}
                </div>

                {isEditing ? (
                  <div className="space-y-3">
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-medium text-gray-700 mb-1">Prénom</label>
                        <input
                          type="text"
                          value={editData.first_name}
                          onChange={(e) => setEditData({ ...editData, first_name: e.target.value })}
                          className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-gray-700 mb-1">Nom</label>
                        <input
                          type="text"
                          value={editData.last_name}
                          onChange={(e) => setEditData({ ...editData, last_name: e.target.value })}
                          className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-gray-700 mb-1">Téléphone</label>
                      <input
                        type="tel"
                        value={editData.phone}
                        onChange={(e) => setEditData({ ...editData, phone: e.target.value })}
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-gray-700 mb-1">Poste</label>
                      <select
                        value={editData.sub_role_id}
                        onChange={(e) => setEditData({ ...editData, sub_role_id: e.target.value })}
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500"
                      >
                        <option value="">-- Sélectionner un poste --</option>
                        {subRoles.map((role) => (
                          <option key={role.id} value={role.id}>
                            {role.display_name}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="flex gap-2">
                      <button
                        onClick={handleSaveEdit}
                        className="flex-1 px-4 py-2 bg-black text-white rounded-lg hover:bg-gray-800 transition-colors text-sm"
                      >
                        Enregistrer
                      </button>
                      <button
                        onClick={() => setIsEditing(false)}
                        className="flex-1 px-4 py-2 bg-gray-200 text-gray-700 rounded-lg hover:bg-gray-300 transition-colors text-sm"
                      >
                        Annuler
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {selectedCandidate.email && (
                      <div className="flex items-center gap-2 text-sm">
                        <Mail className="w-4 h-4 text-gray-400" />
                        <span className="text-gray-900">{selectedCandidate.email}</span>
                      </div>
                    )}
                    {selectedCandidate.phone && (
                      <div className="flex items-center gap-2 text-sm">
                        <Phone className="w-4 h-4 text-gray-400" />
                        <span className="text-gray-900">{selectedCandidate.phone}</span>
                      </div>
                    )}
                    <div className="flex items-center gap-2 text-sm">
                      <Calendar className="w-4 h-4 text-gray-400" />
                      <span className="text-gray-900">Ajouté le {format(new Date(selectedCandidate.created_at), 'dd/MM/yyyy')}</span>
                    </div>
                  </div>
                )}

                {selectedCandidate.position && (
                  <div className="pt-3 border-t border-gray-200">
                    <div className="flex items-center gap-2">
                      <Briefcase className="w-5 h-5 text-black" />
                      <span className="font-medium text-gray-900">{selectedCandidate.position.name}</span>
                    </div>
                    {selectedCandidate.position.description && (
                      <p className="text-sm text-gray-600 mt-1 ml-7">
                        {selectedCandidate.position.description}
                      </p>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
