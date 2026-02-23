import { useState, useEffect } from 'react';
import {
  X,
  CheckCircle2,
  Circle,
  Clock,
  BookOpen,
  Play,
  FileText,
  Youtube,
  File,
  ChevronRight,
  Award,
  Users,
  TrendingUp,
} from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../contexts/AuthContext';
import { useNotification } from '../../contexts/NotificationContext';

interface ContentItem {
  id: string;
  title: string;
  description: string | null;
  content_type: string;
  content_url: string | null;
  text_content: string | null;
  duration_minutes: number;
  order_index: number;
  is_required: boolean;
  is_completed?: boolean;
}

interface VideoProgress {
  id: string;
  video_url: string;
  percentage_watched: number;
  last_position_seconds: number;
  is_completed: boolean;
}

interface CourseDetailModalProps {
  course: any;
  onClose: () => void;
  onProgressUpdate: () => void;
}

export function CourseDetailModal({ course, onClose, onProgressUpdate }: CourseDetailModalProps) {
  const { user } = useAuth();
  const { showNotification } = useNotification();
  const [contentItems, setContentItems] = useState<ContentItem[]>([]);
  const [selectedContent, setSelectedContent] = useState<ContentItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [marking, setMarking] = useState(false);
  const [enrollment, setEnrollment] = useState<any>(null);
  const [courseStats, setCourseStats] = useState<any>(null);
  const [showStats, setShowStats] = useState(false);
  const [videoProgress, setVideoProgress] = useState<Map<string, VideoProgress>>(new Map());
  const [videoRefs, setVideoRefs] = useState<Map<string, HTMLVideoElement>>(new Map());
  const [videoLoading, setVideoLoading] = useState<boolean>(false);
  const [videoError, setVideoError] = useState<string | null>(null);

  const isTrainer = user?.role_system === 'Admin' || user?.role_system === 'Formateur';

  useEffect(() => {
    loadCourseContent();
    if (!isTrainer) {
      loadEnrollment();
      loadVideoProgress();
    } else {
      loadCourseStats();
    }
  }, [course]);

  useEffect(() => {
    if (selectedContent) {
      console.log('Selected content:', {
        id: selectedContent.id,
        title: selectedContent.title,
        type: selectedContent.content_type,
        hasUrl: !!selectedContent.content_url,
        url: selectedContent.content_url
      });

      setVideoLoading(false);
      setVideoError(null);

      if (selectedContent.content_type === 'video' || selectedContent.content_type === 'youtube') {
        const videoUrl = selectedContent.content_url || '';
        const progress = videoProgress.get(videoUrl);

        if (progress && progress.last_position_seconds > 0) {
          const videoElement = videoRefs.get(videoUrl);
          if (videoElement) {
            videoElement.currentTime = progress.last_position_seconds;
          }
        }
      }
    }
  }, [selectedContent, videoProgress, videoRefs]);

  const loadCourseStats = async () => {
    try {
      const { data: enrollments, error } = await supabase
        .from('course_enrollments')
        .select(`
          *,
          user:users(first_name, last_name, email)
        `)
        .eq('course_id', course.id)
        .order('enrolled_at', { ascending: false });

      if (error) throw error;

      const stats = {
        totalEnrolled: enrollments?.length || 0,
        totalStarted: enrollments?.filter(e => e.started_at).length || 0,
        totalCompleted: enrollments?.filter(e => e.completed_at).length || 0,
        avgCompletion: enrollments?.length > 0
          ? Math.round(enrollments.reduce((sum, e) => sum + (e.completion_percentage || 0), 0) / enrollments.length)
          : 0,
        enrollments: enrollments || []
      };

      setCourseStats(stats);
    } catch (error) {
      console.error('Error loading course stats:', error);
    }
  };

  const loadCourseContent = async () => {
    try {
      setLoading(true);

      const { data: content, error } = await supabase
        .from('course_content')
        .select('*')
        .eq('course_id', course.id)
        .order('order_index');

      if (error) throw error;

      if (!isTrainer) {
        const { data: completions } = await supabase
          .from('content_completions')
          .select('content_id')
          .eq('user_id', user?.id);

        const completedIds = new Set(completions?.map((c) => c.content_id) || []);

        setContentItems(
          (content || []).map((item) => ({
            ...item,
            is_completed: completedIds.has(item.id),
          }))
        );
      } else {
        setContentItems(content || []);
      }

      if (content && content.length > 0) {
        setSelectedContent(content[0]);
      }
    } catch (error) {
      console.error('Error loading course content:', error);
    } finally {
      setLoading(false);
    }
  };

  const loadEnrollment = async () => {
    try {
      const { data, error } = await supabase
        .from('course_enrollments')
        .select('*')
        .eq('course_id', course.id)
        .eq('user_id', user?.id)
        .maybeSingle();

      if (error && error.code !== 'PGRST116') throw error;

      setEnrollment(data);

      if (!data) {
        const { error: insertError } = await supabase.from('course_enrollments').insert({
          user_id: user?.id,
          course_id: course.id,
          enrolled_at: new Date().toISOString(),
          started_at: new Date().toISOString(),
        });

        if (insertError) throw insertError;
      } else {
        await supabase
          .from('course_enrollments')
          .update({ last_accessed_at: new Date().toISOString() })
          .eq('id', data.id);
      }
    } catch (error) {
      console.error('Error loading enrollment:', error);
    }
  };

  const loadVideoProgress = async () => {
    try {
      const { data, error } = await supabase
        .from('video_progress')
        .select('*')
        .eq('course_id', course.id)
        .eq('user_id', user?.id);

      if (error) throw error;

      const progressMap = new Map<string, VideoProgress>();
      data?.forEach((progress) => {
        progressMap.set(progress.video_url, progress);
      });
      setVideoProgress(progressMap);
    } catch (error) {
      console.error('Error loading video progress:', error);
    }
  };

  const updateVideoProgress = async (videoUrl: string, currentTime: number, duration: number) => {
    if (!user || !videoUrl || duration === 0) return;

    const percentageWatched = Math.min(100, Math.round((currentTime / duration) * 100));
    const isCompleted = percentageWatched >= 95;

    try {
      const existingProgress = videoProgress.get(videoUrl);

      if (existingProgress) {
        const { error } = await supabase
          .from('video_progress')
          .update({
            percentage_watched: percentageWatched,
            last_position_seconds: Math.floor(currentTime),
            is_completed: isCompleted,
            last_watched_at: new Date().toISOString(),
          })
          .eq('id', existingProgress.id);

        if (error) throw error;
      } else {
        const { data, error } = await supabase
          .from('video_progress')
          .insert({
            user_id: user.id,
            course_id: course.id,
            video_url: videoUrl,
            percentage_watched: percentageWatched,
            last_position_seconds: Math.floor(currentTime),
            is_completed: isCompleted,
            last_watched_at: new Date().toISOString(),
          })
          .select()
          .single();

        if (error) throw error;

        if (data) {
          const newProgressMap = new Map(videoProgress);
          newProgressMap.set(videoUrl, data);
          setVideoProgress(newProgressMap);
        }
      }

      if (isCompleted && selectedContent && !selectedContent.is_completed) {
        await markContentAsComplete(selectedContent.id);
      }
    } catch (error) {
      console.error('Error updating video progress:', error);
    }
  };

  const markContentAsComplete = async (contentId: string) => {
    try {
      setMarking(true);

      const { error } = await supabase.from('content_completions').insert({
        user_id: user?.id,
        content_id: contentId,
        completed_at: new Date().toISOString(),
        time_spent_minutes: selectedContent?.duration_minutes || 0,
      });

      if (error && error.code !== '23505') throw error;

      if (selectedContent) {
        setSelectedContent({
          ...selectedContent,
          is_completed: true,
        });
      }

      setContentItems((prevItems) =>
        prevItems.map((item) =>
          item.id === contentId ? { ...item, is_completed: true } : item
        )
      );

      showNotification('success', 'Contenu marqué comme terminé');
      onProgressUpdate();
    } catch (error: any) {
      showNotification('error', 'Erreur lors de la mise à jour de la progression');
      console.error('Error marking content as complete:', error);
    } finally {
      setMarking(false);
    }
  };

  const extractYouTubeId = (url: string): string | null => {
    const regExp = /^.*(youtu.be\/|v\/|u\/\w\/|embed\/|watch\?v=|&v=)([^#&?]*).*/;
    const match = url.match(regExp);
    return match && match[2].length === 11 ? match[2] : null;
  };

  const getContentIcon = (type: string) => {
    switch (type) {
      case 'youtube':
      case 'video':
        return <Youtube className="w-5 h-5" />;
      case 'pdf':
        return <FileText className="w-5 h-5" />;
      case 'text':
        return <BookOpen className="w-5 h-5" />;
      default:
        return <File className="w-5 h-5" />;
    }
  };

  const completedCount = contentItems.filter((item) => item.is_completed).length;
  const progressPercentage = contentItems.length > 0 ? Math.round((completedCount / contentItems.length) * 100) : 0;

  if (loading) {
    return (
      <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
        <div className="bg-white rounded-lg p-8">
          <div className="text-gray-600">Chargement...</div>
        </div>
      </div>
    );
  }

  return (
    <>
      <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
        <div className="bg-white rounded-lg max-w-7xl w-full h-[90vh] flex flex-col">
          <div className="p-6 border-b border-gray-200">
            <div className="flex items-center justify-between">
              <div className="flex-1">
                <h2 className="text-2xl font-bold text-gray-900">{course.title}</h2>
                {!isTrainer && (
                  <div className="flex items-center gap-4 mt-2">
                    <div className="flex items-center gap-2 text-sm text-gray-600">
                      <Clock className="w-4 h-4" />
                      <span>{course.duration_minutes} minutes</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <div className="flex-1 bg-gray-200 rounded-full h-2 w-48">
                        <div
                          className="bg-green-600 h-2 rounded-full transition-all"
                          style={{ width: `${progressPercentage}%` }}
                        />
                      </div>
                      <span className="text-sm font-medium text-gray-700">{progressPercentage}%</span>
                    </div>
                  </div>
                )}
              </div>
              <div className="flex items-center gap-2">
                {isTrainer && courseStats && (
                  <button
                    onClick={() => setShowStats(true)}
                    className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
                  >
                    <TrendingUp className="w-5 h-5" />
                    Statistiques
                  </button>
                )}
                <button onClick={onClose} className="text-gray-400 hover:text-gray-600 transition-colors">
                  <X className="w-6 h-6" />
                </button>
              </div>
            </div>
          </div>

        <div className="flex-1 flex overflow-hidden">
          <div className="w-2/3 flex flex-col overflow-hidden border-r border-gray-200">
            <div className="flex-1 overflow-y-auto p-6">
              {selectedContent ? (
                <div className="space-y-4">
                  <div>
                    <h3 className="text-xl font-semibold text-gray-900 mb-2">{selectedContent.title}</h3>
                    {selectedContent.description && (
                      <p className="text-gray-600 mb-4">{selectedContent.description}</p>
                    )}
                    {process.env.NODE_ENV === 'development' && (
                      <div className="text-xs text-gray-400 mb-2">
                        Type: {selectedContent.content_type} | URL: {selectedContent.content_url ? 'Présent' : 'Manquant'}
                      </div>
                    )}
                  </div>

                  <div className="bg-white rounded-lg border border-gray-200 overflow-hidden">
                    {selectedContent.content_type === 'youtube' && selectedContent.content_url && (
                      <div className="relative">
                        <div className="aspect-video bg-black">
                          {extractYouTubeId(selectedContent.content_url) ? (
                            <iframe
                              src={`https://www.youtube.com/embed/${extractYouTubeId(selectedContent.content_url)}`}
                              className="w-full h-full"
                              allowFullScreen
                              title={selectedContent.title}
                            />
                          ) : (
                            <div className="w-full h-full flex items-center justify-center bg-red-50">
                              <div className="text-red-600 text-center p-4">
                                <Youtube className="w-12 h-12 mx-auto mb-2" />
                                <p className="font-medium">URL YouTube invalide</p>
                              </div>
                            </div>
                          )}
                        </div>
                        {!isTrainer && selectedContent.content_url && videoProgress.get(selectedContent.content_url) && (
                          <div className="mt-2 bg-blue-50 border border-blue-200 rounded-lg p-3">
                            <div className="flex items-center justify-between text-sm mb-1">
                              <span className="text-blue-900 font-medium">Progression vidéo</span>
                              <span className="text-blue-700">{videoProgress.get(selectedContent.content_url)?.percentage_watched}%</span>
                            </div>
                            <div className="w-full bg-blue-200 rounded-full h-2">
                              <div
                                className="bg-blue-600 h-2 rounded-full transition-all"
                                style={{ width: `${videoProgress.get(selectedContent.content_url)?.percentage_watched}%` }}
                              />
                            </div>
                          </div>
                        )}
                      </div>
                    )}

                    {selectedContent.content_type === 'video' && selectedContent.content_url && (
                      <div className="relative bg-black min-h-[400px] flex items-center justify-center">
                        {videoLoading && (
                          <div className="absolute inset-0 flex items-center justify-center bg-black bg-opacity-50 z-10">
                            <div className="text-white">Chargement de la vidéo...</div>
                          </div>
                        )}
                        {videoError && (
                          <div className="absolute inset-0 flex items-center justify-center bg-red-50 z-10">
                            <div className="text-red-600 text-center p-4">
                              <p className="font-medium mb-2">Erreur de chargement</p>
                              <p className="text-sm">{videoError}</p>
                            </div>
                          </div>
                        )}
                        <video
                          controls
                          className="w-full max-h-[600px]"
                          style={{ display: videoError ? 'none' : 'block' }}
                          ref={(el) => {
                            if (el && selectedContent.content_url && videoRefs.get(selectedContent.content_url) !== el) {
                              const newRefs = new Map(videoRefs);
                              newRefs.set(selectedContent.content_url, el);
                              setVideoRefs(newRefs);
                            }
                          }}
                          onLoadStart={() => {
                            setVideoLoading(true);
                            setVideoError(null);
                          }}
                          onCanPlay={() => {
                            setVideoLoading(false);
                          }}
                          onError={(e) => {
                            setVideoLoading(false);
                            setVideoError('Impossible de charger la vidéo. Vérifiez le format du fichier.');
                            console.error('Video error:', e);
                          }}
                          onTimeUpdate={(e) => {
                            const video = e.currentTarget;
                            if (selectedContent.content_url && video.duration) {
                              updateVideoProgress(selectedContent.content_url, video.currentTime, video.duration);
                            }
                          }}
                          onLoadedMetadata={(e) => {
                            const video = e.currentTarget;
                            const progress = selectedContent.content_url ? videoProgress.get(selectedContent.content_url) : null;
                            if (progress && progress.last_position_seconds > 0) {
                              video.currentTime = progress.last_position_seconds;
                            }
                          }}
                        >
                          <source src={selectedContent.content_url} type="video/mp4" />
                          Votre navigateur ne supporte pas la lecture vidéo.
                        </video>
                        {!isTrainer && !videoError && selectedContent.content_url && videoProgress.get(selectedContent.content_url) && (
                          <div className="absolute top-2 right-2 bg-black bg-opacity-75 text-white px-3 py-1 rounded-full text-sm">
                            {videoProgress.get(selectedContent.content_url)?.percentage_watched}% regardé
                          </div>
                        )}
                      </div>
                    )}

                    {selectedContent.content_type === 'pdf' && selectedContent.content_url && (
                      <div className="h-96">
                        <iframe
                          src={selectedContent.content_url}
                          className="w-full h-full"
                          title={selectedContent.title}
                        />
                      </div>
                    )}

                    {selectedContent.content_type === 'text' && selectedContent.text_content && (
                      <div className="p-6 prose prose-blue max-w-none">
                        <div className="whitespace-pre-wrap text-gray-700">{selectedContent.text_content}</div>
                      </div>
                    )}

                    {selectedContent.content_type === 'file' && selectedContent.content_url && (
                      <div className="p-6 text-center">
                        <File className="w-16 h-16 text-gray-400 mx-auto mb-4" />
                        <a
                          href={selectedContent.content_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-blue-600 hover:text-blue-800 font-medium"
                        >
                          Télécharger le fichier
                        </a>
                      </div>
                    )}

                    {!selectedContent.content_url && selectedContent.content_type !== 'text' && (
                      <div className="p-8 text-center bg-yellow-50 rounded-lg">
                        <FileText className="w-12 h-12 text-yellow-600 mx-auto mb-3" />
                        <p className="text-yellow-800 font-medium">Contenu non disponible</p>
                        <p className="text-yellow-600 text-sm mt-1">Le fichier ou l'URL de ce contenu n'a pas été configuré.</p>
                      </div>
                    )}
                  </div>

                  {!isTrainer && !selectedContent.is_completed && (
                    <button
                      onClick={() => markContentAsComplete(selectedContent.id)}
                      disabled={marking}
                      className="w-full flex items-center justify-center gap-2 px-6 py-3 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      <CheckCircle2 className="w-5 h-5" />
                      {marking ? 'En cours...' : 'Marquer comme terminé'}
                    </button>
                  )}

                  {!isTrainer && selectedContent.is_completed && (
                    <div className="flex items-center justify-center gap-2 px-6 py-3 bg-green-50 border border-green-200 text-green-700 rounded-lg">
                      <CheckCircle2 className="w-5 h-5" />
                      <span className="font-medium">Contenu terminé</span>
                    </div>
                  )}
                </div>
              ) : (
                <div className="flex items-center justify-center h-full text-gray-500">
                  Sélectionnez un contenu pour commencer
                </div>
              )}
            </div>

            {progressPercentage === 100 && !isTrainer && (
              <div className="p-6 bg-green-50 border-t border-green-200">
                <div className="flex items-center gap-3">
                  <Award className="w-8 h-8 text-green-600" />
                  <div>
                    <h4 className="font-semibold text-green-900">Formation terminée !</h4>
                    <p className="text-sm text-green-700">
                      Félicitations, vous avez complété tous les modules de cette formation.
                    </p>
                  </div>
                </div>
              </div>
            )}
          </div>

          <div className="w-1/3 bg-gray-50 overflow-y-auto">
            <div className="p-6">
              <h3 className="text-lg font-semibold text-gray-900 mb-4">Contenu de la formation</h3>

              {contentItems.length === 0 ? (
                <div className="text-center py-8 text-gray-500">
                  <BookOpen className="w-12 h-12 mx-auto mb-3 opacity-50" />
                  <p>Aucun contenu disponible</p>
                </div>
              ) : (
                <div className="space-y-2">
                  {contentItems.map((item, index) => (
                    <button
                      key={item.id}
                      onClick={() => setSelectedContent(item)}
                      className={`w-full text-left p-4 rounded-lg transition-colors ${
                        selectedContent?.id === item.id
                          ? 'bg-blue-100 border-2 border-blue-600'
                          : 'bg-white border-2 border-transparent hover:border-gray-300'
                      }`}
                    >
                      <div className="flex items-start gap-3">
                        <div
                          className={`flex-shrink-0 mt-0.5 ${
                            item.is_completed ? 'text-green-600' : 'text-gray-400'
                          }`}
                        >
                          {item.is_completed ? (
                            <CheckCircle2 className="w-5 h-5" />
                          ) : (
                            <Circle className="w-5 h-5" />
                          )}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 mb-1">
                            <span className="text-xs font-medium text-gray-500">Module {index + 1}</span>
                            {getContentIcon(item.content_type)}
                          </div>
                          <h4 className="font-medium text-gray-900 text-sm mb-1 line-clamp-2">{item.title}</h4>
                          <div className="flex items-center gap-2 text-xs text-gray-600">
                            <Clock className="w-3 h-3" />
                            <span>{item.duration_minutes} min</span>
                            {item.is_required && (
                              <span className="px-2 py-0.5 bg-blue-100 text-blue-700 rounded-full">
                                Obligatoire
                              </span>
                            )}
                          </div>
                          {!isTrainer && item.content_url && (item.content_type === 'video' || item.content_type === 'youtube') && videoProgress.get(item.content_url) && (
                            <div className="mt-2">
                              <div className="w-full bg-gray-200 rounded-full h-1">
                                <div
                                  className="bg-blue-600 h-1 rounded-full transition-all"
                                  style={{ width: `${videoProgress.get(item.content_url)?.percentage_watched}%` }}
                                />
                              </div>
                            </div>
                          )}
                        </div>
                        <ChevronRight
                          className={`w-5 h-5 flex-shrink-0 ${
                            selectedContent?.id === item.id ? 'text-blue-600' : 'text-gray-400'
                          }`}
                        />
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>

    {showStats && isTrainer && courseStats && (
      <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-[60] p-4">
        <div className="bg-white rounded-lg max-w-4xl w-full max-h-[90vh] overflow-y-auto">
          <div className="sticky top-0 bg-white border-b px-6 py-4 flex items-center justify-between">
            <h2 className="text-2xl font-bold text-gray-900">Statistiques de la formation</h2>
            <button
              onClick={() => setShowStats(false)}
              className="text-gray-400 hover:text-gray-600 transition-colors"
            >
              <X className="w-6 h-6" />
            </button>
          </div>

          <div className="p-6">
            <div className="grid grid-cols-4 gap-4 mb-6">
              <div className="bg-blue-50 rounded-lg p-4">
                <div className="flex items-center gap-2 text-blue-600 mb-1">
                  <Users className="w-5 h-5" />
                  <span className="text-sm font-medium">Inscrits</span>
                </div>
                <div className="text-2xl font-bold text-gray-900">{courseStats.totalEnrolled}</div>
              </div>
              <div className="bg-green-50 rounded-lg p-4">
                <div className="flex items-center gap-2 text-green-600 mb-1">
                  <Play className="w-5 h-5" />
                  <span className="text-sm font-medium">Démarrés</span>
                </div>
                <div className="text-2xl font-bold text-gray-900">{courseStats.totalStarted}</div>
              </div>
              <div className="bg-purple-50 rounded-lg p-4">
                <div className="flex items-center gap-2 text-purple-600 mb-1">
                  <CheckCircle2 className="w-5 h-5" />
                  <span className="text-sm font-medium">Complétés</span>
                </div>
                <div className="text-2xl font-bold text-gray-900">{courseStats.totalCompleted}</div>
              </div>
              <div className="bg-orange-50 rounded-lg p-4">
                <div className="flex items-center gap-2 text-orange-600 mb-1">
                  <TrendingUp className="w-5 h-5" />
                  <span className="text-sm font-medium">Progression moy.</span>
                </div>
                <div className="text-2xl font-bold text-gray-900">{courseStats.avgCompletion}%</div>
              </div>
            </div>

            {courseStats.enrollments.length > 0 && (
              <div>
                <h3 className="text-lg font-semibold text-gray-900 mb-4">Utilisateurs inscrits</h3>
                <div className="space-y-2">
                  {courseStats.enrollments.map((enrollment: any) => (
                    <div key={enrollment.id} className="flex items-center justify-between bg-gray-50 rounded-lg p-4">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 bg-blue-100 rounded-full flex items-center justify-center text-blue-600 font-medium">
                          {enrollment.user?.first_name?.[0]}{enrollment.user?.last_name?.[0]}
                        </div>
                        <div>
                          <div className="font-medium text-gray-900">
                            {enrollment.user?.first_name} {enrollment.user?.last_name}
                          </div>
                          <div className="text-sm text-gray-500">{enrollment.user?.email}</div>
                        </div>
                      </div>
                      <div className="flex items-center gap-4">
                        <div className="text-right">
                          <div className="text-xs text-gray-500">Progression</div>
                          <div className="text-lg font-semibold text-gray-900">{enrollment.completion_percentage || 0}%</div>
                        </div>
                        {enrollment.completed_at && (
                          <CheckCircle2 className="w-6 h-6 text-green-600" />
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    )}
  </>
  );
}
