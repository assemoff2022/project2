import { useState, useEffect } from 'react';
import { X, Users } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useNotification } from '../../contexts/NotificationContext';
import { useAuth } from '../../contexts/AuthContext';

interface Mission {
  id: string;
  title: string;
  description: string;
  mission_number: number;
  channel_name: string;
  channel_description: string;
  subscriber_count: number;
  is_active: boolean;
}

interface Participant {
  id: string;
  first_name: string;
  last_name: string;
  email: string;
  hasMissionAtNumber?: boolean;
  missionTitleAtNumber?: string;
}

interface EditCMMissionModalProps {
  mission: Mission;
  onClose: () => void;
  onSuccess: () => void;
}

export function EditCMMissionModal({ mission, onClose, onSuccess }: EditCMMissionModalProps) {
  const { user } = useAuth();
  const { showNotification } = useNotification();
  const [saving, setSaving] = useState(false);
  const [participants, setParticipants] = useState<Participant[]>([]);
  const [selectedParticipants, setSelectedParticipants] = useState<string[]>([]);
  const [loadingParticipants, setLoadingParticipants] = useState(true);

  const [formData, setFormData] = useState({
    title: mission.title,
    description: mission.description,
    mission_number: mission.mission_number,
    channel_name: mission.channel_name,
    channel_description: mission.channel_description,
    subscriber_count: mission.subscriber_count,
    is_active: mission.is_active,
  });

  useEffect(() => {
    loadParticipantsAndAssignments();
  }, []);

  useEffect(() => {
    loadParticipantsAndAssignments();
  }, [formData.mission_number]);

  const loadParticipantsAndAssignments = async () => {
    try {
      const { data: cmSubRole } = await supabase
        .from('sub_roles')
        .select('id')
        .eq('name', 'Communité Manager')
        .maybeSingle();

      if (!cmSubRole) {
        console.log('[EditCMMissionModal] No Communité Manager sub_role found');
        setLoadingParticipants(false);
        return;
      }

      const { data: participantsData, error: participantsError } = await supabase
        .from('users')
        .select('id, first_name, last_name, email')
        .eq('sub_role_id', cmSubRole.id)
        .order('first_name', { ascending: true });

      if (participantsError) throw participantsError;

      const { data: assignmentsData, error: assignmentsError } = await supabase
        .from('cm_mission_assignments')
        .select('user_id')
        .eq('mission_id', mission.id);

      if (assignmentsError) throw assignmentsError;
      setSelectedParticipants((assignmentsData || []).map(a => a.user_id));

      const { data: allAssignmentsAtNumber, error: allAssignmentsError } = await supabase
        .from('cm_mission_assignments')
        .select(`
          user_id,
          cm_missions!inner(id, title, mission_number)
        `)
        .eq('cm_missions.mission_number', formData.mission_number)
        .neq('cm_missions.id', mission.id);

      if (allAssignmentsError) throw allAssignmentsError;

      const assignmentMap = new Map();
      (allAssignmentsAtNumber || []).forEach((assignment: any) => {
        if (!assignmentMap.has(assignment.user_id)) {
          assignmentMap.set(assignment.user_id, assignment.cm_missions.title);
        }
      });

      const enrichedParticipants = (participantsData || []).map(p => ({
        ...p,
        hasMissionAtNumber: assignmentMap.has(p.id),
        missionTitleAtNumber: assignmentMap.get(p.id) || '',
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
    const availableParticipants = participants.filter(p => !p.hasMissionAtNumber);
    if (selectedParticipants.length === availableParticipants.length) {
      setSelectedParticipants([]);
    } else {
      setSelectedParticipants(availableParticipants.map(p => p.id));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!formData.title.trim() || !formData.description.trim()) {
      showNotification('error', 'Le titre et la description sont requis');
      return;
    }

    setSaving(true);
    try {
      const { error } = await supabase
        .from('cm_missions')
        .update({
          title: formData.title,
          description: formData.description,
          mission_number: formData.mission_number,
          channel_name: formData.channel_name,
          channel_description: formData.channel_description,
          subscriber_count: formData.subscriber_count,
          is_active: formData.is_active,
          updated_at: new Date().toISOString(),
        })
        .eq('id', mission.id);

      if (error) throw error;

      const { error: deleteAssignmentsError } = await supabase
        .from('cm_mission_assignments')
        .delete()
        .eq('mission_id', mission.id);

      if (deleteAssignmentsError) throw deleteAssignmentsError;

      if (selectedParticipants.length > 0) {
        const assignmentsToInsert = selectedParticipants.map(participantId => ({
          mission_id: mission.id,
          user_id: participantId,
          assigned_by: user?.id,
        }));

        const { error: assignmentsError } = await supabase
          .from('cm_mission_assignments')
          .insert(assignmentsToInsert);

        if (assignmentsError) throw assignmentsError;
      }

      showNotification('success', 'Mission modifiée avec succès');
      onSuccess();
    } catch (error) {
      console.error('Error updating mission:', error);
      showNotification('error', 'Erreur lors de la modification de la mission');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-lg max-w-2xl w-full max-h-[90vh] overflow-hidden flex flex-col">
        <div className="p-6 border-b border-gray-200 flex items-center justify-between">
          <h2 className="text-2xl font-bold text-gray-900">Modifier la Mission</h2>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600 transition-colors">
            <X className="w-6 h-6" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 space-y-6">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Numéro de la mission
            </label>
            <input
              type="number"
              min="1"
              value={formData.mission_number}
              onChange={(e) => setFormData({ ...formData, mission_number: parseInt(e.target.value) })}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              required
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Titre de la mission
            </label>
            <input
              type="text"
              value={formData.title}
              onChange={(e) => setFormData({ ...formData, title: e.target.value })}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              required
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Description de la mission
            </label>
            <textarea
              value={formData.description}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              rows={3}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              required
            />
          </div>

          <div className="border-t border-gray-200 pt-6">
            <h3 className="text-lg font-semibold text-gray-900 mb-4">Configuration du canal simulé</h3>

            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Nom du canal Telegram
                </label>
                <input
                  type="text"
                  value={formData.channel_name}
                  onChange={(e) => setFormData({ ...formData, channel_name: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  required
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Description du canal
                </label>
                <input
                  type="text"
                  value={formData.channel_description}
                  onChange={(e) => setFormData({ ...formData, channel_description: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  required
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Nombre d'abonnés simulé
                </label>
                <input
                  type="number"
                  min="0"
                  value={formData.subscriber_count}
                  onChange={(e) => setFormData({ ...formData, subscriber_count: parseInt(e.target.value) })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  required
                />
              </div>
            </div>
          </div>

          <div className="border-t border-gray-200 pt-6">
            <div className="flex items-center gap-2 mb-4">
              <Users className="w-5 h-5 text-gray-700" />
              <h3 className="text-lg font-semibold text-gray-900">Assigner aux participants</h3>
            </div>

            {loadingParticipants ? (
              <div className="text-sm text-gray-500 mb-6">Chargement des participants...</div>
            ) : participants.length === 0 ? (
              <div className="text-sm text-gray-500 mb-6">Aucun participant Community Manager trouvé</div>
            ) : (
              <div className="mb-6">
                <div className="mb-3">
                  <button
                    type="button"
                    onClick={toggleAllParticipants}
                    className="text-sm text-blue-600 hover:text-blue-800 font-medium"
                  >
                    {selectedParticipants.length === participants.filter(p => !p.hasMissionAtNumber).length ? 'Tout désélectionner' : 'Tout sélectionner'}
                  </button>
                </div>

                <div className="max-h-60 overflow-y-auto border border-gray-200 rounded-lg">
                  {participants.map((participant) => (
                    <label
                      key={participant.id}
                      className={`flex items-center gap-3 p-3 border-b border-gray-100 last:border-b-0 ${
                        participant.hasMissionAtNumber
                          ? 'bg-gray-50 cursor-not-allowed opacity-60'
                          : 'hover:bg-gray-50 cursor-pointer'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={selectedParticipants.includes(participant.id)}
                        onChange={() => toggleParticipant(participant.id)}
                        disabled={participant.hasMissionAtNumber}
                        className="w-4 h-4 text-blue-600 border-gray-300 rounded focus:ring-2 focus:ring-blue-500 disabled:cursor-not-allowed disabled:opacity-50"
                      />
                      <div className="flex-1">
                        <div className="text-sm font-medium text-gray-900">
                          {participant.first_name} {participant.last_name}
                        </div>
                        <div className="text-xs text-gray-500">
                          {participant.email}
                        </div>
                        <div className="text-xs mt-1">
                          {participant.hasMissionAtNumber ? (
                            <span className="text-orange-600 font-medium">
                              Déjà sélectionné dans une autre mission Numéro {formData.mission_number}: {participant.missionTitleAtNumber}
                            </span>
                          ) : (
                            <span className="text-green-600 font-medium">
                              Pas encore assigné à Mission {formData.mission_number}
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
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={formData.is_active}
                onChange={(e) => setFormData({ ...formData, is_active: e.target.checked })}
                className="w-4 h-4 text-blue-600 border-gray-300 rounded focus:ring-blue-500"
              />
              <span className="text-sm font-medium text-gray-700">Mission active</span>
            </label>
            <p className="text-xs text-gray-500 mt-1 ml-6">
              Désactivez pour cacher cette mission aux trainees
            </p>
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
            className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {saving ? 'Enregistrement...' : 'Enregistrer'}
          </button>
        </div>
      </div>
    </div>
  );
}
