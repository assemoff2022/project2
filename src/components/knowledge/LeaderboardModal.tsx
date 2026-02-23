import { useState, useEffect } from 'react';
import { X, Trophy, TrendingUp, Award, User, FileText, ThumbsUp } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useNotification } from '../../contexts/NotificationContext';

interface LeaderboardModalProps {
  onClose: () => void;
}

interface LeaderboardEntry {
  user_id: string;
  first_name: string;
  last_name: string;
  count: number;
}

export function LeaderboardModal({ onClose }: LeaderboardModalProps) {
  const { showNotification } = useNotification();
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'publications' | 'likes'>('publications');
  const [publicationsLeaderboard, setPublicationsLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [likesLeaderboard, setLikesLeaderboard] = useState<LeaderboardEntry[]>([]);

  useEffect(() => {
    loadLeaderboards();
  }, []);

  const loadLeaderboards = async () => {
    setLoading(true);
    try {
      // Get current month's start and end dates
      const now = new Date();
      const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
      const endOfMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59, 999);

      const { data: entries, error: entriesError } = await supabase
        .from('knowledge_entries')
        .select(`
          created_by,
          helpful_count,
          created_at,
          users:created_by(first_name, last_name)
        `)
        .gte('created_at', startOfMonth.toISOString())
        .lte('created_at', endOfMonth.toISOString());

      if (entriesError) throw entriesError;

      const publicationsMap = new Map<string, { first_name: string; last_name: string; count: number }>();
      const likesMap = new Map<string, { first_name: string; last_name: string; count: number }>();

      entries?.forEach(entry => {
        const userId = entry.created_by;
        const user = entry.users as any;

        if (userId && user) {
          if (!publicationsMap.has(userId)) {
            publicationsMap.set(userId, {
              first_name: user.first_name,
              last_name: user.last_name,
              count: 0
            });
          }
          publicationsMap.get(userId)!.count++;

          if (!likesMap.has(userId)) {
            likesMap.set(userId, {
              first_name: user.first_name,
              last_name: user.last_name,
              count: 0
            });
          }
          likesMap.get(userId)!.count += entry.helpful_count || 0;
        }
      });

      const publicationsArray = Array.from(publicationsMap.entries()).map(([user_id, data]) => ({
        user_id,
        ...data
      })).sort((a, b) => b.count - a.count);

      const likesArray = Array.from(likesMap.entries()).map(([user_id, data]) => ({
        user_id,
        ...data
      })).sort((a, b) => b.count - a.count);

      setPublicationsLeaderboard(publicationsArray);
      setLikesLeaderboard(likesArray);
    } catch (error) {
      console.error('Error loading leaderboards:', error);
      showNotification('error', 'Erreur lors du chargement du classement');
    } finally {
      setLoading(false);
    }
  };

  const getRankColor = (index: number) => {
    if (index === 0) return 'bg-yellow-100 border-yellow-400 text-yellow-800';
    if (index === 1) return 'bg-gray-100 border-gray-400 text-gray-800';
    if (index === 2) return 'bg-orange-100 border-orange-400 text-orange-800';
    return 'bg-white border-gray-200 text-gray-900';
  };

  const getRankIcon = (index: number) => {
    if (index === 0) return <Trophy className="w-6 h-6 text-yellow-600" />;
    if (index === 1) return <Award className="w-6 h-6 text-gray-600" />;
    if (index === 2) return <Award className="w-6 h-6 text-orange-600" />;
    return <User className="w-5 h-5 text-gray-400" />;
  };

  const currentLeaderboard = activeTab === 'publications' ? publicationsLeaderboard : likesLeaderboard;

  const getCurrentMonthName = () => {
    const months = [
      'Janvier', 'Février', 'Mars', 'Avril', 'Mai', 'Juin',
      'Juillet', 'Août', 'Septembre', 'Octobre', 'Novembre', 'Décembre'
    ];
    return months[new Date().getMonth()];
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-lg shadow-xl max-w-3xl w-full max-h-[90vh] overflow-hidden flex flex-col">
        <div className="flex items-center justify-between p-6 border-b border-gray-200">
          <div>
            <h2 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
              <Trophy className="w-7 h-7 text-yellow-600" />
              Classement
            </h2>
            <p className="text-sm text-gray-600 mt-1">
              Les meilleurs contributeurs du mois de {getCurrentMonthName()}
            </p>
          </div>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 transition-colors"
          >
            <X className="w-6 h-6" />
          </button>
        </div>

        <div className="p-6 flex-1 overflow-y-auto">
          <div className="flex gap-2 mb-6">
            <button
              onClick={() => setActiveTab('publications')}
              className={`flex-1 flex items-center justify-center gap-2 px-4 py-3 rounded-lg font-medium transition-all ${
                activeTab === 'publications'
                  ? 'bg-blue-600 text-white shadow-lg'
                  : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
              }`}
            >
              <FileText className="w-5 h-5" />
              Plus de publications
            </button>
            <button
              onClick={() => setActiveTab('likes')}
              className={`flex-1 flex items-center justify-center gap-2 px-4 py-3 rounded-lg font-medium transition-all ${
                activeTab === 'likes'
                  ? 'bg-blue-600 text-white shadow-lg'
                  : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
              }`}
            >
              <ThumbsUp className="w-5 h-5" />
              Plus de votes utiles
            </button>
          </div>

          {loading ? (
            <div className="flex items-center justify-center py-12">
              <div className="text-gray-500">Chargement du classement...</div>
            </div>
          ) : currentLeaderboard.length === 0 ? (
            <div className="text-center py-12">
              <TrendingUp className="w-16 h-16 text-gray-300 mx-auto mb-4" />
              <p className="text-gray-500">Aucune contribution ce mois-ci</p>
              <p className="text-sm text-gray-400 mt-2">Soyez le premier à contribuer!</p>
            </div>
          ) : (
            <div className="space-y-3">
              {currentLeaderboard.map((entry, index) => (
                <div
                  key={entry.user_id}
                  className={`flex items-center gap-4 p-4 border-2 rounded-lg transition-all ${getRankColor(
                    index
                  )}`}
                >
                  <div className="flex items-center justify-center w-12 h-12 flex-shrink-0">
                    {getRankIcon(index)}
                  </div>

                  <div className="flex-1">
                    <div className="font-semibold text-lg">
                      {entry.first_name} {entry.last_name}
                    </div>
                    <div className="text-sm opacity-75">
                      {activeTab === 'publications'
                        ? `${entry.count} publication${entry.count > 1 ? 's' : ''}`
                        : `${entry.count} vote${entry.count > 1 ? 's' : ''} utile${entry.count > 1 ? 's' : ''}`}
                    </div>
                  </div>

                  <div className="text-right">
                    <div className="text-3xl font-bold">{index + 1}</div>
                    <div className="text-xs opacity-75">
                      {index === 0 ? 'Or' : index === 1 ? 'Argent' : index === 2 ? 'Bronze' : 'Place'}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}

          {!loading && currentLeaderboard.length > 0 && (
            <div className="mt-6 p-4 bg-blue-50 rounded-lg border border-blue-200">
              <p className="text-sm text-blue-800 text-center">
                <strong>Continuez vos contributions!</strong> Plus vous partagez de connaissances et recevez de votes
                utiles, plus vous montez dans le classement. Le classement est réinitialisé chaque mois.
              </p>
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
