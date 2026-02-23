import { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import { useNotification } from '../contexts/NotificationContext';
import {
  Search,
  Plus,
  Filter,
  BookOpen,
  MessageCircle,
  MessagesSquare,
  Video,
  Link as LinkIcon,
  FileText,
  Image as ImageIcon,
  ThumbsUp,
  Eye,
  Calendar,
  User,
  ExternalLink,
  MessageSquare,
  Pin,
  PinOff,
  Edit2,
  Trash2,
  Trophy
} from 'lucide-react';
import { AddKnowledgeEntryModal } from '../components/knowledge/AddKnowledgeEntryModal';
import { EditKnowledgeEntryModal } from '../components/knowledge/EditKnowledgeEntryModal';
import { KnowledgeEntryDetailModal } from '../components/knowledge/KnowledgeEntryDetailModal';
import { LeaderboardModal } from '../components/knowledge/LeaderboardModal';

interface KnowledgeCategory {
  id: string;
  name: string;
  description: string;
  color: string;
  icon: string;
}

interface KnowledgeEntry {
  id: string;
  title: string;
  content: string;
  content_type: string;
  category_id: string;
  link_url: string | null;
  file_url: string | null;
  is_pinned: boolean;
  view_count: number;
  helpful_count: number;
  created_at: string;
  created_by: string;
  categories: KnowledgeCategory;
  users: {
    first_name: string;
    last_name: string;
  };
}

const CONTENT_TYPE_ICONS: Record<string, any> = {
  TEXT: FileText,
  CONVERSATION: MessagesSquare,
  QA: MessageCircle,
  LINK: LinkIcon,
  VIDEO: Video,
  IMAGE: ImageIcon,
  DOCUMENT: FileText
};

const CONTENT_TYPE_LABELS: Record<string, string> = {
  TEXT: 'Texte',
  CONVERSATION: 'Conversation',
  QA: 'Q&R',
  LINK: 'Lien',
  VIDEO: 'Vidéo',
  IMAGE: 'Image',
  DOCUMENT: 'Document'
};

export function WikiPage() {
  const { user, hasCreatePermission, hasEditPermission, hasDeletePermission } = useAuth();
  const { showNotification } = useNotification();
  const [loading, setLoading] = useState(true);
  const [entries, setEntries] = useState<KnowledgeEntry[]>([]);
  const [categories, setCategories] = useState<KnowledgeCategory[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');
  const [sortBy, setSortBy] = useState<'recent' | 'popular' | 'helpful'>('recent');
  const [showAddModal, setShowAddModal] = useState(false);
  const [showLeaderboard, setShowLeaderboard] = useState(false);
  const [selectedEntry, setSelectedEntry] = useState<KnowledgeEntry | null>(null);
  const [editingEntry, setEditingEntry] = useState<KnowledgeEntry | null>(null);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    setLoading(true);
    try {
      const [entriesResult, categoriesResult] = await Promise.all([
        supabase
          .from('knowledge_entries')
          .select(`
            *,
            categories:knowledge_categories(*),
            users:created_by(first_name, last_name)
          `)
          .order('created_at', { ascending: false }),
        supabase
          .from('knowledge_categories')
          .select('*')
          .order('name')
      ]);

      if (entriesResult.error) throw entriesResult.error;
      if (categoriesResult.error) throw categoriesResult.error;

      setEntries(entriesResult.data || []);
      setCategories(categoriesResult.data || []);
    } catch (error) {
      console.error('Error loading knowledge base:', error);
      showNotification('error', 'Erreur lors du chargement');
    } finally {
      setLoading(false);
    }
  };

  const handleTogglePin = async (entryId: string, currentPinned: boolean) => {
    try {
      const { error } = await supabase
        .from('knowledge_entries')
        .update({ is_pinned: !currentPinned })
        .eq('id', entryId);

      if (error) throw error;

      showNotification('success', currentPinned ? 'Post désépinglé' : 'Post épinglé');
      loadData();
    } catch (error) {
      console.error('Error toggling pin:', error);
      showNotification('error', 'Erreur lors de la modification');
    }
  };

  const handleDelete = async (entryId: string) => {
    if (!confirm('Êtes-vous sûr de vouloir supprimer ce post ?')) return;

    try {
      const { error } = await supabase
        .from('knowledge_entries')
        .delete()
        .eq('id', entryId);

      if (error) throw error;

      showNotification('success', 'Post supprimé');
      loadData();
    } catch (error) {
      console.error('Error deleting entry:', error);
      showNotification('error', 'Erreur lors de la suppression');
    }
  };

  const getFilteredEntries = () => {
    let filtered = [...entries];

    if (selectedCategory !== 'ALL') {
      filtered = filtered.filter(e => e.category_id === selectedCategory);
    }

    if (searchQuery) {
      const query = searchQuery.toLowerCase();
      const searchTerms = query.split(' ').filter(term => term.length > 0);

      filtered = filtered.filter(e => {
        const titleLower = e.title.toLowerCase();
        const contentLower = e.content.toLowerCase();

        return searchTerms.some(term =>
          titleLower.includes(term) ||
          contentLower.includes(term)
        );
      });
    }

    switch (sortBy) {
      case 'popular':
        filtered.sort((a, b) => b.view_count - a.view_count);
        break;
      case 'helpful':
        filtered.sort((a, b) => b.helpful_count - a.helpful_count);
        break;
      default:
        filtered.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
    }

    const pinned = filtered.filter(e => e.is_pinned);
    const unpinned = filtered.filter(e => !e.is_pinned);

    return [...pinned, ...unpinned];
  };

  const filteredEntries = getFilteredEntries();

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-gray-500">Chargement...</div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold text-gray-900 mb-2">Base de Connaissances</h1>
          <p className="text-gray-600 text-sm md:text-base">
            Partagez et recherchez des informations utiles
          </p>
        </div>
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 w-full md:w-auto">
          {hasCreatePermission('/wiki') && (
            <>
              <button
                onClick={() => setShowLeaderboard(true)}
                className="flex items-center justify-center gap-2 px-4 py-3 bg-yellow-500 text-white rounded-lg hover:bg-yellow-600 transition-colors text-sm md:text-base"
              >
                <Trophy className="w-5 h-5" />
                Classement
              </button>
              <button
                onClick={() => setShowAddModal(true)}
                className="flex items-center justify-center gap-2 px-4 py-3 bg-black text-white rounded-lg hover:bg-gray-800 transition-colors text-sm md:text-base"
              >
                <Plus className="w-5 h-5" />
                Ajouter un post
              </button>
            </>
          )}
        </div>
      </div>

      <div className="space-y-4">
        <div className="bg-white rounded-lg shadow p-4">
          <div className="flex flex-col gap-4">
            <div className="flex-1 relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-5 h-5" />
              <input
                type="text"
                placeholder="Rechercher par titre ou contenu..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
              <div className="flex items-center gap-2 flex-1">
                <Filter className="w-5 h-5 text-gray-400 flex-shrink-0" />
                <select
                  value={selectedCategory}
                  onChange={(e) => setSelectedCategory(e.target.value)}
                  className="flex-1 border border-gray-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-black text-sm"
                >
                  <option value="ALL">Toutes les catégories</option>
                  {categories.map(cat => (
                    <option key={cat.id} value={cat.id}>{cat.name}</option>
                  ))}
                </select>
              </div>
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as any)}
                className="flex-1 sm:flex-none border border-gray-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-black text-sm"
              >
                <option value="recent">Plus récent</option>
                <option value="popular">Plus consulté</option>
                <option value="helpful">Plus utile</option>
              </select>
            </div>
          </div>
        </div>

        {filteredEntries.length === 0 ? (
          <div className="bg-white rounded-lg shadow p-12 text-center">
            <BookOpen className="w-16 h-16 text-gray-300 mx-auto mb-4" />
            <h3 className="text-xl font-semibold text-gray-900 mb-2">
              Aucun post trouvé
            </h3>
            <p className="text-gray-600 mb-4">
              Ajustez vos filtres ou créez un nouveau post
            </p>
            <button
              onClick={() => setShowAddModal(true)}
              className="px-4 py-2 bg-black text-white rounded-lg hover:bg-gray-800 transition-colors"
            >
              Ajouter un post
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            {filteredEntries.map((entry) => {
                const ContentIcon = CONTENT_TYPE_ICONS[entry.content_type] || FileText;
                const isOwner = user?.id === entry.created_by;

                return (
                  <div
                    key={entry.id}
                    className="bg-white rounded-lg shadow hover:shadow-md transition-shadow cursor-pointer"
                    onClick={() => setSelectedEntry(entry)}
                  >
                    <div className="p-6">
                      <div className="flex items-start justify-between mb-3">
                        <div className="flex items-start gap-3 flex-1">
                          {entry.is_pinned && (
                            <Pin className="w-5 h-5 text-black flex-shrink-0 mt-1" />
                          )}
                          <div className="flex-1">
                            <div className="flex items-center gap-2 mb-2">
                              <ContentIcon className="w-5 h-5 text-gray-400" />
                              <h3 className="text-lg font-semibold text-gray-900">
                                {entry.title}
                              </h3>
                            </div>
                            <p className="text-gray-600 line-clamp-2 mb-3">
                              {entry.content}
                            </p>
                          </div>
                        </div>
                        {(isOwner || hasEditPermission('/wiki') || hasDeletePermission('/wiki')) && (
                          <div className="flex items-center gap-1 ml-2">
                            {hasEditPermission('/wiki') && (
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleTogglePin(entry.id, entry.is_pinned);
                                }}
                                className="p-2 text-gray-400 hover:text-black hover:bg-gray-100 rounded transition-colors"
                                title={entry.is_pinned ? 'Désépingler' : 'Épingler'}
                              >
                                {entry.is_pinned ? <PinOff className="w-4 h-4" /> : <Pin className="w-4 h-4" />}
                              </button>
                            )}
                            {(isOwner || hasEditPermission('/wiki')) && (
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setEditingEntry(entry);
                                }}
                                className="p-2 text-gray-400 hover:text-black hover:bg-gray-100 rounded transition-colors"
                                title="Modifier"
                              >
                                <Edit2 className="w-4 h-4" />
                              </button>
                            )}
                            {(isOwner || hasDeletePermission('/wiki')) && (
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleDelete(entry.id);
                                }}
                                className="p-2 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded transition-colors"
                                title="Supprimer"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            )}
                          </div>
                        )}
                      </div>

                      {entry.link_url && (
                        <div className="mb-3">
                          <a
                            href={entry.link_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={(e) => e.stopPropagation()}
                            className="inline-flex items-center gap-1 text-sm text-black hover:text-gray-700"
                          >
                            <ExternalLink className="w-4 h-4" />
                            {entry.link_url}
                          </a>
                        </div>
                      )}

                      <div className="flex items-center flex-wrap gap-3 text-sm text-gray-500">
                        <div
                          className="px-3 py-1 rounded-full text-white text-xs font-medium"
                          style={{ backgroundColor: entry.categories?.color || '#3B82F6' }}
                        >
                          {entry.categories?.name || 'Sans catégorie'}
                        </div>
                        <span className="flex items-center gap-1">
                          <Eye className="w-4 h-4" />
                          {entry.view_count}
                        </span>
                        <span className="flex items-center gap-1">
                          <ThumbsUp className="w-4 h-4" />
                          {entry.helpful_count}
                        </span>
                        <span className="flex items-center gap-1">
                          <User className="w-4 h-4" />
                          {entry.users.first_name} {entry.users.last_name}
                        </span>
                        <span className="flex items-center gap-1">
                          <Calendar className="w-4 h-4" />
                          {new Date(entry.created_at).toLocaleDateString('fr-FR')}
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
      </div>

      {showLeaderboard && (
        <LeaderboardModal onClose={() => setShowLeaderboard(false)} />
      )}

      {showAddModal && (
        <AddKnowledgeEntryModal
          categories={categories}
          onClose={() => setShowAddModal(false)}
          onSuccess={() => {
            setShowAddModal(false);
            loadData();
          }}
        />
      )}

      {editingEntry && (
        <EditKnowledgeEntryModal
          entry={editingEntry}
          categories={categories}
          onClose={() => setEditingEntry(null)}
          onSuccess={() => {
            setEditingEntry(null);
            loadData();
          }}
        />
      )}

      {selectedEntry && (
        <KnowledgeEntryDetailModal
          entry={selectedEntry}
          onClose={() => setSelectedEntry(null)}
          onUpdate={loadData}
        />
      )}
    </div>
  );
}
