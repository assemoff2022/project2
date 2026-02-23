import { useState, useEffect } from 'react';
import { X, Plus, Trash2, Upload, Youtube, FileText, File, AlertCircle, ChevronDown, ChevronUp } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../contexts/AuthContext';
import { useNotification } from '../../contexts/NotificationContext';

interface CourseData {
  id?: string;
  title: string;
  description: string;
  thumbnail_url: string;
  duration_minutes: number;
  niveau: number;
  is_published: boolean;
  category: string;
  tags: string[];
}

interface ContentItem {
  id?: string;
  title: string;
  description: string;
  content_type: 'youtube' | 'video' | 'pdf' | 'text' | 'file';
  content_url: string;
  text_content: string;
  duration_minutes: number;
  order_index: number;
  is_required: boolean;
}

interface Role {
  id: string;
  name: string;
  display_name: string;
}

interface CourseCreationModalProps {
  course?: any;
  onClose: () => void;
  onSuccess: () => void;
}

export function CourseCreationModal({ course, onClose, onSuccess }: CourseCreationModalProps) {
  const { user } = useAuth();
  const { showNotification } = useNotification();
  const [step, setStep] = useState(1);
  const [saving, setSaving] = useState(false);
  const [roles, setRoles] = useState<Role[]>([]);
  const [selectedRoles, setSelectedRoles] = useState<string[]>([]);

  const [formData, setFormData] = useState<CourseData>({
    title: '',
    description: '',
    thumbnail_url: '',
    duration_minutes: 0,
    niveau: 1,
    is_published: true,
    category: '',
    tags: [],
  });

  const [contentItems, setContentItems] = useState<ContentItem[]>([]);
  const [uploadingFile, setUploadingFile] = useState(false);
  const [uploadingIndex, setUploadingIndex] = useState<number | null>(null);
  const [expandedModules, setExpandedModules] = useState<number[]>([]);

  useEffect(() => {
    loadRoles();
    if (course) {
      loadCourseData();
    } else {
      const savedData = localStorage.getItem('courseCreationForm');
      if (savedData) {
        try {
          const parsed = JSON.parse(savedData);
          setFormData(parsed.formData);
          setContentItems(parsed.contentItems);
          setSelectedRoles(parsed.selectedRoles);
          setStep(parsed.step || 1);
        } catch (e) {
          console.error('Error parsing saved form data:', e);
        }
      }
    }
  }, [course]);

  useEffect(() => {
    if (!course && (formData.title || formData.description || contentItems.length > 0)) {
      localStorage.setItem('courseCreationForm', JSON.stringify({
        formData,
        contentItems,
        selectedRoles,
        step
      }));
    }
  }, [formData, contentItems, selectedRoles, step, course]);

  const loadRoles = async () => {
    try {
      const { data, error } = await supabase
        .from('sub_roles')
        .select('*')
        .order('display_order');

      if (error) throw error;
      setRoles(data || []);
    } catch (error) {
      console.error('Error loading roles:', error);
    }
  };

  const loadCourseData = async () => {
    if (!course?.id) return;

    try {
      setFormData({
        id: course.id,
        title: course.title,
        description: course.description,
        thumbnail_url: course.thumbnail_url || '',
        duration_minutes: course.duration_minutes,
        niveau: course.niveau || 1,
        is_published: course.is_published,
        category: course.category || '',
        tags: course.tags || [],
      });

      const [targetRoles, content] = await Promise.all([
        supabase
          .from('course_target_roles')
          .select('role_id')
          .eq('course_id', course.id),
        supabase
          .from('course_content')
          .select('*')
          .eq('course_id', course.id)
          .order('order_index'),
      ]);

      if (targetRoles.data) {
        setSelectedRoles(targetRoles.data.map((tr) => tr.role_id));
      }

      if (content.data) {
        setContentItems(content.data);
      }
    } catch (error) {
      console.error('Error loading course data:', error);
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>, type: 'video' | 'pdf' | 'file', index: number) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      setUploadingFile(true);
      setUploadingIndex(index);

      const formData = new FormData();
      formData.append('file', file);

      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.access_token) {
        throw new Error('No authentication token');
      }

      const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;

      let response;
      if (type === 'video') {
        response = await fetch(`${supabaseUrl}/functions/v1/upload-course-video`, {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${session.access_token}`,
          },
          body: formData,
        });
      } else {
        const fileExt = file.name.split('.').pop();
        const fileName = `${Date.now()}-${Math.random().toString(36).substring(7)}.${fileExt}`;
        const filePath = `${user?.id}/${fileName}`;

        const { error: uploadError } = await supabase.storage
          .from('course-files')
          .upload(filePath, file, { upsert: false });

        if (uploadError) {
          throw uploadError;
        }

        const { data } = supabase.storage.from('course-files').getPublicUrl(filePath);
        showNotification('success', 'Fichier uploadé avec succès');
        return data.publicUrl;
      }

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || 'Upload failed');
      }

      const result = await response.json();

      if (!result.success || !result.url) {
        throw new Error('No URL returned from upload');
      }

      showNotification('success', 'Vidéo uploadée avec succès');
      return result.url;
    } catch (error: any) {
      const errorMsg = error?.message || 'Erreur lors du téléchargement du fichier';
      showNotification('error', errorMsg);
      console.error('Error uploading file:', error);
      return null;
    } finally {
      setUploadingFile(false);
      setUploadingIndex(null);
      if (e.target) e.target.value = '';
    }
  };

  const addContentItem = () => {
    setContentItems([
      ...contentItems,
      {
        title: '',
        description: '',
        content_type: 'text',
        content_url: '',
        text_content: '',
        duration_minutes: 5,
        order_index: contentItems.length,
        is_required: true,
      },
    ]);
  };

  const updateContentItem = (index: number, field: keyof ContentItem, value: any) => {
    const updated = [...contentItems];
    updated[index] = { ...updated[index], [field]: value };
    setContentItems(updated);
  };

  const removeContentItem = (index: number) => {
    setContentItems(contentItems.filter((_, i) => i !== index));
  };

  const toggleModule = (index: number) => {
    setExpandedModules(prev =>
      prev.includes(index) ? prev.filter(i => i !== index) : [...prev, index]
    );
  };

  const handleSave = async () => {
    if (!formData.title || !formData.description) {
      showNotification('error', 'Veuillez remplir tous les champs obligatoires');
      return;
    }

    if (selectedRoles.length === 0) {
      showNotification('error', 'Veuillez sélectionner au moins un rôle cible');
      return;
    }

    try {
      setSaving(true);

      const totalDuration = contentItems.reduce((sum, item) => sum + item.duration_minutes, 0);

      const courseData = {
        ...formData,
        duration_minutes: totalDuration,
        created_by: user?.id,
        updated_at: new Date().toISOString(),
      };

      let courseId = formData.id;

      if (courseId) {
        const { error } = await supabase
          .from('courses')
          .update(courseData)
          .eq('id', courseId);

        if (error) throw error;

        await supabase.from('course_target_roles').delete().eq('course_id', courseId);
        await supabase.from('course_content').delete().eq('course_id', courseId);
      } else {
        const { data, error } = await supabase
          .from('courses')
          .insert(courseData)
          .select()
          .single();

        if (error) throw error;
        courseId = data.id;
      }

      const targetRolesData = selectedRoles.map((roleId) => ({
        course_id: courseId,
        role_id: roleId,
      }));

      const { error: rolesError } = await supabase
        .from('course_target_roles')
        .insert(targetRolesData);

      if (rolesError) throw rolesError;

      if (contentItems.length > 0) {
        const contentData = contentItems.map((item, index) => {
          const { id, ...itemWithoutId } = item;
          return {
            ...itemWithoutId,
            course_id: courseId,
            order_index: index,
          };
        });

        const { error: contentError } = await supabase
          .from('course_content')
          .insert(contentData);

        if (contentError) throw contentError;
      }

      showNotification('success', courseId === formData.id ? 'Formation mise à jour' : 'Formation créée avec succès');
      localStorage.removeItem('courseCreationForm');
      onSuccess();
    } catch (error: any) {
      showNotification('error', error.message || 'Erreur lors de l\'enregistrement');
      console.error('Error saving course:', error);
    } finally {
      setSaving(false);
    }
  };

  const extractYouTubeId = (url: string): string | null => {
    const regExp = /^.*(youtu.be\/|v\/|u\/\w\/|embed\/|watch\?v=|&v=)([^#&?]*).*/;
    const match = url.match(regExp);
    return match && match[2].length === 11 ? match[2] : null;
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-lg max-w-5xl w-full max-h-[90vh] overflow-y-auto">
        <div className="p-6 border-b border-gray-200 flex items-center justify-between sticky top-0 bg-white z-10">
          <div>
            <h2 className="text-2xl font-bold text-gray-900">
              {formData.id ? 'Modifier la formation' : 'Nouvelle formation'}
            </h2>
            <div className="flex items-center gap-2 mt-2">
              <button
                type="button"
                onClick={() => setStep(1)}
                className={`px-3 py-1 rounded transition-colors ${step === 1 ? 'bg-blue-600 text-white' : 'bg-gray-200 text-gray-600 hover:bg-gray-300'}`}
              >
                1. Informations
              </button>
              <button
                type="button"
                onClick={() => setStep(2)}
                className={`px-3 py-1 rounded transition-colors ${step === 2 ? 'bg-blue-600 text-white' : 'bg-gray-200 text-gray-600 hover:bg-gray-300'}`}
              >
                2. Rôles cibles
              </button>
              <button
                type="button"
                onClick={() => setStep(3)}
                className={`px-3 py-1 rounded transition-colors ${step === 3 ? 'bg-blue-600 text-white' : 'bg-gray-200 text-gray-600 hover:bg-gray-300'}`}
              >
                3. Contenu
              </button>
            </div>
          </div>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600 transition-colors">
            <X className="w-6 h-6" />
          </button>
        </div>

        <div className="p-6">
          {step === 1 && (
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Titre de la formation *
                </label>
                <input
                  type="text"
                  required
                  value={formData.title}
                  onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  placeholder="Ex: Introduction au Closing"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Description *
                </label>
                <textarea
                  required
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  rows={4}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  placeholder="Décrivez le contenu et les objectifs de cette formation"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Catégorie
                  </label>
                  <input
                    type="text"
                    value={formData.category}
                    onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    placeholder="Ex: Vente, Management"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Niveau
                  </label>
                  <select
                    value={formData.niveau}
                    onChange={(e) => setFormData({ ...formData, niveau: parseInt(e.target.value) })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  >
                    <option value="1">Niveau 1</option>
                    <option value="2">Niveau 2</option>
                    <option value="3">Niveau 3</option>
                    <option value="4">Niveau 4</option>
                    <option value="5">Niveau 5</option>
                  </select>
                </div>
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-4">
              <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 mb-4">
                <div className="flex items-start gap-2">
                  <AlertCircle className="w-5 h-5 text-blue-600 flex-shrink-0 mt-0.5" />
                  <div>
                    <p className="text-sm text-blue-800 font-medium">Rôles cibles</p>
                    <p className="text-sm text-blue-700">
                      Sélectionnez les rôles qui auront accès à cette formation. Les utilisateurs avec ces rôles verront cette formation dans leur liste.
                    </p>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                {roles.map((role) => (
                  <label
                    key={role.id}
                    className={`flex items-center gap-3 p-4 border-2 rounded-lg cursor-pointer transition-all ${
                      selectedRoles.includes(role.id)
                        ? 'border-blue-600 bg-blue-50'
                        : 'border-gray-200 hover:border-gray-300'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={selectedRoles.includes(role.id)}
                      onChange={(e) => {
                        if (e.target.checked) {
                          setSelectedRoles([...selectedRoles, role.id]);
                        } else {
                          setSelectedRoles(selectedRoles.filter((id) => id !== role.id));
                        }
                      }}
                      className="w-5 h-5 text-blue-600 border-gray-300 rounded focus:ring-blue-500"
                    />
                    <div>
                      <div className="font-medium text-gray-900">{role.display_name}</div>
                      <div className="text-sm text-gray-600">{role.name}</div>
                    </div>
                  </label>
                ))}
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-4">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h3 className="text-lg font-semibold text-gray-900">Contenu de la formation</h3>
                  <p className="text-sm text-gray-600">
                    Ajoutez des modules, vidéos, documents et textes à votre formation
                  </p>
                </div>
                <button
                  onClick={addContentItem}
                  className="flex items-center gap-2 px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors"
                >
                  <Plus className="w-5 h-5" />
                  Ajouter du contenu
                </button>
              </div>

              {contentItems.length === 0 ? (
                <div className="text-center py-12 border-2 border-dashed border-gray-300 rounded-lg">
                  <FileText className="w-12 h-12 text-gray-400 mx-auto mb-3" />
                  <p className="text-gray-600">Aucun contenu ajouté</p>
                  <p className="text-sm text-gray-500">Cliquez sur "Ajouter du contenu" pour commencer</p>
                </div>
              ) : (
                <div className="space-y-4">
                  {contentItems.map((item, index) => {
                    const isExpanded = expandedModules.includes(index);
                    return (
                      <div key={index} className="border border-gray-200 rounded-lg">
                        <div
                          className="flex items-center justify-between p-4 cursor-pointer hover:bg-gray-50 transition-colors"
                          onClick={() => toggleModule(index)}
                        >
                          <div className="flex items-center gap-3">
                            {isExpanded ? <ChevronUp className="w-5 h-5 text-gray-600" /> : <ChevronDown className="w-5 h-5 text-gray-600" />}
                            <span className="text-sm font-medium text-gray-700">
                              Module {index + 1}{item.title && `: ${item.title}`}
                            </span>
                          </div>
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              removeContentItem(index);
                            }}
                            className="text-red-600 hover:text-red-800"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>

                        {isExpanded && (
                          <div className="p-4 pt-0 space-y-3">
                            <input
                              type="text"
                              placeholder="Titre du module"
                              value={item.title}
                              onChange={(e) => updateContentItem(index, 'title', e.target.value)}
                              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                            />

                            <textarea
                              placeholder="Description"
                              value={item.description}
                              onChange={(e) => updateContentItem(index, 'description', e.target.value)}
                              rows={2}
                              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                            />

                            <div className="grid grid-cols-2 gap-3">
                              <select
                                value={item.content_type}
                                onChange={(e) => updateContentItem(index, 'content_type', e.target.value)}
                                className="px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                              >
                                <option value="text">Texte</option>
                                <option value="youtube">Vidéo YouTube</option>
                                <option value="video">Vidéo uploadée</option>
                                <option value="pdf">PDF</option>
                                <option value="file">Autre fichier</option>
                              </select>

                              <div>
                                <input
                                  type="number"
                                  placeholder="Durée (min)"
                                  value={item.duration_minutes}
                                  onChange={(e) => updateContentItem(index, 'duration_minutes', parseInt(e.target.value) || 0)}
                                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                                />
                                <p className="text-xs text-gray-500 mt-1">Temps estimé de lecture/visionnage</p>
                              </div>
                            </div>

                        {item.content_type === 'text' && (
                          <textarea
                            placeholder="Contenu du texte..."
                            value={item.text_content}
                            onChange={(e) => updateContentItem(index, 'text_content', e.target.value)}
                            rows={4}
                            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                          />
                        )}

                        {item.content_type === 'youtube' && (
                          <div>
                            <input
                              type="text"
                              placeholder="URL YouTube (ex: https://www.youtube.com/watch?v=...)"
                              value={item.content_url}
                              onChange={(e) => updateContentItem(index, 'content_url', e.target.value)}
                              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                            />
                            {item.content_url && extractYouTubeId(item.content_url) && (
                              <div className="mt-2 aspect-video">
                                <iframe
                                  src={`https://www.youtube.com/embed/${extractYouTubeId(item.content_url)}`}
                                  className="w-full h-full rounded-lg"
                                  allowFullScreen
                                />
                              </div>
                            )}
                          </div>
                        )}

                            {(item.content_type === 'video' || item.content_type === 'pdf' || item.content_type === 'file') && (
                              <div>
                                <div className="relative">
                                  <input
                                    type="file"
                                    accept={item.content_type === 'video' ? 'video/*' : item.content_type === 'pdf' ? '.pdf' : '*'}
                                    onChange={async (e) => {
                                      const url = await handleFileUpload(e, item.content_type as any, index);
                                      if (url) updateContentItem(index, 'content_url', url);
                                    }}
                                    disabled={uploadingFile}
                                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 disabled:opacity-50 disabled:cursor-not-allowed"
                                  />
                                  {uploadingIndex === index && uploadingFile && (
                                    <div className="absolute inset-0 flex items-center justify-center bg-white bg-opacity-75 rounded-lg">
                                      <div className="flex items-center gap-2">
                                        <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-blue-600"></div>
                                        <span className="text-sm text-blue-600 font-medium">Upload...</span>
                                      </div>
                                    </div>
                                  )}
                                </div>
                                {item.content_url && (
                                  <div className="mt-2 text-sm text-green-600 flex items-center gap-2">
                                    <span className="text-lg">✓</span> Fichier uploadé avec succès
                                  </div>
                                )}
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>

        <div className="p-6 border-t border-gray-200 flex justify-between sticky bottom-0 bg-white">
          <div>
            {step > 1 && (
              <button
                onClick={() => setStep(step - 1)}
                className="px-4 py-2 text-gray-700 hover:bg-gray-100 rounded-lg transition-colors"
              >
                Précédent
              </button>
            )}
          </div>
          <div className="flex gap-3">
            <button
              onClick={onClose}
              className="px-4 py-2 text-gray-700 hover:bg-gray-100 rounded-lg transition-colors"
            >
              Annuler
            </button>
            {step < 3 ? (
              <button
                onClick={() => setStep(step + 1)}
                className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
              >
                Suivant
              </button>
            ) : (
              <button
                onClick={handleSave}
                disabled={saving || uploadingFile}
                className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {saving ? 'Enregistrement...' : 'Enregistrer la formation'}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
