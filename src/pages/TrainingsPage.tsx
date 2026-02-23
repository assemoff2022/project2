import { useState, useEffect } from 'react';
import {
  GraduationCap,
  Plus,
  Search,
  Clock,
  BookOpen,
  CheckCircle2,
  Filter,
  Eye,
  Edit,
  Trash2,
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import { useNotification } from '../contexts/NotificationContext';
import { usePermissions } from '../contexts/PermissionsContext';
import { CourseCreationModal } from '../components/trainings/CourseCreationModal';
import { CourseDetailModal } from '../components/trainings/CourseDetailModal';

interface Course {
  id: string;
  title: string;
  description: string;
  thumbnail_url: string | null;
  duration_minutes: number;
  niveau: number;
  is_published: boolean;
  category: string | null;
  tags: string[];
  created_at: string;
  created_by: string | null;
  creator?: {
    first_name: string;
    last_name: string;
  };
  enrollment?: {
    completion_percentage: number;
    completed_at: string | null;
  };
  target_roles?: Array<{ role_id: string; role_name: string }>;
}

export function TrainingsPage() {
  const { user } = useAuth();
  const { showNotification } = useNotification();
  const { canCreate, canEdit, canDelete } = usePermissions();
  const [courses, setCourses] = useState<Course[]>([]);
  const [filteredCourses, setFilteredCourses] = useState<Course[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterStatus, setFilterStatus] = useState<'all' | 'completed' | 'in-progress' | 'not-started'>('all');
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [selectedCourse, setSelectedCourse] = useState<Course | null>(null);
  const [showDetailModal, setShowDetailModal] = useState(false);

  // Check if user has any management permissions for trainings
  const hasManagementPermissions = canCreate('trainings') || canEdit('trainings') || canDelete('trainings');

  useEffect(() => {
    loadCourses();
  }, [user]);

  useEffect(() => {
    filterCourses();
  }, [courses, searchQuery, filterStatus]);

  const loadCourses = async () => {
    if (!user) return;

    try {
      setLoading(true);

      const { data: coursesData, error: coursesError } = await supabase
        .from('courses')
        .select(
          `
          *,
          creator:created_by(first_name, last_name)
        `
        )
        .order('created_at', { ascending: false });

      if (coursesError) throw coursesError;

      const coursesWithDetails = await Promise.all(
        (coursesData || []).map(async (course) => {
          const [targetRoles, enrollment] = await Promise.all([
            supabase
              .from('course_target_roles')
              .select('role_id, sub_roles(display_name)')
              .eq('course_id', course.id),
            supabase
              .from('course_enrollments')
              .select('completion_percentage, completed_at')
              .eq('course_id', course.id)
              .eq('user_id', user.id)
              .maybeSingle(),
          ]);

          return {
            ...course,
            target_roles: targetRoles.data?.map((tr: any) => ({
              role_id: tr.role_id,
              role_name: tr.sub_roles?.display_name,
            })),
            enrollment: enrollment.data,
          };
        })
      );

      setCourses(coursesWithDetails);
    } catch (error: any) {
      showNotification('error', 'Erreur lors du chargement des formations');
      console.error('Error loading courses:', error);
    } finally {
      setLoading(false);
    }
  };

  const filterCourses = () => {
    let filtered = courses;

    // If user doesn't have management permissions, only show courses for their sub-role
    if (!hasManagementPermissions && user?.sub_role_id) {
      filtered = filtered.filter((course) => {
        if (!course.target_roles || course.target_roles.length === 0) {
          return true;
        }
        return course.target_roles.some((tr) => tr.role_id === user.sub_role_id);
      });
    }

    if (searchQuery) {
      filtered = filtered.filter(
        (course) =>
          course.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
          course.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
          course.category?.toLowerCase().includes(searchQuery.toLowerCase())
      );
    }

    if (filterStatus !== 'all') {
      filtered = filtered.filter((course) => {
        const enrollment = course.enrollment;
        if (filterStatus === 'completed') {
          return enrollment?.completed_at;
        } else if (filterStatus === 'in-progress') {
          return enrollment && !enrollment.completed_at && enrollment.completion_percentage > 0;
        } else if (filterStatus === 'not-started') {
          return !enrollment || enrollment.completion_percentage === 0;
        }
        return true;
      });
    }

    setFilteredCourses(filtered);
  };

  const handleDeleteCourse = async (courseId: string) => {
    if (!confirm('Êtes-vous sûr de vouloir supprimer cette formation ?')) {
      return;
    }

    try {
      const { error } = await supabase.from('courses').delete().eq('id', courseId);

      if (error) throw error;

      showNotification('success', 'Formation supprimée avec succès');
      loadCourses();
    } catch (error: any) {
      showNotification('error', 'Erreur lors de la suppression de la formation');
      console.error('Error deleting course:', error);
    }
  };

  const getNiveauColor = (niveau: number) => {
    switch (niveau) {
      case 1:
        return 'bg-green-100 text-green-800';
      case 2:
        return 'bg-blue-100 text-blue-800';
      case 3:
        return 'bg-yellow-100 text-yellow-800';
      case 4:
        return 'bg-orange-100 text-orange-800';
      case 5:
        return 'bg-red-100 text-red-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  const getProgressColor = (percentage: number) => {
    if (percentage === 100) return 'bg-green-600';
    if (percentage >= 50) return 'bg-black';
    if (percentage > 0) return 'bg-yellow-600';
    return 'bg-gray-300';
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-gray-600">Chargement des formations...</div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Formations</h1>
          <p className="text-gray-600 mt-1">
            {hasManagementPermissions
              ? 'Gérez et créez des formations pour votre équipe'
              : 'Parcours de formation et contenus pédagogiques'}
          </p>
        </div>
        {canCreate('trainings') && (
          <button
            onClick={() => setShowCreateModal(true)}
            className="flex items-center gap-2 px-4 py-2 bg-black text-white rounded-lg hover:bg-gray-800 transition-colors"
          >
            <Plus className="w-5 h-5" />
            Nouvelle formation
          </button>
        )}
      </div>

      <div className="bg-white rounded-lg shadow p-6">
        <div className="flex flex-col md:flex-row gap-4 mb-6">
          <div className="flex-1 relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-5 h-5" />
            <input
              type="text"
              placeholder="Rechercher une formation..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            />
          </div>
          {!hasManagementPermissions && (
            <div className="flex items-center gap-2">
              <Filter className="w-5 h-5 text-gray-400" />
              <select
                value={filterStatus}
                onChange={(e) => setFilterStatus(e.target.value as any)}
                className="px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              >
                <option value="all">Toutes</option>
                <option value="not-started">Non commencées</option>
                <option value="in-progress">En cours</option>
                <option value="completed">Terminées</option>
              </select>
            </div>
          )}
        </div>

        {filteredCourses.length === 0 ? (
          <div className="text-center py-12">
            <GraduationCap className="w-12 h-12 text-gray-400 mx-auto mb-4" />
            <h3 className="text-lg font-medium text-gray-900 mb-2">
              {searchQuery || filterStatus !== 'all'
                ? 'Aucune formation trouvée'
                : 'Aucune formation disponible'}
            </h3>
            <p className="text-gray-600">
              {searchQuery || filterStatus !== 'all'
                ? 'Essayez de modifier vos critères de recherche'
                : hasManagementPermissions
                ? 'Créez votre première formation pour commencer'
                : 'Aucune formation n\'est disponible pour le moment'}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredCourses.map((course) => (
              <div
                key={course.id}
                className="bg-white border border-gray-200 rounded-lg overflow-hidden hover:shadow-lg transition-shadow cursor-pointer"
                onClick={() => {
                  setSelectedCourse(course);
                  setShowDetailModal(true);
                }}
              >
                <div className="h-40 bg-gradient-to-br from-gray-800 to-black flex items-center justify-center">
                  {course.thumbnail_url ? (
                    <img
                      src={course.thumbnail_url}
                      alt={course.title}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <GraduationCap className="w-16 h-16 text-white opacity-80" />
                  )}
                </div>

                <div className="p-4">
                  <div className="flex items-start justify-between mb-2">
                    <h3 className="text-lg font-semibold text-gray-900 line-clamp-2">
                      {course.title}
                    </h3>
                    {!hasManagementPermissions && course.enrollment?.completed_at && (
                      <CheckCircle2 className="w-5 h-5 text-green-600 flex-shrink-0 ml-2" />
                    )}
                  </div>

                  <p className="text-gray-600 text-sm line-clamp-2 mb-3">
                    {course.description}
                  </p>

                  <div className="flex flex-wrap gap-2 mb-3">
                    <span className={`px-2 py-1 rounded text-xs font-medium ${getNiveauColor(course.niveau)}`}>
                      Niveau {course.niveau}
                    </span>
                    {course.category && (
                      <span className="px-2 py-1 rounded text-xs font-medium bg-gray-100 text-gray-800">
                        {course.category}
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-4 text-sm text-gray-600 mb-3">
                    <div className="flex items-center gap-1">
                      <Clock className="w-4 h-4" />
                      <span>{course.duration_minutes} min</span>
                    </div>
                    <div className="flex items-center gap-1">
                      <BookOpen className="w-4 h-4" />
                      <span>Formation</span>
                    </div>
                  </div>

                  {!hasManagementPermissions && course.enrollment && (
                    <div className="mb-3">
                      <div className="flex items-center justify-between text-xs text-gray-600 mb-1">
                        <span>Progression</span>
                        <span>{course.enrollment.completion_percentage}%</span>
                      </div>
                      <div className="w-full bg-gray-200 rounded-full h-2">
                        <div
                          className={`h-2 rounded-full transition-all ${getProgressColor(
                            course.enrollment.completion_percentage
                          )}`}
                          style={{ width: `${course.enrollment.completion_percentage}%` }}
                        />
                      </div>
                    </div>
                  )}

                  {hasManagementPermissions && (
                    <div className="flex items-center gap-2 pt-3 border-t border-gray-200">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedCourse(course);
                          setShowDetailModal(true);
                        }}
                        className="flex-1 flex items-center justify-center gap-1 px-3 py-1.5 text-black hover:bg-gray-100 rounded transition-colors text-sm"
                      >
                        <Eye className="w-4 h-4" />
                        Voir
                      </button>
                      {canEdit('trainings') && (
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedCourse(course);
                            setShowCreateModal(true);
                          }}
                          className="flex-1 flex items-center justify-center gap-1 px-3 py-1.5 text-green-600 hover:bg-green-50 rounded transition-colors text-sm"
                        >
                          <Edit className="w-4 h-4" />
                          Éditer
                        </button>
                      )}
                      {canDelete('trainings') && (
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDeleteCourse(course.id);
                          }}
                          className="flex items-center justify-center gap-1 px-3 py-1.5 text-red-600 hover:bg-red-50 rounded transition-colors text-sm"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {showCreateModal && (canCreate('trainings') || canEdit('trainings')) && (
        <CourseCreationModal
          course={selectedCourse}
          onClose={() => {
            setShowCreateModal(false);
            setSelectedCourse(null);
          }}
          onSuccess={() => {
            setShowCreateModal(false);
            setSelectedCourse(null);
            loadCourses();
          }}
        />
      )}

      {showDetailModal && selectedCourse && (
        <CourseDetailModal
          course={selectedCourse}
          onClose={() => {
            setShowDetailModal(false);
            setSelectedCourse(null);
          }}
          onProgressUpdate={loadCourses}
        />
      )}
    </div>
  );
}
