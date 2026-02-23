import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { Upload, Filter, Phone, FileText, Image, Edit2, Trash2, Eye, Users } from 'lucide-react';
import { CVDetailModal } from '../components/cv/CVDetailModal';
import { DeleteCVConfirmModal } from '../components/cv/DeleteCVConfirmModal';
import { useNotification } from '../contexts/NotificationContext';

interface CVFile {
  id: string;
  first_name: string | null;
  last_name: string | null;
  phone_number: string | null;
  cv_status: 'A_CONTACTER' | 'CONTACTE' | 'SANS_REPONSE';
  file_type: 'PDF' | 'IMAGE';
  file_url: string | null;
  notes: string | null;
  created_at: string;
  candidate_id?: string | null;
  archive_status: 'ACTIVE' | 'ARCHIVED' | 'BLACKLISTED';
  archived_at: string | null;
  archived_reason: string | null;
}

const CV_STATUSES = [
  { value: 'ALL', label: 'Tous les statuts' },
  { value: 'A_CONTACTER', label: 'À contacter' },
  { value: 'CONTACTE', label: 'Contacté' },
  { value: 'SANS_REPONSE', label: 'Sans réponse' }
];

export function CVDatabasePage() {
  const { showNotification } = useNotification();
  const [cvFiles, setCvFiles] = useState<CVFile[]>([]);
  const [filteredCVs, setFilteredCVs] = useState<CVFile[]>([]);
  const [selectedStatus, setSelectedStatus] = useState('ALL');
  const [selectedCV, setSelectedCV] = useState<CVFile | null>(null);
  const [cvToDelete, setCvToDelete] = useState<CVFile | null>(null);
  const [isEditMode, setIsEditMode] = useState(false);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<string>('');
  const [showUsedCVs, setShowUsedCVs] = useState(false);

  useEffect(() => {
    loadCVFiles();
  }, []);

  useEffect(() => {
    filterCVs();
  }, [cvFiles, selectedStatus, showUsedCVs]);

  const loadCVFiles = async () => {
    try {
      const { data, error } = await supabase
        .from('cv_files')
        .select('*')
        .order('created_at', { ascending: false });

      if (error) throw error;
      setCvFiles(data || []);
    } catch (error) {
      console.error('Error loading CV files:', error);
    } finally {
      setLoading(false);
    }
  };

  const filterCVs = () => {
    let filtered = cvFiles.filter(cv => cv.archive_status === 'ACTIVE');

    if (!showUsedCVs) {
      filtered = filtered.filter(cv => !cv.candidate_id);
    } else {
      filtered = filtered.filter(cv => cv.candidate_id);
    }

    if (selectedStatus !== 'ALL') {
      filtered = filtered.filter(cv => cv.cv_status === selectedStatus);
    }

    setFilteredCVs(filtered);
  };

  const handleFileUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = event.target.files;
    if (!files || files.length === 0) return;

    setUploading(true);
    setUploadProgress('');
    let successCount = 0;
    let errorCount = 0;
    let lastErrorMessage = '';

    try {
      const fileArray = Array.from(files);

      for (let i = 0; i < fileArray.length; i++) {
        const file = fileArray[i];
        setUploadProgress(`Upload ${i + 1}/${fileArray.length}: ${file.name}`);

        try {
          if (file.size > 10 * 1024 * 1024) {
            lastErrorMessage = `${file.name} dépasse 10MB`;
            errorCount++;
            continue;
          }

          const fileExt = file.name.split('.').pop()?.toLowerCase();
          const fileType = fileExt === 'pdf' ? 'PDF' : 'IMAGE';

          const fileName = `${Date.now()}-${Math.random().toString(36).substring(7)}.${fileExt}`;

          console.log(`Starting upload for ${file.name} (${(file.size / 1024 / 1024).toFixed(2)}MB)`);

          const { data: uploadData, error: uploadError } = await supabase.storage
            .from('cv-files')
            .upload(fileName, file, {
              cacheControl: '3600',
              upsert: false
            });

          if (uploadError) {
            console.error('Upload error details:', {
              message: uploadError.message,
              error: uploadError,
              fileName: file.name,
              fileSize: file.size
            });
            lastErrorMessage = `${file.name}: ${uploadError.message}`;
            errorCount++;
            continue;
          }

          console.log(`Upload successful for ${file.name}`);

          const { data: { publicUrl } } = supabase.storage
            .from('cv-files')
            .getPublicUrl(fileName);

          const { error: insertError } = await supabase
            .from('cv_files')
            .insert({
              file_name: file.name,
              file_url: publicUrl,
              file_type: fileType,
              cv_status: 'A_CONTACTER'
            });

          if (insertError) {
            console.error('Insert error:', insertError);
            lastErrorMessage = insertError.message || 'Erreur base de données';
            errorCount++;
            await supabase.storage.from('cv-files').remove([fileName]);
          } else {
            successCount++;
          }
        } catch (fileError: any) {
          console.error('Error processing file:', file.name, fileError);
          lastErrorMessage = fileError?.message || 'Erreur inconnue';
          errorCount++;
        }
      }

      await loadCVFiles();

      if (successCount > 0 && errorCount === 0) {
        showNotification('success', `${successCount} CV(s) uploadé(s) avec succès`);
      } else if (successCount > 0 && errorCount > 0) {
        showNotification('warning', `${successCount} CV(s) uploadé(s), ${errorCount} erreur(s): ${lastErrorMessage}`);
      } else if (errorCount > 0) {
        showNotification('error', `Erreur lors de l'upload: ${lastErrorMessage}`);
      }
    } catch (error: any) {
      console.error('Error uploading files:', error);
      showNotification('error', `Erreur: ${error?.message || 'Erreur inconnue'}`);
    } finally {
      setUploading(false);
      setUploadProgress('');
      event.target.value = '';
    }
  };

  const handleUpdateStatus = async (cvId: string, newStatus: string) => {
    try {
      const { error } = await supabase
        .from('cv_files')
        .update({ cv_status: newStatus })
        .eq('id', cvId);

      if (error) throw error;
      await loadCVFiles();
    } catch (error) {
      console.error('Error updating status:', error);
    }
  };

  const handleArchiveCV = async (cvId: string, reason: string) => {
    try {
      const { error } = await supabase
        .from('cv_files')
        .update({
          archive_status: 'ARCHIVED',
          archived_at: new Date().toISOString(),
          archived_reason: reason || null
        })
        .eq('id', cvId);

      if (error) throw error;
      showNotification('success', 'CV archivé avec succès');
      await loadCVFiles();
      setCvToDelete(null);
    } catch (error) {
      console.error('Error archiving CV:', error);
      showNotification('error', 'Erreur lors de l\'archivage du CV');
    }
  };

  const handleBlacklistCV = async (cvId: string, reason: string) => {
    try {
      const { error } = await supabase
        .from('cv_files')
        .update({
          archive_status: 'BLACKLISTED',
          archived_at: new Date().toISOString(),
          archived_reason: reason || null
        })
        .eq('id', cvId);

      if (error) throw error;
      showNotification('success', 'CV ajouté à la liste noire');
      await loadCVFiles();
      setCvToDelete(null);
    } catch (error) {
      console.error('Error blacklisting CV:', error);
      showNotification('error', 'Erreur lors de l\'ajout à la liste noire');
    }
  };

  const handlePermanentDeleteCV = async (cvId: string, fileUrl: string | null) => {
    try {
      const { error: candidateUpdateError } = await supabase
        .from('candidates')
        .update({ cv_file_id: null })
        .eq('cv_file_id', cvId);

      if (candidateUpdateError) throw candidateUpdateError;

      if (fileUrl) {
        const fileName = fileUrl.split('/').pop();
        if (fileName) {
          await supabase.storage.from('cv-files').remove([fileName]);
        }
      }

      const { error } = await supabase
        .from('cv_files')
        .delete()
        .eq('id', cvId);

      if (error) throw error;
      showNotification('success', 'CV supprimé définitivement');
      await loadCVFiles();
      setCvToDelete(null);
    } catch (error) {
      console.error('Error deleting CV:', error);
      showNotification('error', 'Erreur lors de la suppression du CV');
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'A_CONTACTER':
        return 'bg-yellow-100 text-yellow-800';
      case 'CONTACTE':
        return 'bg-blue-100 text-blue-800';
      case 'SANS_REPONSE':
        return 'bg-gray-100 text-gray-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  const getStatusLabel = (status: string) => {
    return CV_STATUSES.find(s => s.value === status)?.label || status;
  };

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
          <h1 className="text-2xl md:text-3xl font-bold text-gray-900 mb-2">Base de Données des CV</h1>
          <p className="text-gray-600 text-sm md:text-base">
            {showUsedCVs
              ? `${filteredCVs.length} CV utilisé${filteredCVs.length > 1 ? 's' : ''} comme candidat${filteredCVs.length > 1 ? 's' : ''}`
              : `${filteredCVs.length} CV disponible${filteredCVs.length > 1 ? 's' : ''}`
            }
          </p>
        </div>

        <div className="flex flex-col sm:flex-row gap-3 w-full md:w-auto">
          <button
            onClick={() => setShowUsedCVs(!showUsedCVs)}
            className="flex items-center justify-center gap-2 px-4 py-3 bg-gray-200 text-gray-700 rounded-lg hover:bg-gray-300 transition-colors text-sm md:text-base"
          >
            <Users className="w-5 h-5" />
            {showUsedCVs ? 'CVs disponibles' : 'CVs candidats'}
          </button>
          <div className="flex flex-col gap-2">
            <label className="flex items-center justify-center gap-2 px-4 py-3 bg-black text-white rounded-lg hover:bg-gray-800 cursor-pointer transition-colors text-sm md:text-base">
              <Upload className="w-5 h-5" />
              {uploading ? 'Upload en cours...' : 'Upload CV'}
              <input
                type="file"
                multiple
                accept=".pdf,.jpg,.jpeg,.png"
                onChange={handleFileUpload}
                className="hidden"
                disabled={uploading}
              />
            </label>
            {uploadProgress && (
              <p className="text-xs text-gray-600 text-center">{uploadProgress}</p>
            )}
          </div>
        </div>
      </div>

      <div className="bg-white rounded-lg shadow mb-6 p-4">
        <div className="flex items-center gap-4">
          <Filter className="w-5 h-5 text-gray-500" />
          <select
            value={selectedStatus}
            onChange={(e) => setSelectedStatus(e.target.value)}
            className="flex-1 border border-gray-300 rounded-lg px-4 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            {CV_STATUSES.map((status) => (
              <option key={status.value} value={status.value}>
                {status.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {filteredCVs.length === 0 ? (
        <div className="bg-white rounded-lg shadow p-12 text-center">
          <FileText className="w-16 h-16 text-gray-300 mx-auto mb-4" />
          <h3 className="text-xl font-semibold text-gray-900 mb-2">Aucun CV trouvé</h3>
          <p className="text-gray-600 mb-4">
            Commencez par uploader des CV pour construire votre base de données
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredCVs.map((cv) => (
            <div
              key={cv.id}
              className="bg-white rounded-lg shadow hover:shadow-lg transition-shadow"
            >
              <div className="p-6">
                <div className="flex items-start mb-4">
                  <div className="flex items-center gap-2">
                    {cv.file_type === 'PDF' ? (
                      <FileText className="w-8 h-8 text-red-600" />
                    ) : (
                      <Image className="w-8 h-8 text-black" />
                    )}
                    <div>
                      <h3 className="font-semibold text-gray-900">
                        {cv.first_name && cv.last_name
                          ? `${cv.first_name} ${cv.last_name}`
                          : 'Sans nom'}
                      </h3>
                      <p className="text-sm text-gray-500">
                        {new Date(cv.created_at).toLocaleDateString('fr-FR')}
                      </p>
                    </div>
                  </div>
                </div>

                {cv.phone_number && (
                  <div className="flex items-center gap-2 mb-3 text-sm text-gray-600">
                    <Phone className="w-4 h-4" />
                    {cv.phone_number}
                  </div>
                )}

                <div className="mb-4">
                  <select
                    value={cv.cv_status}
                    onChange={(e) => {
                      e.stopPropagation();
                      handleUpdateStatus(cv.id, e.target.value);
                    }}
                    className={`w-full px-3 py-1 rounded-full text-sm font-medium ${getStatusColor(cv.cv_status)}`}
                    onClick={(e) => e.stopPropagation()}
                  >
                    <option value="A_CONTACTER">À contacter</option>
                    <option value="CONTACTE">Contacté</option>
                    <option value="SANS_REPONSE">Sans réponse</option>
                  </select>
                </div>

                {cv.notes && (
                  <p className="text-sm text-gray-600 line-clamp-2 mb-4">{cv.notes}</p>
                )}

                <div className="flex items-center justify-between gap-2 mt-4 pt-4 border-t border-gray-200">
                  <button
                    onClick={() => {
                      setSelectedCV(cv);
                      setIsEditMode(false);
                    }}
                    className="flex-1 flex items-center justify-center gap-2 px-4 py-2 bg-black text-white rounded-lg hover:bg-gray-800 transition-colors"
                  >
                    <Eye className="w-4 h-4" />
                    Détails
                  </button>
                  <div className="flex gap-1">
                    <button
                      onClick={() => {
                        setSelectedCV(cv);
                        setIsEditMode(true);
                      }}
                      className="p-2 text-gray-600 hover:text-black hover:bg-gray-100 rounded-lg transition-colors"
                      title="Modifier"
                    >
                      <Edit2 className="w-5 h-5" />
                    </button>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        setCvToDelete(cv);
                      }}
                      className="p-2 text-gray-600 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                      title="Supprimer"
                    >
                      <Trash2 className="w-5 h-5" />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {selectedCV && (
        <CVDetailModal
          cv={selectedCV}
          onClose={() => {
            setSelectedCV(null);
            setIsEditMode(false);
          }}
          onUpdate={loadCVFiles}
          startInEditMode={isEditMode}
        />
      )}

      {cvToDelete && (
        <DeleteCVConfirmModal
          cvName={
            cvToDelete.first_name && cvToDelete.last_name
              ? `${cvToDelete.first_name} ${cvToDelete.last_name}`
              : 'CV sans nom'
          }
          onClose={() => setCvToDelete(null)}
          onArchive={(reason) => handleArchiveCV(cvToDelete.id, reason)}
          onBlacklist={(reason) => handleBlacklistCV(cvToDelete.id, reason)}
          onPermanentDelete={() => handlePermanentDeleteCV(cvToDelete.id, cvToDelete.file_url)}
        />
      )}
    </div>
  );
}
