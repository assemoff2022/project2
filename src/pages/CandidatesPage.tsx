import { useState, useEffect } from 'react';
import { Users, Calendar } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { Candidate } from '../types/candidate';
import { AddFormationDateModal } from '../components/candidates/AddFormationDateModal';
import { CandidateCard } from '../components/candidates/CandidateCard';
import { CandidateDetailModal } from '../components/candidates/CandidateDetailModal';
import { DeleteCVConfirmModal } from '../components/cv/DeleteCVConfirmModal';
import { useNotification } from '../contexts/NotificationContext';

interface FormationDate {
  id: string;
  date: string;
  description: string | null;
  capacity: number;
}

export function CandidatesPage() {
  const { showNotification } = useNotification();
  const [candidates, setCandidates] = useState<Candidate[]>([]);
  const [allFormationDates, setAllFormationDates] = useState<FormationDate[]>([]);
  const [trainingDates, setTrainingDates] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [showAddModal, setShowAddModal] = useState(false);
  const [selectedCandidate, setSelectedCandidate] = useState<Candidate | null>(null);
  const [candidateToDelete, setCandidateToDelete] = useState<Candidate | null>(null);

  const loadFormationDates = async () => {
    try {
      const today = new Date().toISOString().split('T')[0];
      const { data, error } = await supabase
        .from('formation_dates')
        .select('*')
        .eq('is_active', true)
        .gte('date', today)
        .order('date', { ascending: true });

      if (error) throw error;
      setAllFormationDates(data || []);
    } catch (error) {
      console.error('Error loading formation dates:', error);
    }
  };

  const loadCandidates = async () => {
    try {
      const { data, error } = await supabase
        .from('candidates')
        .select('*')
        .is('sub_role_id', null)
        .eq('archive_status', 'ACTIVE')
        .order('created_at', { ascending: false});

      if (error) throw error;

      const candidatesWithUsers = (data || []).filter(c => c.user_id);
      let candidatesWithPastDates: string[] = [];

      if (candidatesWithUsers.length > 0) {
        const userIds = candidatesWithUsers.map(c => c.user_id);

        const { data: allParticipantsData } = await supabase
          .from('calendar_participants')
          .select(`
            user_id,
            calendar_id,
            training_calendar!inner(start_date)
          `)
          .in('user_id', userIds)
          .order('training_calendar(start_date)', { ascending: true });

        if (allParticipantsData) {
          const futureDates: Record<string, string> = {};
          const today = new Date().toISOString();

          allParticipantsData.forEach((p: any) => {
            const trainingDate = p.training_calendar.start_date;

            if (trainingDate < today) {
              if (!candidatesWithPastDates.includes(p.user_id)) {
                candidatesWithPastDates.push(p.user_id);
              }
            } else if (p.user_id && !futureDates[p.user_id]) {
              futureDates[p.user_id] = trainingDate;
            }
          });

          setTrainingDates(futureDates);
        }
      }

      const filteredCandidates = (data || []).filter(c =>
        !c.user_id || !candidatesWithPastDates.includes(c.user_id)
      );

      setCandidates(filteredCandidates);
    } catch (error) {
      console.error('Error loading candidates:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadFormationDates();
    loadCandidates();
  }, []);

  const handleArchiveCandidate = async (id: string, reason: string) => {
    try {
      const { error } = await supabase
        .from('candidates')
        .update({
          archive_status: 'ARCHIVED',
          archived_at: new Date().toISOString(),
          archived_reason: reason || null
        })
        .eq('id', id);

      if (error) throw error;
      showNotification('success', 'Candidat archivé avec succès');
      loadCandidates();
      setCandidateToDelete(null);
    } catch (error) {
      console.error('Error archiving candidate:', error);
      showNotification('error', 'Erreur lors de l\'archivage');
    }
  };

  const handleBlacklistCandidate = async (id: string, reason: string) => {
    try {
      const { error } = await supabase
        .from('candidates')
        .update({
          archive_status: 'BLACKLISTED',
          archived_at: new Date().toISOString(),
          archived_reason: reason || null
        })
        .eq('id', id);

      if (error) throw error;
      showNotification('success', 'Candidat ajouté à la liste noire');
      loadCandidates();
      setCandidateToDelete(null);
    } catch (error) {
      console.error('Error blacklisting candidate:', error);
      showNotification('error', 'Erreur lors de l\'ajout à la liste noire');
    }
  };

  const handlePermanentDeleteCandidate = async (id: string) => {
    try {
      const { error } = await supabase
        .from('candidates')
        .delete()
        .eq('id', id);

      if (error) throw error;
      showNotification('success', 'Candidat supprimé définitivement');
      loadCandidates();
      setCandidateToDelete(null);
    } catch (error) {
      console.error('Error deleting candidate:', error);
      showNotification('error', 'Erreur lors de la suppression');
    }
  };

  const groupedByTrainingDate = candidates.reduce((groups, candidate) => {
    const date = candidate.training_date || 'Sans date de formation';
    if (!groups[date]) {
      groups[date] = [];
    }
    groups[date].push(candidate);
    return groups;
  }, {} as Record<string, Candidate[]>);

  const allDatesWithCandidates: Record<string, Candidate[]> = {};
  allFormationDates.forEach((fd) => {
    allDatesWithCandidates[fd.date] = groupedByTrainingDate[fd.date] || [];
  });
  if (groupedByTrainingDate['Sans date de formation']) {
    allDatesWithCandidates['Sans date de formation'] = groupedByTrainingDate['Sans date de formation'];
  }

  const sortedDates = [
    ...allFormationDates.map(fd => fd.date),
    ...(groupedByTrainingDate['Sans date de formation'] ? ['Sans date de formation'] : [])
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold text-gray-900">Gestion des candidats</h1>
          <p className="text-gray-600 mt-1 text-sm md:text-base">
            Base de données complète des candidats et CV
          </p>
        </div>
        <button
          onClick={() => setShowAddModal(true)}
          className="flex items-center justify-center gap-2 px-4 py-3 bg-black text-white rounded-lg hover:bg-gray-800 transition-colors text-sm md:text-base whitespace-nowrap"
        >
          <Calendar className="w-5 h-5" />
          <span className="hidden sm:inline">Ajouter une date de formation</span>
          <span className="sm:hidden">Ajouter date</span>
        </button>
      </div>

      <div className="bg-white rounded-lg shadow">
        <div className="p-4 md:p-6">
          {loading ? (
            <div className="text-center py-12">
              <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-black mx-auto"></div>
            </div>
          ) : sortedDates.length === 0 ? (
            <div className="text-center py-12">
              <Calendar className="w-12 h-12 text-gray-400 mx-auto mb-4" />
              <h3 className="text-lg font-medium text-gray-900 mb-2">
                Aucune date de formation
              </h3>
              <p className="text-gray-600">
                Commencez par ajouter des dates de formation
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto -mx-4 md:-mx-6 px-4 md:px-6">
              <div className="flex gap-4 md:gap-6 min-w-max pb-4">
              {sortedDates.map((date) => {
                const candidatesForDate = allDatesWithCandidates[date] || [];
                return (
                  <div key={date} className="flex-shrink-0 w-80">
                    <div className="sticky top-0 bg-white z-10 pb-4 mb-4 border-b-2 border-black">
                      <div className="flex flex-col gap-2">
                        <div className="flex items-center gap-2">
                          <Calendar className="w-5 h-5 text-black" />
                          <h3 className="text-lg font-semibold text-gray-900">
                            {date === 'Sans date de formation'
                              ? date
                              : new Date(date).toLocaleDateString('fr-FR', {
                                  day: 'numeric',
                                  month: 'short',
                                  year: 'numeric'
                                })}
                          </h3>
                        </div>
                        <span className="px-3 py-1 bg-gray-100 text-black rounded-full text-sm font-medium w-fit">
                          {candidatesForDate.length} candidat{candidatesForDate.length > 1 ? 's' : ''}
                        </span>
                      </div>
                    </div>
                    <div className="space-y-4">
                      {candidatesForDate.length === 0 ? (
                        <div className="text-center py-8 text-gray-400">
                          <Users className="w-8 h-8 mx-auto mb-2" />
                          <p className="text-sm">Aucun candidat</p>
                        </div>
                      ) : (
                        candidatesForDate.map((candidate) => (
                          <CandidateCard
                            key={candidate.id}
                            candidate={candidate}
                            onClick={() => setSelectedCandidate(candidate)}
                            onDelete={() => setCandidateToDelete(candidate)}
                            trainingDate={candidate.user_id ? trainingDates[candidate.user_id] : undefined}
                          />
                        ))
                      )}
                    </div>
                  </div>
                );
              })}
              </div>
            </div>
          )}
        </div>
      </div>

      {showAddModal && (
        <AddFormationDateModal
          onClose={() => setShowAddModal(false)}
          onSuccess={() => {
            setShowAddModal(false);
            loadFormationDates();
          }}
        />
      )}

      {selectedCandidate && (
        <CandidateDetailModal
          candidate={selectedCandidate}
          onClose={() => setSelectedCandidate(null)}
          onUpdate={() => {
            loadCandidates();
            setSelectedCandidate(null);
          }}
        />
      )}

      {candidateToDelete && (
        <DeleteCVConfirmModal
          cvName={`${candidateToDelete.first_name} ${candidateToDelete.last_name}`}
          onClose={() => setCandidateToDelete(null)}
          onArchive={(reason) => handleArchiveCandidate(candidateToDelete.id, reason)}
          onBlacklist={(reason) => handleBlacklistCandidate(candidateToDelete.id, reason)}
          onPermanentDelete={() => handlePermanentDeleteCandidate(candidateToDelete.id)}
        />
      )}
    </div>
  );
}
