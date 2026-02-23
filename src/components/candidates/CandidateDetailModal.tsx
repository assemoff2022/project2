import { useState, useEffect } from 'react';
import { X, Mail, Phone, Calendar, MapPin, AlertCircle, Briefcase, FileText, Maximize2 } from 'lucide-react';
import { Candidate, CandidateStatus } from '../../types/candidate';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../contexts/AuthContext';
import { useNotification } from '../../contexts/NotificationContext';
import { format } from 'date-fns';

interface CandidateDetailModalProps {
  candidate: Candidate;
  onClose: () => void;
  onUpdate: () => void;
}

interface SubRole {
  id: string;
  name: string;
  display_name: string;
}

interface CVFileData {
  id: string;
  file_url: string | null;
  file_type: 'PDF' | 'IMAGE';
  file_name: string;
}

const statusOptions: CandidateStatus[] = [
  'CV reçu',
  'À analyser',
  'À contacter',
  'Contacté',
  'Entretien prévu',
  'Absent entretien',
  'Entretien réalisé',
  'Proposé pour formation',
  'Niveau insuffisant',
  'Refusé',
  'Recruté',
  'Actif',
];

export function CandidateDetailModal({ candidate, onClose, onUpdate }: CandidateDetailModalProps) {
  const { user } = useAuth();
  const { showNotification } = useNotification();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [showPositionForm, setShowPositionForm] = useState(false);
  const [subRoles, setSubRoles] = useState<SubRole[]>([]);
  const [selectedSubRole, setSelectedSubRole] = useState('');
  const [cvFile, setCvFile] = useState<CVFileData | null>(null);
  const [showFullScreenCV, setShowFullScreenCV] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [editData, setEditData] = useState({
    first_name: candidate.first_name,
    last_name: candidate.last_name,
    phone: candidate.phone,
    suggested_position: candidate.suggested_position || '',
    availability: candidate.availability || '',
    languages: candidate.languages || [],
    general_experience: candidate.general_experience || '',
    internal_notes: candidate.internal_notes || ''
  });

  useEffect(() => {
    loadSubRoles();
    if (candidate.cv_file_id) {
      loadCVFile();
    }
  }, [candidate.cv_file_id]);

  const loadSubRoles = async () => {
    try {
      const { data, error } = await supabase
        .from('sub_roles')
        .select('id, name, display_name')
        .order('display_name');

      if (error) throw error;
      setSubRoles(data || []);
    } catch (err) {
      console.error('Error loading sub roles:', err);
    }
  };

  const loadCVFile = async () => {
    try {
      const { data, error } = await supabase
        .from('cv_files')
        .select('id, file_url, file_type, file_name')
        .eq('id', candidate.cv_file_id)
        .maybeSingle();

      if (error) throw error;
      setCvFile(data);
    } catch (err) {
      console.error('Error loading CV file:', err);
    }
  };

  const handleUpdate = async () => {
    setError('');
    setLoading(true);

    try {
      const { error: updateError } = await supabase
        .from('candidates')
        .update({
          first_name: editData.first_name,
          last_name: editData.last_name,
          phone: editData.phone,
          suggested_position: editData.suggested_position || null,
          availability: editData.availability || null,
          languages: editData.languages,
          general_experience: editData.general_experience || null,
          internal_notes: editData.internal_notes || null
        })
        .eq('id', candidate.id);

      if (updateError) throw updateError;

      showNotification('success', 'Candidat mis à jour avec succès');
      setIsEditing(false);
      onUpdate();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur lors de la mise à jour');
      showNotification('error', 'Erreur lors de la mise à jour');
    } finally {
      setLoading(false);
    }
  };

  const handleAssignPosition = async () => {
    if (!selectedSubRole) {
      setError('Veuillez sélectionner un poste');
      return;
    }

    if (!candidate.first_name || !candidate.last_name) {
      setError('Le candidat doit avoir un prénom et un nom');
      return;
    }

    setError('');
    setLoading(true);

    try {
      const { data: sessionData, error: sessionError } = await supabase.auth.getSession();

      if (sessionError || !sessionData?.session) {
        console.error('Session error:', sessionError);
        const { data: refreshData, error: refreshError } = await supabase.auth.refreshSession();

        if (refreshError || !refreshData?.session) {
          throw new Error('Session expirée. Veuillez vous reconnecter.');
        }

        sessionData.session = refreshData.session;
      }

      const apiUrl = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/assign-candidate-position`;

      const requestData = {
        candidateId: candidate.id,
        subRoleId: selectedSubRole,
        firstName: candidate.first_name,
        lastName: candidate.last_name,
      };

      console.log('Assigning position with data:', requestData);
      console.log('API URL:', apiUrl);

      let response;
      try {
        response = await fetch(apiUrl, {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${sessionData.session.access_token}`,
            'Content-Type': 'application/json',
            'apikey': import.meta.env.VITE_SUPABASE_ANON_KEY,
          },
          body: JSON.stringify(requestData),
        });
      } catch (fetchError) {
        console.error('Fetch failed:', fetchError);
        throw new Error(`Erreur réseau: ${fetchError instanceof Error ? fetchError.message : 'Impossible de contacter le serveur'}`);
      }

      console.log('Response status:', response.status, response.statusText);

      let result;
      try {
        const responseText = await response.text();
        console.log('Response text:', responseText);
        result = JSON.parse(responseText);
      } catch (parseError) {
        console.error('Failed to parse response:', parseError);
        throw new Error(`Erreur de communication: impossible de lire la réponse du serveur (status ${response.status})`);
      }

      console.log('Assignment response:', result);

      if (!response.ok || !result.success) {
        const errorMessage = result.error || result.message || `Erreur ${response.status}: ${response.statusText}`;
        console.error('Assignment failed:', errorMessage);
        throw new Error(errorMessage);
      }

      showNotification('success', 'Poste assigné avec succès !');
      onUpdate();
      onClose();
    } catch (err) {
      let errorMessage = 'Erreur inconnue lors de l\'assignation du poste';

      if (err instanceof Error) {
        errorMessage = err.message;
      } else if (typeof err === 'string') {
        errorMessage = err;
      } else if (err && typeof err === 'object' && 'message' in err) {
        errorMessage = String((err as any).message);
      }

      console.error('Assignment error details:', {
        error: err,
        type: typeof err,
        message: errorMessage,
      });

      setError(errorMessage);
      showNotification('error', errorMessage);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
      <div className="bg-white rounded-lg shadow-xl max-w-4xl w-full max-h-[90vh] overflow-y-auto">
        <div className="sticky top-0 bg-white border-b px-6 py-4 flex items-center justify-between">
          <h2 className="text-2xl font-bold text-gray-900">Détails du Candidat</h2>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 transition-colors"
          >
            <X className="w-6 h-6" />
          </button>
        </div>

        <div className="p-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
            <div className="space-y-3">
              <div className="flex items-center justify-between mb-3 pb-2 border-b">
                <h3 className="text-sm font-semibold text-gray-900">
                  Informations générales
                </h3>
                {!isEditing && (
                  <button
                    onClick={() => setIsEditing(true)}
                    className="text-sm text-black hover:text-gray-700 font-medium"
                  >
                    Modifier
                  </button>
                )}
              </div>

              {!isEditing ? (
                <>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <span className="text-xs text-gray-500">Prénom</span>
                      <div className="text-sm text-gray-900 mt-1">{candidate.first_name}</div>
                    </div>
                    <div>
                      <span className="text-xs text-gray-500">Nom</span>
                      <div className="text-sm text-gray-900 mt-1">{candidate.last_name}</div>
                    </div>
                    <div>
                      <span className="text-xs text-gray-500">Téléphone</span>
                      <div className="flex items-center gap-1 text-sm text-gray-900 mt-1">
                        <Phone className="w-4 h-4 text-gray-400" />
                        {candidate.phone || 'Non renseigné'}
                      </div>
                    </div>
                    <div>
                      <span className="text-xs text-gray-500">Date d'ajout</span>
                      <div className="flex items-center gap-1 text-sm text-gray-900 mt-1">
                        <Calendar className="w-4 h-4 text-gray-400" />
                        {format(new Date(candidate.created_at), 'dd/MM/yyyy')}
                      </div>
                    </div>
                    {candidate.suggested_position && (
                      <div className="col-span-2">
                        <span className="text-xs text-gray-500">Poste suggéré</span>
                        <div className="text-sm text-gray-900 mt-1">{candidate.suggested_position}</div>
                      </div>
                    )}
                    {candidate.availability && (
                      <div className="col-span-2">
                        <span className="text-xs text-gray-500">Disponibilité</span>
                        <div className="text-sm text-gray-900 mt-1">{candidate.availability}</div>
                      </div>
                    )}
                  </div>

                  {candidate.languages && candidate.languages.length > 0 && (
                    <div className="pt-2">
                      <span className="text-xs text-gray-500">Langues</span>
                      <div className="flex flex-wrap gap-2 mt-1">
                        {candidate.languages.map((lang, index) => (
                          <span
                            key={index}
                            className="px-2 py-0.5 bg-gray-100 text-gray-700 rounded-full text-xs"
                          >
                            {lang}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                  {candidate.general_experience && (
                    <div className="pt-2">
                      <span className="text-xs text-gray-500">Expérience générale</span>
                      <p className="text-sm text-gray-900 mt-1">{candidate.general_experience}</p>
                    </div>
                  )}

                  <div className="pt-2">
                    <span className="text-xs text-gray-500">Commentaire</span>
                    <div className="mt-1 p-2 bg-yellow-50 border border-yellow-200 rounded text-sm text-gray-900">
                      {candidate.internal_notes || 'Aucun commentaire'}
                    </div>
                  </div>
                </>
              ) : (
                <div className="space-y-4">
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-gray-700 mb-1">
                        Prénom *
                      </label>
                      <input
                        type="text"
                        value={editData.first_name}
                        onChange={(e) => setEditData({ ...editData, first_name: e.target.value })}
                        required
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-gray-700 mb-1">
                        Nom *
                      </label>
                      <input
                        type="text"
                        value={editData.last_name}
                        onChange={(e) => setEditData({ ...editData, last_name: e.target.value })}
                        required
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500"
                      />
                    </div>
                    <div className="col-span-2">
                      <label className="block text-xs font-medium text-gray-700 mb-1">
                        Téléphone
                      </label>
                      <input
                        type="tel"
                        value={editData.phone}
                        onChange={(e) => setEditData({ ...editData, phone: e.target.value })}
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-gray-700 mb-1">
                      Commentaire
                    </label>
                    <textarea
                      value={editData.internal_notes}
                      onChange={(e) => setEditData({ ...editData, internal_notes: e.target.value })}
                      rows={3}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500"
                    />
                  </div>

                  <div className="flex gap-3 pt-2">
                    <button
                      onClick={handleUpdate}
                      disabled={loading}
                      className="flex-1 px-4 py-2 bg-black text-white rounded-lg hover:bg-gray-800 disabled:opacity-50 text-sm"
                    >
                      {loading ? 'Enregistrement...' : 'Enregistrer'}
                    </button>
                    <button
                      onClick={() => {
                        setIsEditing(false);
                        setEditData({
                          first_name: candidate.first_name,
                          last_name: candidate.last_name,
                          phone: candidate.phone,
                          suggested_position: candidate.suggested_position || '',
                          availability: candidate.availability || '',
                          languages: candidate.languages || [],
                          general_experience: candidate.general_experience || '',
                          internal_notes: candidate.internal_notes || ''
                        });
                      }}
                      className="flex-1 px-4 py-2 bg-gray-200 text-gray-700 rounded-lg hover:bg-gray-300 text-sm"
                    >
                      Annuler
                    </button>
                  </div>
                </div>
              )}

              {!isEditing && (
                <div className="border-t border-gray-200 pt-4 mt-4">
                  <h3 className="text-sm font-semibold text-gray-900 mb-3 flex items-center gap-2">
                    <Briefcase className="w-4 h-4" />
                    Assigner un poste
                  </h3>

                  {!showPositionForm ? (
                    <button
                      onClick={() => setShowPositionForm(true)}
                      className="w-full px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors text-sm"
                    >
                      Assigner un poste
                    </button>
                  ) : (
                    <div className="space-y-3">
                      <div>
                        <label className="block text-xs font-medium text-gray-700 mb-1">
                          Sélectionner un poste *
                        </label>
                        <select
                          value={selectedSubRole}
                          onChange={(e) => setSelectedSubRole(e.target.value)}
                          className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                        >
                          <option value="">-- Choisir un poste --</option>
                          {subRoles.map((role) => (
                            <option key={role.id} value={role.id}>
                              {role.display_name}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="flex gap-3">
                        <button
                          onClick={handleAssignPosition}
                          disabled={loading || !selectedSubRole}
                          className="flex-1 px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors text-sm"
                        >
                          {loading ? 'Assignation...' : 'Confirmer'}
                        </button>
                        <button
                          onClick={() => setShowPositionForm(false)}
                          className="flex-1 px-4 py-2 bg-gray-200 text-gray-700 rounded-lg hover:bg-gray-300 transition-colors text-sm"
                        >
                          Annuler
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>

            <div>
              {cvFile && (
                <>
                  <div className="flex items-center justify-between mb-2">
                    <label className="block text-sm font-medium text-gray-700">
                      CV joint
                    </label>
                    {cvFile.file_url && cvFile.file_type === 'IMAGE' && (
                      <button
                        onClick={() => setShowFullScreenCV(true)}
                        className="flex items-center gap-2 px-3 py-1 text-sm bg-black text-white rounded-lg hover:bg-gray-800 transition-colors"
                      >
                        <Maximize2 className="w-4 h-4" />
                        Plein écran
                      </button>
                    )}
                  </div>
                  {cvFile.file_url ? (
                    cvFile.file_type === 'PDF' ? (
                      <div className="w-full h-96 border border-gray-300 rounded-lg bg-gray-50 flex items-center justify-center">
                        <a
                          href={cvFile.file_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex flex-col items-center gap-3 px-6 py-4 bg-white border-2 border-black rounded-lg hover:bg-gray-100 transition-colors"
                        >
                          <FileText className="w-12 h-12 text-black" />
                          <span className="text-sm font-medium text-black">Ouvrir le PDF</span>
                        </a>
                      </div>
                    ) : (
                      <img
                        src={cvFile.file_url}
                        alt="CV"
                        className="w-full h-96 object-contain border border-gray-300 rounded-lg cursor-pointer"
                        onClick={() => setShowFullScreenCV(true)}
                      />
                    )
                  ) : (
                    <div className="w-full h-96 bg-gray-100 rounded-lg flex items-center justify-center">
                      <p className="text-gray-500">Aucun fichier disponible</p>
                    </div>
                  )}
                </>
              )}
            </div>
          </div>

          {error && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-lg flex items-start gap-2">
              <AlertCircle className="w-5 h-5 text-red-600 flex-shrink-0 mt-0.5" />
              <p className="text-sm text-red-600">{error}</p>
            </div>
          )}
        </div>
      </div>

      {showFullScreenCV && cvFile?.file_url && cvFile.file_type === 'IMAGE' && (
        <div className="fixed inset-0 bg-black bg-opacity-90 flex items-center justify-center p-4 z-[60]">
          <div className="relative w-full h-full max-w-7xl">
            <button
              onClick={() => setShowFullScreenCV(false)}
              className="absolute top-4 right-4 p-2 bg-white rounded-lg hover:bg-gray-100 transition-colors z-10"
            >
              <X className="w-6 h-6 text-gray-900" />
            </button>
            <img
              src={cvFile.file_url}
              alt="CV Full Screen"
              className="w-full h-full object-contain"
            />
          </div>
        </div>
      )}
    </div>
  );
}
