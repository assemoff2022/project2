import { useAuth } from '../contexts/AuthContext';
import {
  Users,
  GraduationCap,
  Briefcase,
  TrendingUp,
  Clock,
  CheckCircle,
  XCircle,
  AlertCircle
} from 'lucide-react';

export function DashboardPage() {
  const { user } = useAuth();

  const isStaff = ['Admin', 'Manager', 'Formateur'].includes(user?.role_system || '');

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-gray-900">Tableau de bord</h1>
        <p className="text-gray-600 mt-1">
          Vue d'ensemble de votre activité
        </p>
      </div>

      {isStaff ? (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            <div className="bg-white rounded-lg shadow p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-gray-600">Candidats</p>
                  <p className="text-3xl font-bold text-gray-900 mt-2">24</p>
                  <p className="text-xs text-green-600 mt-1">+3 cette semaine</p>
                </div>
                <div className="w-12 h-12 bg-gray-100 rounded-lg flex items-center justify-center">
                  <Users className="w-6 h-6 text-black" />
                </div>
              </div>
            </div>

            <div className="bg-white rounded-lg shadow p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-gray-600">En formation</p>
                  <p className="text-3xl font-bold text-gray-900 mt-2">12</p>
                  <p className="text-xs text-black mt-1">50% du total</p>
                </div>
                <div className="w-12 h-12 bg-green-100 rounded-lg flex items-center justify-center">
                  <GraduationCap className="w-6 h-6 text-green-600" />
                </div>
              </div>
            </div>

            <div className="bg-white rounded-lg shadow p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-gray-600">Recrutés</p>
                  <p className="text-3xl font-bold text-gray-900 mt-2">8</p>
                  <p className="text-xs text-green-600 mt-1">+2 ce mois</p>
                </div>
                <div className="w-12 h-12 bg-orange-100 rounded-lg flex items-center justify-center">
                  <Briefcase className="w-6 h-6 text-orange-600" />
                </div>
              </div>
            </div>

            <div className="bg-white rounded-lg shadow p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-gray-600">Taux réussite</p>
                  <p className="text-3xl font-bold text-gray-900 mt-2">75%</p>
                  <p className="text-xs text-green-600 mt-1">+5% vs mois dernier</p>
                </div>
                <div className="w-12 h-12 bg-green-100 rounded-lg flex items-center justify-center">
                  <TrendingUp className="w-6 h-6 text-green-600" />
                </div>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white rounded-lg shadow">
              <div className="p-6 border-b border-gray-200">
                <h3 className="text-lg font-semibold text-gray-900">
                  Candidats par statut
                </h3>
              </div>
              <div className="p-6 space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 bg-yellow-100 rounded-lg flex items-center justify-center">
                      <Clock className="w-5 h-5 text-yellow-600" />
                    </div>
                    <div>
                      <p className="font-medium text-gray-900">À analyser</p>
                      <p className="text-sm text-gray-600">Nouveaux CV reçus</p>
                    </div>
                  </div>
                  <span className="text-2xl font-bold text-gray-900">5</span>
                </div>

                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 bg-blue-100 rounded-lg flex items-center justify-center">
                      <GraduationCap className="w-5 h-5 text-black" />
                    </div>
                    <div>
                      <p className="font-medium text-gray-900">En formation</p>
                      <p className="text-sm text-gray-600">Formation en cours</p>
                    </div>
                  </div>
                  <span className="text-2xl font-bold text-gray-900">12</span>
                </div>

                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 bg-green-100 rounded-lg flex items-center justify-center">
                      <CheckCircle className="w-5 h-5 text-green-600" />
                    </div>
                    <div>
                      <p className="font-medium text-gray-900">Recrutés</p>
                      <p className="text-sm text-gray-600">Affectés à un poste</p>
                    </div>
                  </div>
                  <span className="text-2xl font-bold text-gray-900">8</span>
                </div>

                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 bg-red-100 rounded-lg flex items-center justify-center">
                      <XCircle className="w-5 h-5 text-red-600" />
                    </div>
                    <div>
                      <p className="font-medium text-gray-900">Refusés</p>
                      <p className="text-sm text-gray-600">Non qualifiés</p>
                    </div>
                  </div>
                  <span className="text-2xl font-bold text-gray-900">4</span>
                </div>
              </div>
            </div>

            <div className="bg-white rounded-lg shadow">
              <div className="p-6 border-b border-gray-200">
                <h3 className="text-lg font-semibold text-gray-900">
                  Actions requises
                </h3>
              </div>
              <div className="p-6 space-y-3">
                <div className="flex items-start gap-3 p-3 bg-yellow-50 rounded-lg border border-yellow-200">
                  <AlertCircle className="w-5 h-5 text-yellow-600 flex-shrink-0 mt-0.5" />
                  <div>
                    <p className="font-medium text-gray-900">5 CV à analyser</p>
                    <p className="text-sm text-gray-600">Nouveaux candidats en attente</p>
                  </div>
                </div>

                <div className="flex items-start gap-3 p-3 bg-blue-50 rounded-lg border border-blue-200">
                  <AlertCircle className="w-5 h-5 text-black flex-shrink-0 mt-0.5" />
                  <div>
                    <p className="font-medium text-gray-900">3 évaluations en attente</p>
                    <p className="text-sm text-gray-600">Validations formateur requises</p>
                  </div>
                </div>

                <div className="flex items-start gap-3 p-3 bg-green-50 rounded-lg border border-green-200">
                  <CheckCircle className="w-5 h-5 text-green-600 flex-shrink-0 mt-0.5" />
                  <div>
                    <p className="font-medium text-gray-900">2 candidats prêts</p>
                    <p className="text-sm text-gray-600">Formation terminée, affectation possible</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="bg-white rounded-lg shadow p-6">
            <div className="flex items-center gap-4 mb-4">
              <div className="w-12 h-12 bg-blue-100 rounded-lg flex items-center justify-center">
                <GraduationCap className="w-6 h-6 text-black" />
              </div>
              <div>
                <h3 className="text-lg font-semibold text-gray-900">Mes formations</h3>
                <p className="text-sm text-gray-600">Progression et statut</p>
              </div>
            </div>
            <div className="space-y-3">
              <div className="flex items-center justify-between p-3 bg-blue-50 rounded-lg">
                <span className="font-medium text-gray-900">Formation Trading</span>
                <span className="text-sm text-black">En cours</span>
              </div>
              <div className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                <span className="font-medium text-gray-700">Formations complémentaires</span>
                <span className="text-sm text-gray-500">À venir</span>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-lg shadow p-6">
            <div className="flex items-center gap-4 mb-4">
              <div className="w-12 h-12 bg-green-100 rounded-lg flex items-center justify-center">
                <CheckCircle className="w-6 h-6 text-green-600" />
              </div>
              <div>
                <h3 className="text-lg font-semibold text-gray-900">Mon statut</h3>
                <p className="text-sm text-gray-600">État de votre candidature</p>
              </div>
            </div>
            <div className="space-y-2">
              <div className="flex justify-between">
                <span className="text-gray-600">Statut actuel:</span>
                <span className="font-medium text-black">En formation</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-600">Progression:</span>
                <span className="font-medium text-gray-900">25%</span>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
