import { BarChart3 } from 'lucide-react';

export function ReportsPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-gray-900">Rapports et statistiques</h1>
        <p className="text-gray-600 mt-1">
          Analyse et pilotage de l'activité
        </p>
      </div>

      <div className="bg-white rounded-lg shadow p-6">
        <div className="text-center py-12">
          <BarChart3 className="w-12 h-12 text-gray-400 mx-auto mb-4" />
          <h3 className="text-lg font-medium text-gray-900 mb-2">
            Rapports et KPI
          </h3>
          <p className="text-gray-600">
            Statistiques et analyses seront affichées ici
          </p>
        </div>
      </div>
    </div>
  );
}
