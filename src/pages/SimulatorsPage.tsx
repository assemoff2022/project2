import { useState, useEffect } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { usePermissions } from '../contexts/PermissionsContext';
import { ClipboardCheck, CheckSquare, AlertCircle } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { CloserSimulator } from '../components/simulator/CloserSimulator';
import { GeneralQuizTab } from '../components/simulator/GeneralQuizTab';
import { ValidationTab } from '../components/simulator/ValidationTab';
import { CloserQuizManagement } from '../components/simulator/CloserQuizManagement';

type MainTab = 'quizzes' | 'validation';

interface SubRole {
  id: string;
  name: string;
  display_name: string;
  quiz_type: 'closer_quiz' | 'general_quiz';
  category_key: string;
}

export function SimulatorsPage() {
  const { user } = useAuth();
  const { canView, canCreate, canEdit, loading: permissionsLoading } = usePermissions();
  const [mainTab, setMainTab] = useState<MainTab>('quizzes');
  const [subRoles, setSubRoles] = useState<SubRole[]>([]);
  const [activeSubRoleKey, setActiveSubRoleKey] = useState<string>('');
  const [activeValidationSubRoleKey, setActiveValidationSubRoleKey] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [pendingValidationCount, setPendingValidationCount] = useState(0);

  // Users who can create quizzes see the management view, others see the participant view
  const isManagementView = canCreate('simulators');
  const canValidate = canEdit('simulators');

  useEffect(() => {
    loadSubRoles();
  }, []);

  useEffect(() => {
    if (canValidate) {
      loadPendingValidationCount();
      const interval = setInterval(loadPendingValidationCount, 30000);
      return () => clearInterval(interval);
    }
  }, [canValidate]);

  const loadSubRoles = async () => {
    try {
      const { data, error } = await supabase
        .from('sub_roles')
        .select('*')
        .order('display_order');

      if (error) throw error;

      setSubRoles(data || []);

      // Set initial active tab
      if (data && data.length > 0) {
        if (!isManagementView && user?.sub_role_id) {
          // For participants, set their own sub role as active
          const userSubRole = data.find(sr => sr.id === user.sub_role_id);
          if (userSubRole) {
            setActiveSubRoleKey(userSubRole.category_key);
          } else {
            setActiveSubRoleKey(data[0].category_key);
          }
        } else {
          // For managers/formateurs, default to first sub role
          setActiveSubRoleKey(data[0].category_key);
        }
        setActiveValidationSubRoleKey(data[0].category_key);
      }
    } catch (error) {
      console.error('Error loading sub roles:', error);
    } finally {
      setLoading(false);
    }
  };

  const loadPendingValidationCount = async () => {
    try {
      const [newQuizzes, oldQuizzes] = await Promise.all([
        supabase
          .from('quiz_validation_queue')
          .select('id', { count: 'exact', head: true }),
        supabase
          .from('simulator_quiz_attempts')
          .select('id', { count: 'exact', head: true })
          .eq('status', 'pending_validation')
      ]);

      const total = (newQuizzes.count || 0) + (oldQuizzes.count || 0);
      setPendingValidationCount(total);
    } catch (error) {
      console.error('Error loading pending validation count:', error);
    }
  };

  const activeSubRole = subRoles.find(sr => sr.category_key === activeSubRoleKey);

  if (permissionsLoading || loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-black"></div>
      </div>
    );
  }

  if (!canView('simulators')) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-center">
          <ClipboardCheck className="w-16 h-16 text-gray-400 mx-auto mb-4" />
          <h2 className="text-2xl font-bold text-gray-900 mb-2">Accès refusé</h2>
          <p className="text-gray-600">Vous n'avez pas la permission d'accéder à cette page.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-gray-900">Simulateurs & Quizzes</h1>
        <p className="text-gray-600 mt-1">
          {isManagementView
            ? 'Gérez les quizzes et validez les soumissions'
            : 'Complétez vos quizzes pour progresser'}
        </p>
      </div>

      <div className="bg-white rounded-lg shadow">
        <div className="border-b border-gray-200">
          <div className="flex">
            <button
              onClick={() => setMainTab('quizzes')}
              className={`flex-1 flex items-center justify-center gap-2 px-6 py-4 font-medium border-b-3 transition-all ${
                mainTab === 'quizzes'
                  ? 'border-black text-black bg-gray-50'
                  : 'border-transparent text-gray-600 hover:text-gray-900 hover:bg-gray-50'
              }`}
            >
              <ClipboardCheck className="w-5 h-5" />
              Quizzes
            </button>
            {canValidate && (
              <button
                onClick={() => setMainTab('validation')}
                className={`flex-1 flex items-center justify-center gap-2 px-6 py-4 font-medium border-b-3 transition-all ${
                  mainTab === 'validation'
                    ? 'border-black text-black bg-gray-50'
                    : 'border-transparent text-gray-600 hover:text-gray-900 hover:bg-gray-50'
                }`}
              >
                <CheckSquare className="w-5 h-5" />
                Validation
                {pendingValidationCount > 0 && (
                  <span className="relative -top-1 w-4 h-4 bg-black text-white text-[10px] font-bold rounded-full flex items-center justify-center ml-0.5">
                    !
                  </span>
                )}
              </button>
            )}
          </div>
        </div>

        <div className="p-6">
          {mainTab === 'quizzes' && (
            <div className="space-y-6">
              {subRoles.length === 0 ? (
                <div className="text-center py-12">
                  <p className="text-gray-500">
                    Aucun sous-rôle configuré. Veuillez créer des sous-rôles dans la gestion des utilisateurs.
                  </p>
                </div>
              ) : (
                <>
                  {isManagementView && (
                    <div className="border-b border-gray-200">
                      <div className="flex gap-4 flex-wrap">
                        {subRoles.map((subRole) => (
                          <button
                            key={subRole.id}
                            onClick={() => setActiveSubRoleKey(subRole.category_key)}
                            className={`px-4 py-2 font-medium border-b-2 transition-all rounded-t-lg ${
                              activeSubRoleKey === subRole.category_key
                                ? 'border-black text-black bg-black text-white'
                                : 'border-transparent text-gray-600 hover:text-gray-900 hover:bg-gray-100'
                            }`}
                          >
                            {subRole.display_name}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  <div className="mt-6">
                    {activeSubRole && (
                      <>
                        {activeSubRole.quiz_type === 'closer_quiz' ? (
                          isManagementView ? (
                            <CloserQuizManagement subRole={activeSubRole} />
                          ) : (
                            <CloserSimulator subRole={activeSubRole} />
                          )
                        ) : (
                          <GeneralQuizTab
                            subRole={activeSubRole}
                            title={`Quizzes ${activeSubRole.display_name}`}
                            description={`Gérez les quizzes pour les ${activeSubRole.display_name}s`}
                            isManagementView={isManagementView}
                          />
                        )}
                      </>
                    )}
                  </div>
                </>
              )}
            </div>
          )}

          {mainTab === 'validation' && (
            <div className="space-y-6">
              {subRoles.length === 0 ? (
                <div className="text-center py-12">
                  <p className="text-gray-500">
                    Aucun sous-rôle configuré. Veuillez créer des sous-rôles dans la gestion des utilisateurs.
                  </p>
                </div>
              ) : (
                <>
                  <div className="border-b border-gray-200">
                    <div className="flex gap-4 flex-wrap">
                      {subRoles.map((subRole) => (
                        <button
                          key={subRole.id}
                          onClick={() => setActiveValidationSubRoleKey(subRole.category_key)}
                          className={`px-4 py-2 font-medium border-b-2 transition-all rounded-t-lg ${
                            activeValidationSubRoleKey === subRole.category_key
                              ? 'border-black text-black bg-black text-white'
                              : 'border-transparent text-gray-600 hover:text-gray-900 hover:bg-gray-100'
                          }`}
                        >
                          {subRole.display_name}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="mt-6">
                    <ValidationTab categoryKey={activeValidationSubRoleKey} />
                  </div>
                </>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
