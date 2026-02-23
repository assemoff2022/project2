import { useState, useEffect } from 'react';
import { X, Plus, Loader, Upload, Link, FileText, Image, Video } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useNotification } from '../../contexts/NotificationContext';
import { useAuth } from '../../contexts/AuthContext';

interface AddKnowledgeEntryModalProps {
  categories: Array<{
    id: string;
    name: string;
    color: string;
  }>;
  onClose: () => void;
  onSuccess: () => void;
}

export function AddKnowledgeEntryModal({ categories, onClose, onSuccess }: AddKnowledgeEntryModalProps) {
  const { user } = useAuth();
  const { showNotification } = useNotification();
  const [loading, setLoading] = useState(false);
  const [uploadingFile, setUploadingFile] = useState(false);
  const [formData, setFormData] = useState({
    title: '',
    content: '',
    category_id: categories[0]?.id || '',
    link_url: '',
  });
  const [uploadedFiles, setUploadedFiles] = useState<Array<{ url: string; type: string; name: string }>>([]);

  useEffect(() => {
    const savedData = localStorage.getItem('addKnowledgeEntryForm');
    if (savedData) {
      try {
        const parsed = JSON.parse(savedData);
        setFormData(parsed.formData);
        setUploadedFiles(parsed.uploadedFiles || []);
      } catch (e) {
        console.error('Error parsing saved form data:', e);
      }
    }
  }, []);

  useEffect(() => {
    if (formData.title || formData.content || formData.link_url || uploadedFiles.length > 0) {
      localStorage.setItem('addKnowledgeEntryForm', JSON.stringify({
        formData,
        uploadedFiles
      }));
    }
  }, [formData, uploadedFiles]);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    setUploadingFile(true);
    try {
      const uploadedFilesList = [];

      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        const fileExt = file.name.split('.').pop();
        const fileName = `${Date.now()}-${Math.random().toString(36).substring(7)}.${fileExt}`;
        const filePath = `knowledge/${fileName}`;

        const { error: uploadError } = await supabase.storage
          .from('course_files')
          .upload(filePath, file);

        if (uploadError) throw uploadError;

        const { data } = supabase.storage
          .from('course_files')
          .getPublicUrl(filePath);

        const fileType = file.type.startsWith('image/') ? 'IMAGE' :
                        file.type.startsWith('video/') ? 'VIDEO' : 'DOCUMENT';

        uploadedFilesList.push({
          url: data.publicUrl,
          type: fileType,
          name: file.name
        });
      }

      setUploadedFiles([...uploadedFiles, ...uploadedFilesList]);
      showNotification('success', `${uploadedFilesList.length} fichier(s) téléchargé(s) avec succès`);
    } catch (error: any) {
      console.error('Error uploading file:', error);
      showNotification('error', 'Erreur lors du téléchargement');
    } finally {
      setUploadingFile(false);
      e.target.value = '';
    }
  };

  const detectContentType = () => {
    if (uploadedFiles.length > 0) return uploadedFiles[0].type;
    if (formData.link_url) {
      const url = formData.link_url.toLowerCase();
      if (url.includes('youtube.com') || url.includes('youtu.be')) return 'VIDEO';
      return 'LINK';
    }
    return 'TEXT';
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      const contentType = detectContentType();
      const linkUrl = uploadedFiles.length === 0 ? (formData.link_url || null) : null;

      const { data: entryData, error: entryError } = await supabase
        .from('knowledge_entries')
        .insert({
          title: formData.title,
          content: formData.content,
          content_type: contentType,
          category_id: formData.category_id || null,
          link_url: linkUrl,
          file_url: null,
          created_by: user?.id,
        })
        .select()
        .single();

      if (entryError) throw entryError;

      if (uploadedFiles.length > 0) {
        const filesToInsert = uploadedFiles.map(file => ({
          entry_id: entryData.id,
          file_url: file.url,
          file_name: file.name,
          file_type: file.type,
          uploaded_by: user?.id,
        }));

        const { error: filesError } = await supabase
          .from('knowledge_entry_files')
          .insert(filesToInsert);

        if (filesError) throw filesError;
      }

      showNotification('success', 'Post ajouté avec succès');
      localStorage.removeItem('addKnowledgeEntryForm');
      onSuccess();
    } catch (error: any) {
      console.error('Error adding knowledge entry:', error);
      showNotification('error', error.message || 'Erreur lors de l\'ajout');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-lg shadow-xl max-w-2xl w-full max-h-[90vh] overflow-hidden flex flex-col">
        <div className="flex items-center justify-between p-6 border-b border-gray-200">
          <h2 className="text-xl font-semibold text-gray-900">
            Ajouter un post
          </h2>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 transition-colors"
          >
            <X className="w-6 h-6" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Titre *
            </label>
            <input
              type="text"
              required
              value={formData.title}
              onChange={(e) => setFormData({ ...formData, title: e.target.value })}
              placeholder="Ex: Comment gérer un appel difficile"
              className="w-full border border-gray-300 rounded-lg px-4 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Catégorie *
            </label>
            <select
              required
              value={formData.category_id}
              onChange={(e) => setFormData({ ...formData, category_id: e.target.value })}
              className="w-full border border-gray-300 rounded-lg px-4 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              {categories.map(cat => (
                <option key={cat.id} value={cat.id}>{cat.name}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Contenu / Notes *
            </label>
            <textarea
              required
              value={formData.content}
              onChange={(e) => setFormData({ ...formData, content: e.target.value })}
              rows={6}
              placeholder="Décrivez la situation, la solution, ou ajoutez vos notes..."
              className="w-full border border-gray-300 rounded-lg px-4 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                URL (lien ou vidéo YouTube)
              </label>
              <div className="relative">
                <Link className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-5 h-5" />
                <input
                  type="url"
                  value={formData.link_url}
                  onChange={(e) => setFormData({ ...formData, link_url: e.target.value })}
                  placeholder="https://..."
                  disabled={uploadedFiles.length > 0}
                  className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:bg-gray-100"
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Fichiers (document, image, vidéo)
              </label>
              <div className="relative">
                <input
                  type="file"
                  onChange={handleFileUpload}
                  disabled={uploadingFile || !!formData.link_url}
                  accept="image/*,video/*,.pdf,.doc,.docx,.txt"
                  multiple
                  className="hidden"
                  id="file-upload"
                />
                <label
                  htmlFor="file-upload"
                  className={`flex items-center justify-center gap-2 w-full px-4 py-2 border border-gray-300 rounded-lg cursor-pointer transition-colors ${
                    uploadingFile || formData.link_url
                      ? 'bg-gray-100 cursor-not-allowed'
                      : 'hover:bg-gray-50'
                  }`}
                >
                  {uploadingFile ? (
                    <>
                      <Loader className="w-5 h-5 animate-spin text-gray-400" />
                      <span className="text-sm text-gray-600">Téléchargement...</span>
                    </>
                  ) : (
                    <>
                      <Upload className="w-5 h-5 text-gray-400" />
                      <span className="text-sm text-gray-600">Choisir des fichiers</span>
                    </>
                  )}
                </label>
              </div>
              {uploadedFiles.length > 0 && (
                <div className="mt-2 space-y-1">
                  {uploadedFiles.map((file, index) => (
                    <div key={index} className="flex items-center justify-between bg-green-50 px-3 py-2 rounded text-sm">
                      <div className="flex items-center gap-2">
                        {file.type === 'IMAGE' && <Image className="w-4 h-4 text-green-600" />}
                        {file.type === 'VIDEO' && <Video className="w-4 h-4 text-green-600" />}
                        {file.type === 'DOCUMENT' && <FileText className="w-4 h-4 text-green-600" />}
                        <span className="text-green-700">{file.name}</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => setUploadedFiles(uploadedFiles.filter((_, i) => i !== index))}
                        className="text-red-600 hover:text-red-700"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="flex gap-3 pt-4 border-t">
            <button
              type="submit"
              disabled={loading}
              className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
            >
              {loading ? (
                <>
                  <Loader className="w-4 h-4 animate-spin" />
                  Ajout en cours...
                </>
              ) : (
                <>
                  <Plus className="w-4 h-4" />
                  Ajouter
                </>
              )}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="flex-1 px-4 py-2 bg-gray-200 text-gray-700 rounded-lg hover:bg-gray-300 transition-colors"
            >
              Annuler
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
