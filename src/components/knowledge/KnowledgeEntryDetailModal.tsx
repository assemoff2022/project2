import { useState, useEffect } from 'react';
import { X, ThumbsUp, ThumbsDown, Eye, Calendar, User, ExternalLink, FileText, Image as ImageIcon, Video, Download } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useNotification } from '../../contexts/NotificationContext';
import { useAuth } from '../../contexts/AuthContext';

interface EntryFile {
  id: string;
  file_url: string;
  file_name: string;
  file_type: string;
}

interface KnowledgeEntryDetailModalProps {
  entry: any;
  onClose: () => void;
  onUpdate: () => void;
}

export function KnowledgeEntryDetailModal({ entry, onClose, onUpdate }: KnowledgeEntryDetailModalProps) {
  const { user } = useAuth();
  const { showNotification } = useNotification();
  const [files, setFiles] = useState<EntryFile[]>([]);
  const [hasVotedHelpful, setHasVotedHelpful] = useState(false);
  const [hasVotedUnhelpful, setHasVotedUnhelpful] = useState(false);

  useEffect(() => {
    incrementViewCount();
    loadFiles();
    checkUserVotes();
  }, [entry.id]);

  const incrementViewCount = async () => {
    try {
      await supabase
        .from('knowledge_entries')
        .update({ view_count: entry.view_count + 1 })
        .eq('id', entry.id);
    } catch (error) {
      console.error('Error incrementing view count:', error);
    }
  };

  const loadFiles = async () => {
    try {
      const { data, error } = await supabase
        .from('knowledge_entry_files')
        .select('id, file_url, file_name, file_type')
        .eq('entry_id', entry.id)
        .order('created_at', { ascending: false });

      if (error) throw error;
      setFiles(data || []);
    } catch (error) {
      console.error('Error loading files:', error);
    }
  };

  const checkUserVotes = async () => {
    try {
      const [helpfulVote, unhelpfulVote] = await Promise.all([
        supabase
          .from('knowledge_helpful_votes')
          .select('entry_id')
          .eq('entry_id', entry.id)
          .eq('user_id', user?.id)
          .maybeSingle(),
        supabase
          .from('knowledge_unhelpful_votes')
          .select('entry_id')
          .eq('entry_id', entry.id)
          .eq('user_id', user?.id)
          .maybeSingle()
      ]);

      setHasVotedHelpful(!!helpfulVote.data);
      setHasVotedUnhelpful(!!unhelpfulVote.data);
    } catch (error) {
      console.error('Error checking votes:', error);
    }
  };

  const handleToggleHelpful = async () => {
    try {
      if (hasVotedHelpful) {
        const { error } = await supabase
          .from('knowledge_helpful_votes')
          .delete()
          .eq('entry_id', entry.id)
          .eq('user_id', user?.id);

        if (error) throw error;
        setHasVotedHelpful(false);
        showNotification('success', 'Vote retiré');
      } else {
        if (hasVotedUnhelpful) {
          await supabase
            .from('knowledge_unhelpful_votes')
            .delete()
            .eq('entry_id', entry.id)
            .eq('user_id', user?.id);
          setHasVotedUnhelpful(false);
        }

        const { error } = await supabase
          .from('knowledge_helpful_votes')
          .insert({
            entry_id: entry.id,
            user_id: user?.id,
          });

        if (error) throw error;
        setHasVotedHelpful(true);
        showNotification('success', 'Merci pour votre vote !');
      }
      onUpdate();
    } catch (error) {
      console.error('Error toggling helpful vote:', error);
      showNotification('error', 'Erreur lors du vote');
    }
  };

  const handleToggleUnhelpful = async () => {
    try {
      if (hasVotedUnhelpful) {
        const { error } = await supabase
          .from('knowledge_unhelpful_votes')
          .delete()
          .eq('entry_id', entry.id)
          .eq('user_id', user?.id);

        if (error) throw error;
        setHasVotedUnhelpful(false);
        showNotification('success', 'Vote retiré');
      } else {
        if (hasVotedHelpful) {
          await supabase
            .from('knowledge_helpful_votes')
            .delete()
            .eq('entry_id', entry.id)
            .eq('user_id', user?.id);
          setHasVotedHelpful(false);
        }

        const { error } = await supabase
          .from('knowledge_unhelpful_votes')
          .insert({
            entry_id: entry.id,
            user_id: user?.id,
          });

        if (error) throw error;
        setHasVotedUnhelpful(true);
        showNotification('success', 'Merci pour votre retour !');
      }
      onUpdate();
    } catch (error) {
      console.error('Error toggling unhelpful vote:', error);
      showNotification('error', 'Erreur lors du vote');
    }
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-lg shadow-xl max-w-4xl w-full max-h-[90vh] overflow-hidden flex flex-col">
        <div className="flex items-center justify-between p-6 border-b border-gray-200">
          <h2 className="text-2xl font-bold text-gray-900">{entry.title}</h2>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 transition-colors"
          >
            <X className="w-6 h-6" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          <div className="flex items-center flex-wrap gap-3 text-sm">
            <div
              className="px-3 py-1 rounded-full text-white font-medium"
              style={{ backgroundColor: entry.categories?.color || '#3B82F6' }}
            >
              {entry.categories?.name || 'Sans catégorie'}
            </div>
            <span className="flex items-center gap-1 text-gray-600">
              <Eye className="w-4 h-4" />
              {entry.view_count + 1} vues
            </span>
            <span className="flex items-center gap-1 text-gray-600">
              <ThumbsUp className="w-4 h-4" />
              {entry.helpful_count} utile{entry.helpful_count > 1 ? 's' : ''}
            </span>
            <span className="flex items-center gap-1 text-gray-600">
              <User className="w-4 h-4" />
              {entry.users.first_name} {entry.users.last_name}
            </span>
            <span className="flex items-center gap-1 text-gray-600">
              <Calendar className="w-4 h-4" />
              {new Date(entry.created_at).toLocaleDateString('fr-FR')}
            </span>
          </div>

          {entry.link_url && (
            <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
              <a
                href={entry.link_url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 text-blue-600 hover:text-blue-700 font-medium"
              >
                <ExternalLink className="w-5 h-5" />
                Ouvrir le lien
              </a>
            </div>
          )}

          <div>
            <h3 className="font-semibold text-gray-900 mb-3">Contenu</h3>
            <div className="prose max-w-none">
              <p className="text-gray-700 whitespace-pre-wrap">{entry.content}</p>
            </div>
          </div>

          <div className="border-t pt-6">
            <div className="flex gap-3">
              <button
                onClick={handleToggleHelpful}
                className={`flex-1 flex items-center justify-center gap-2 px-4 py-2 rounded-lg transition-colors ${
                  hasVotedHelpful
                    ? 'bg-green-600 text-white hover:bg-green-700'
                    : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                }`}
              >
                <ThumbsUp className="w-5 h-5" />
                {hasVotedHelpful ? 'Utile' : 'Marquer comme utile'}
              </button>
              <button
                onClick={handleToggleUnhelpful}
                className={`flex-1 flex items-center justify-center gap-2 px-4 py-2 rounded-lg transition-colors ${
                  hasVotedUnhelpful
                    ? 'bg-red-600 text-white hover:bg-red-700'
                    : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                }`}
              >
                <ThumbsDown className="w-5 h-5" />
                {hasVotedUnhelpful ? 'Inutile' : 'Marquer comme inutile'}
              </button>
            </div>
          </div>

          {files.length > 0 && (
            <div className="border-t pt-6">
              <h3 className="font-semibold text-gray-900 mb-4 flex items-center gap-2">
                <FileText className="w-5 h-5" />
                Fichiers joints ({files.length})
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {files.map((file) => (
                  <a
                    key={file.id}
                    href={file.file_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-3 p-3 border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors group"
                  >
                    <div className="flex-shrink-0">
                      {file.file_type === 'IMAGE' && <ImageIcon className="w-6 h-6 text-blue-600" />}
                      {file.file_type === 'VIDEO' && <Video className="w-6 h-6 text-purple-600" />}
                      {file.file_type === 'DOCUMENT' && <FileText className="w-6 h-6 text-gray-600" />}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-gray-900 truncate group-hover:text-blue-600">
                        {file.file_name}
                      </p>
                      <p className="text-xs text-gray-500">
                        {file.file_type}
                      </p>
                    </div>
                    <Download className="w-4 h-4 text-gray-400 group-hover:text-blue-600" />
                  </a>
                ))}
              </div>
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
