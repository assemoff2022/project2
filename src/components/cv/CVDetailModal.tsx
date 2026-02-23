import { useState, useEffect } from 'react';
import { X, Phone, FileText, Calendar, User, Maximize2 } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useNotification } from '../../contexts/NotificationContext';
import { BlacklistWarningModal } from '../common/BlacklistWarningModal';

interface CVFile {
  id: string;
  first_name: string | null;
  last_name: string | null;
  phone_number: string | null;
  cv_status: string;
  file_type: 'PDF' | 'IMAGE';
  file_url: string | null;
  notes: string | null;
  created_at: string;
}

interface FormationDate {
  id: string;
  date: string;
  description: string | null;
  capacity: number;
}

interface CVDetailModalProps {
  cv: CVFile;
  onClose: () => void;
  onUpdate: () => void;
  startInEditMode?: boolean;
}

export function CVDetailModal({ cv, onClose, onUpdate, startInEditMode = false }: CVDetailModalProps) {
  const { showNotification } = useNotification();
  const [showParticipationForm, setShowParticipationForm] = useState(false);
  const [isEditing, setIsEditing] = useState(startInEditMode);
  const [showFullScreenCV, setShowFullScreenCV] = useState(false);
  const [formationDates, setFormationDates] = useState<FormationDate[]>([]);
  const [currentCV, setCurrentCV] = useState(cv);
  const [editData, setEditData] = useState({
    first_name: cv.first_name || '',
    last_name: cv.last_name || '',
    phone_number: cv.phone_number || '',
    cv_status: cv.cv_status,
    notes: cv.notes || ''
  });
  const [formData, setFormData] = useState({
    training_date: ''
  });
  const [submitting, setSubmitting] = useState(false);
  const [showBlacklistWarning, setShowBlacklistWarning] = useState(false);
  const [blacklistReason, setBlacklistReason] = useState<string | undefined>();
  const [pendingAction, setPendingAction] = useState<'update' | 'participation' | null>(null);

  useEffect(() => {
    loadFormationDates();
  }, []);

  const loadFormationDates = async () => {
    try {
      const { data, error } = await supabase
        .from('formation_dates')
        .select('*')
        .eq('is_active', true)
        .gte('date', new Date().toISOString().split('T')[0])
        .order('date');

      if (error) throw error;
      setFormationDates(data || []);
    } catch (error) {
      console.error('Error loading formation dates:', error);
    }
  };

  const checkBlacklist = async (firstName: string, lastName: string) => {
    const { data: blacklistedCVs } = await supabase
      .from('cv_files')
      .select('id, first_name, last_name, archived_reason')
      .eq('archive_status', 'BLACKLISTED')
      .ilike('first_name', firstName)
      .ilike('last_name', lastName);

    const { data: blacklistedCandidates } = await supabase
      .from('candidates')
      .select('id, first_name, last_name, archived_reason')
      .eq('archive_status', 'BLACKLISTED')
      .ilike('first_name', firstName)
      .ilike('last_name', lastName);

    if ((blacklistedCVs && blacklistedCVs.length > 0) || (blacklistedCandidates && blacklistedCandidates.length > 0)) {
      const reason = blacklistedCVs?.[0]?.archived_reason || blacklistedCandidates?.[0]?.archived_reason;
      return { isBlacklisted: true, reason };
    }
    return { isBlacklisted: false };
  };

  const handleUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);

    try {
      if (editData.first_name && editData.last_name) {
        const { isBlacklisted, reason } = await checkBlacklist(editData.first_name, editData.last_name);

        if (isBlacklisted) {
          setBlacklistReason(reason);
          setPendingAction('update');
          setShowBlacklistWarning(true);
          setSubmitting(false);
          return;
        }
      }

      await performUpdate();
    } catch (error: any) {
      console.error('Error updating CV:', error);
      showNotification('error', `Erreur: ${error?.message || 'Erreur lors de la mise à jour du CV'}`);
      setSubmitting(false);
    }
  };

  const performUpdate = async () => {
    try {
      const { error } = await supabase
        .from('cv_files')
        .update({
          first_name: editData.first_name || null,
          last_name: editData.last_name || null,
          phone_number: editData.phone_number || null,
          cv_status: editData.cv_status,
          notes: editData.notes || null
        })
        .eq('id', cv.id);

      if (error) throw error;

      setCurrentCV({
        ...currentCV,
        first_name: editData.first_name || null,
        last_name: editData.last_name || null,
        phone_number: editData.phone_number || null,
        cv_status: editData.cv_status,
        notes: editData.notes || null
      });

      showNotification('success', 'CV mis à jour avec succès !');
      onUpdate();
      setIsEditing(false);
    } finally {
      setSubmitting(false);
      setPendingAction(null);
    }
  };

  const handleSubmitParticipation = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);

    try {
      const firstName = editData.first_name || 'Candidat';
      const lastName = editData.last_name || 'Formation';

      if (editData.first_name && editData.last_name) {
        const { isBlacklisted, reason } = await checkBlacklist(firstName, lastName);

        if (isBlacklisted) {
          setBlacklistReason(reason);
          setPendingAction('participation');
          setShowBlacklistWarning(true);
          setSubmitting(false);
          return;
        }
      }

      await performParticipation();
    } catch (error: any) {
      console.error('Error creating participation:', error);
      showNotification('error', `Erreur: ${error?.message || 'Erreur lors de la création de la participation'}`);
      setSubmitting(false);
    }
  };

  const performParticipation = async () => {
    try {
      const firstName = editData.first_name || 'Candidat';
      const lastName = editData.last_name || 'Formation';

      const { data: candidate, error: candidateError } = await supabase
        .from('candidates')
        .insert({
          first_name: firstName,
          last_name: lastName,
          email: null,
          phone: editData.phone_number || null,
          status: 'Proposé pour formation',
          training_date: formData.training_date,
          cv_file_id: cv.id
        })
        .select()
        .single();

      if (candidateError) {
        console.error('Candidate error:', candidateError);
        throw candidateError;
      }

      const { error: cvUpdateError } = await supabase
        .from('cv_files')
        .update({
          cv_status: 'CONTACTE',
          candidate_id: candidate.id
        })
        .eq('id', cv.id);

      if (cvUpdateError) {
        console.error('CV update error:', cvUpdateError);
        throw cvUpdateError;
      }

      showNotification('success', 'Candidat ajouté avec succès !');
      onUpdate();
      onClose();
    } catch (error: any) {
      console.error('Error creating candidate:', error);
      const errorMessage = error?.message || 'Erreur lors de la création du candidat';
      showNotification('error', `Erreur: ${errorMessage}`);
    } finally {
      setSubmitting(false);
      setPendingAction(null);
    }
  };

  const handleBlacklistConfirm = async () => {
    setShowBlacklistWarning(false);
    setSubmitting(true);

    if (pendingAction === 'update') {
      await performUpdate();
    } else if (pendingAction === 'participation') {
      await performParticipation();
    }
  };

  const handleBlacklistCancel = () => {
    setShowBlacklistWarning(false);
    setPendingAction(null);
    setBlacklistReason(undefined);
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-lg shadow-xl max-w-4xl w-full max-h-[90vh] overflow-y-auto">
        <div className="sticky top-0 bg-white border-b px-6 py-4 flex items-center justify-between">
          <h2 className="text-2xl font-bold text-gray-900">Détails du CV</h2>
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
                      <div className="flex items-center gap-1 text-sm text-gray-900 mt-1">
                        <User className="w-4 h-4 text-gray-400" />
                        {currentCV.first_name || 'Non renseigné'}
                      </div>
                    </div>
                    <div>
                      <span className="text-xs text-gray-500">Nom</span>
                      <div className="flex items-center gap-1 text-sm text-gray-900 mt-1">
                        <User className="w-4 h-4 text-gray-400" />
                        {currentCV.last_name || 'Non renseigné'}
                      </div>
                    </div>
                    <div>
                      <span className="text-xs text-gray-500">Téléphone</span>
                      <div className="flex items-center gap-1 text-sm text-gray-900 mt-1">
                        <Phone className="w-4 h-4 text-gray-400" />
                        {currentCV.phone_number || 'Non renseigné'}
                      </div>
                    </div>
                    <div>
                      <span className="text-xs text-gray-500">Statut</span>
                      <div className="mt-1">
                        <span className={`inline-flex px-2 py-0.5 rounded-full text-xs font-medium ${
                          currentCV.cv_status === 'A_CONTACTER' ? 'bg-yellow-100 text-yellow-800' :
                          currentCV.cv_status === 'CONTACTE' ? 'bg-blue-100 text-blue-800' :
                          'bg-gray-100 text-gray-800'
                        }`}>
                          {currentCV.cv_status === 'A_CONTACTER' ? 'À contacter' :
                           currentCV.cv_status === 'CONTACTE' ? 'Contacté' :
                           'Sans réponse'}
                        </span>
                      </div>
                    </div>
                    <div>
                      <span className="text-xs text-gray-500">Type</span>
                      <div className="flex items-center gap-1 text-sm text-gray-900 mt-1">
                        <FileText className="w-4 h-4 text-gray-400" />
                        {currentCV.file_type}
                      </div>
                    </div>
                    <div>
                      <span className="text-xs text-gray-500">Ajouté le</span>
                      <div className="flex items-center gap-1 text-sm text-gray-900 mt-1">
                        <Calendar className="w-4 h-4 text-gray-400" />
                        {new Date(currentCV.created_at).toLocaleDateString('fr-FR')}
                      </div>
                    </div>
                  </div>

                  {currentCV.notes && (
                    <div className="pt-2">
                      <span className="text-xs text-gray-500">Notes</span>
                      <p className="text-sm text-gray-900 whitespace-pre-wrap mt-1">{currentCV.notes}</p>
                    </div>
                  )}
                </>
              ) : (
                <form onSubmit={handleUpdate} className="space-y-4">
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-gray-700 mb-1">
                        Prénom
                      </label>
                      <input
                        type="text"
                        value={editData.first_name}
                        onChange={(e) => setEditData({ ...editData, first_name: e.target.value })}
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500"
                        placeholder="Prénom"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-gray-700 mb-1">
                        Nom
                      </label>
                      <input
                        type="text"
                        value={editData.last_name}
                        onChange={(e) => setEditData({ ...editData, last_name: e.target.value })}
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500"
                        placeholder="Nom"
                      />
                    </div>

                    <div className="col-span-2">
                      <label className="block text-xs font-medium text-gray-700 mb-1">
                        Téléphone
                      </label>
                      <input
                        type="tel"
                        value={editData.phone_number}
                        onChange={(e) => setEditData({ ...editData, phone_number: e.target.value })}
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500"
                        placeholder="Numéro de téléphone"
                      />
                    </div>

                    <div className="col-span-2">
                      <label className="block text-xs font-medium text-gray-700 mb-1">
                        Statut
                      </label>
                      <select
                        value={editData.cv_status}
                        onChange={(e) => setEditData({ ...editData, cv_status: e.target.value })}
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500"
                      >
                        <option value="A_CONTACTER">À contacter</option>
                        <option value="CONTACTE">Contacté</option>
                        <option value="SANS_REPONSE">Sans réponse</option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-gray-700 mb-1">
                      Notes
                    </label>
                    <textarea
                      value={editData.notes}
                      onChange={(e) => setEditData({ ...editData, notes: e.target.value })}
                      rows={3}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500"
                      placeholder="Notes supplémentaires..."
                    />
                  </div>

                  <div className="flex gap-3 pt-2">
                    <button
                      type="submit"
                      disabled={submitting}
                      className="flex-1 px-4 py-2 bg-black text-white rounded-lg hover:bg-gray-800 transition-colors disabled:opacity-50 text-sm"
                    >
                      {submitting ? 'Enregistrement...' : 'Enregistrer'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setIsEditing(false);
                        setEditData({
                          first_name: currentCV.first_name || '',
                          last_name: currentCV.last_name || '',
                          phone_number: currentCV.phone_number || '',
                          cv_status: currentCV.cv_status,
                          notes: currentCV.notes || ''
                        });
                      }}
                      className="flex-1 px-4 py-2 bg-gray-200 text-gray-700 rounded-lg hover:bg-gray-300 transition-colors text-sm"
                    >
                      Annuler
                    </button>
                  </div>
                </form>
              )}

              {!isEditing && !showParticipationForm && (
                <div className="border-t border-gray-200 pt-4 mt-4">
                  <button
                    onClick={() => setShowParticipationForm(true)}
                    disabled={!editData.first_name || !editData.last_name}
                    className="w-full px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors text-sm disabled:opacity-50 disabled:cursor-not-allowed"
                    title={!editData.first_name || !editData.last_name ? 'Veuillez renseigner le prénom et le nom avant d\'ajouter à la formation' : ''}
                  >
                    Ajouter à la formation
                  </button>
                </div>
              )}

              {!isEditing && showParticipationForm && (
                <div className="border-t border-gray-200 pt-4 mt-4">
                  <h3 className="text-sm font-semibold text-gray-900 mb-3">
                    Ajouter à la formation
                  </h3>
                  <form onSubmit={handleSubmitParticipation} className="space-y-3">
                    <div>
                      <label className="block text-xs font-medium text-gray-700 mb-1">
                        Date de formation *
                      </label>
                      {formationDates.length > 0 ? (
                        <>
                          <select
                            required
                            value={formData.training_date}
                            onChange={(e) => setFormData({ ...formData, training_date: e.target.value })}
                            className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500"
                          >
                            <option value="">Sélectionner une date de formation</option>
                            {formationDates.map((date) => (
                              <option key={date.id} value={date.date}>
                                {new Date(date.date).toLocaleDateString('fr-FR', {
                                  weekday: 'long',
                                  year: 'numeric',
                                  month: 'long',
                                  day: 'numeric'
                                })}
                                {date.description ? ` - ${date.description}` : ''}
                              </option>
                            ))}
                          </select>
                        </>
                      ) : (
                        <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-3">
                          <p className="text-xs text-yellow-800">
                            Aucune date de formation disponible.
                          </p>
                        </div>
                      )}
                    </div>

                    <div className="flex gap-3">
                      <button
                        type="submit"
                        disabled={submitting}
                        className="flex-1 px-4 py-2 bg-black text-white rounded-lg hover:bg-gray-800 transition-colors disabled:opacity-50 text-sm"
                      >
                        {submitting ? 'Ajout en cours...' : 'Ajouter'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setShowParticipationForm(false)}
                        className="flex-1 px-4 py-2 bg-gray-200 text-gray-700 rounded-lg hover:bg-gray-300 transition-colors text-sm"
                      >
                        Annuler
                      </button>
                    </div>
                  </form>
                </div>
              )}
            </div>

            <div>
              <div className="flex items-center justify-between mb-2">
                <label className="block text-sm font-medium text-gray-700">
                  Aperçu du CV
                </label>
                {currentCV.file_url && currentCV.file_type === 'IMAGE' && (
                  <button
                    onClick={() => setShowFullScreenCV(true)}
                    className="flex items-center gap-2 px-3 py-1 text-sm bg-black text-white rounded-lg hover:bg-gray-800 transition-colors"
                  >
                    <Maximize2 className="w-4 h-4" />
                    Plein écran
                  </button>
                )}
              </div>
              {currentCV.file_url ? (
                currentCV.file_type === 'PDF' ? (
                  <div className="w-full h-96 border border-gray-300 rounded-lg bg-gray-50 flex items-center justify-center">
                    <a
                      href={currentCV.file_url}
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
                    src={currentCV.file_url}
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
            </div>
          </div>
        </div>
      </div>

      {showFullScreenCV && currentCV.file_url && currentCV.file_type === 'IMAGE' && (
        <div className="fixed inset-0 bg-black bg-opacity-90 flex items-center justify-center p-4 z-[60]">
          <div className="relative w-full h-full max-w-7xl">
            <button
              onClick={() => setShowFullScreenCV(false)}
              className="absolute top-4 right-4 p-2 bg-white rounded-lg hover:bg-gray-100 transition-colors z-10"
            >
              <X className="w-6 h-6 text-gray-900" />
            </button>
            <img
              src={currentCV.file_url}
              alt="CV Full Screen"
              className="w-full h-full object-contain"
            />
          </div>
        </div>
      )}

      {showBlacklistWarning && (
        <BlacklistWarningModal
          firstName={editData.first_name || ''}
          lastName={editData.last_name || ''}
          reason={blacklistReason}
          onConfirm={handleBlacklistConfirm}
          onCancel={handleBlacklistCancel}
        />
      )}
    </div>
  );
}
