import { useState, useEffect } from 'react';
import { X, AlertCircle, Upload } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../contexts/AuthContext';
import { CVSource } from '../../types/candidate';
import { BlacklistWarningModal } from '../common/BlacklistWarningModal';

interface AddCandidateModalProps {
  onClose: () => void;
  onSuccess: () => void;
}

export function AddCandidateModal({ onClose, onSuccess }: AddCandidateModalProps) {
  const { user } = useAuth();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [showBlacklistWarning, setShowBlacklistWarning] = useState(false);
  const [blacklistReason, setBlacklistReason] = useState<string | undefined>();
  const [formData, setFormData] = useState({
    firstName: '',
    lastName: '',
    email: '',
    phone: '',
    source: 'Upload' as CVSource,
    suggestedPosition: '',
    internalNotes: '',
  });

  useEffect(() => {
    const savedData = localStorage.getItem('addCandidateForm');
    if (savedData) {
      try {
        setFormData(JSON.parse(savedData));
      } catch (e) {
        console.error('Error parsing saved form data:', e);
      }
    }
  }, []);

  useEffect(() => {
    if (formData.firstName || formData.lastName || formData.email || formData.phone || formData.suggestedPosition || formData.internalNotes) {
      localStorage.setItem('addCandidateForm', JSON.stringify(formData));
    }
  }, [formData]);

  const checkBlacklist = async () => {
    const { data: blacklistedCVs } = await supabase
      .from('cv_files')
      .select('id, first_name, last_name, archived_reason')
      .eq('archive_status', 'BLACKLISTED')
      .ilike('first_name', formData.firstName)
      .ilike('last_name', formData.lastName);

    const { data: blacklistedCandidates } = await supabase
      .from('candidates')
      .select('id, first_name, last_name, archived_reason')
      .eq('archive_status', 'BLACKLISTED')
      .ilike('first_name', formData.firstName)
      .ilike('last_name', formData.lastName);

    if ((blacklistedCVs && blacklistedCVs.length > 0) || (blacklistedCandidates && blacklistedCandidates.length > 0)) {
      const reason = blacklistedCVs?.[0]?.archived_reason || blacklistedCandidates?.[0]?.archived_reason;
      return { isBlacklisted: true, reason };
    }
    return { isBlacklisted: false };
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const { isBlacklisted, reason } = await checkBlacklist();

      if (isBlacklisted) {
        setBlacklistReason(reason);
        setShowBlacklistWarning(true);
        setLoading(false);
        return;
      }

      await performSubmit();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur lors de l\'ajout du candidat');
      setLoading(false);
    }
  };

  const performSubmit = async () => {
    try {
      const { data, error: insertError } = await supabase
        .from('candidates')
        .insert({
          first_name: formData.firstName,
          last_name: formData.lastName,
          email: formData.email,
          phone: formData.phone || null,
          source: formData.source,
          suggested_position: formData.suggestedPosition || null,
          internal_notes: formData.internalNotes || null,
          status: 'CV reçu',
        })
        .select()
        .single();

      if (insertError) throw insertError;

      await supabase.from('candidate_status_history').insert({
        candidate_id: data.id,
        old_status: null,
        new_status: 'CV reçu',
        changed_by: user?.id,
        comment: 'Candidat ajouté dans le système',
      });

      await supabase.from('activity_logs').insert({
        user_id: user?.id,
        action: 'candidate_created',
        entity_type: 'candidate',
        entity_id: data.id,
        details: { name: `${formData.firstName} ${formData.lastName}` },
      });

      localStorage.removeItem('addCandidateForm');
      onSuccess();
      onClose();
    } catch (err) {
      throw err;
    } finally {
      setLoading(false);
    }
  };

  const handleBlacklistConfirm = async () => {
    setShowBlacklistWarning(false);
    setLoading(true);
    await performSubmit();
  };

  const handleBlacklistCancel = () => {
    setShowBlacklistWarning(false);
    setBlacklistReason(undefined);
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
      <div className="bg-white rounded-lg shadow-xl max-w-2xl w-full max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between p-6 border-b border-gray-200">
          <h2 className="text-xl font-semibold text-gray-900">Ajouter un candidat</h2>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 transition-colors"
          >
            <X className="w-6 h-6" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-lg flex items-start gap-2">
              <AlertCircle className="w-5 h-5 text-red-600 flex-shrink-0 mt-0.5" />
              <p className="text-sm text-red-600">{error}</p>
            </div>
          )}

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Prénom *
              </label>
              <input
                type="text"
                value={formData.firstName}
                onChange={(e) => setFormData({ ...formData, firstName: e.target.value })}
                required
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Nom *
              </label>
              <input
                type="text"
                value={formData.lastName}
                onChange={(e) => setFormData({ ...formData, lastName: e.target.value })}
                required
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Email *
            </label>
            <input
              type="email"
              value={formData.email}
              onChange={(e) => setFormData({ ...formData, email: e.target.value })}
              required
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Téléphone
            </label>
            <input
              type="tel"
              value={formData.phone}
              onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Source du CV *
            </label>
            <select
              value={formData.source}
              onChange={(e) => setFormData({ ...formData, source: e.target.value as CVSource })}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            >
              <option value="Upload">Upload</option>
              <option value="Email">Email</option>
              <option value="WhatsApp">WhatsApp</option>
              <option value="Scan">Scan/Photo</option>
              <option value="Interne">Recommandation interne</option>
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Poste suggéré (informatif)
            </label>
            <input
              type="text"
              value={formData.suggestedPosition}
              onChange={(e) => setFormData({ ...formData, suggestedPosition: e.target.value })}
              placeholder="Ex: Support client, Closer..."
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Notes internes
            </label>
            <textarea
              value={formData.internalNotes}
              onChange={(e) => setFormData({ ...formData, internalNotes: e.target.value })}
              rows={3}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              placeholder="Notes pour l'équipe de recrutement..."
            />
          </div>

          <div className="flex items-center justify-end gap-3 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-gray-700 hover:bg-gray-100 rounded-lg transition-colors"
            >
              Annuler
            </button>
            <button
              type="submit"
              disabled={loading}
              className="px-4 py-2 bg-black text-white rounded-lg hover:bg-gray-800 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
              {loading ? 'Ajout en cours...' : 'Ajouter le candidat'}
            </button>
          </div>
        </form>
      </div>

      {showBlacklistWarning && (
        <BlacklistWarningModal
          firstName={formData.firstName}
          lastName={formData.lastName}
          reason={blacklistReason}
          onConfirm={handleBlacklistConfirm}
          onCancel={handleBlacklistCancel}
        />
      )}
    </div>
  );
}
