import { Mail, Phone, Calendar, Tag, Edit2, Trash2 } from 'lucide-react';
import { Candidate } from '../../types/candidate';
import { format } from 'date-fns';

interface CandidateCardProps {
  candidate: Candidate;
  onClick: () => void;
  onDelete?: () => void;
  trainingDate?: string;
}

export function CandidateCard({ candidate, onClick, onDelete, trainingDate }: CandidateCardProps) {
  const getStatusColor = (status: string) => {
    const colors: Record<string, string> = {
      'CV reçu': 'bg-gray-100 text-gray-700',
      'À analyser': 'bg-yellow-100 text-yellow-700',
      'À contacter': 'bg-orange-100 text-orange-700',
      'Contacté': 'bg-blue-100 text-blue-700',
      'Entretien prévu': 'bg-blue-100 text-blue-700',
      'Absent entretien': 'bg-red-100 text-red-700',
      'Entretien réalisé': 'bg-green-100 text-green-700',
      'Proposé pour formation': 'bg-green-100 text-green-700',
      'Niveau insuffisant': 'bg-orange-100 text-orange-700',
      'Refusé': 'bg-red-100 text-red-700',
      'Recruté': 'bg-green-100 text-green-700',
      'Actif': 'bg-green-100 text-green-700',
    };
    return colors[status] || 'bg-gray-100 text-gray-700';
  };

  const getSourceBadgeColor = (source: string) => {
    const colors: Record<string, string> = {
      Email: 'bg-green-100 text-green-700',
      WhatsApp: 'bg-green-100 text-green-700',
      Scan: 'bg-orange-100 text-orange-700',
      Interne: 'bg-blue-100 text-blue-700',
    };
    return colors[source] || 'bg-gray-100 text-gray-700';
  };

  const shouldShowStatus = (status: string) => {
    return status !== 'En formation' && status !== 'Proposé pour formation' && status !== 'Recruté';
  };

  const shouldShowSource = (source: string) => {
    return source !== 'Upload';
  };

  return (
    <div
      onClick={onClick}
      className="bg-white rounded-lg border border-gray-200 p-4 hover:shadow-md transition-shadow cursor-pointer"
    >
      <div className="flex items-start justify-between mb-3">
        <div>
          <h3 className="text-lg font-semibold text-gray-900">
            {candidate.first_name} {candidate.last_name}
          </h3>
          <div className="flex items-center gap-2 mt-1">
            {shouldShowStatus(candidate.status) && (
              <span className={`text-xs px-2 py-1 rounded-full ${getStatusColor(candidate.status)}`}>
                {candidate.status}
              </span>
            )}
            {shouldShowSource(candidate.source) && (
              <span className={`text-xs px-2 py-1 rounded-full ${getSourceBadgeColor(candidate.source)}`}>
                {candidate.source}
              </span>
            )}
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={(e) => {
              e.stopPropagation();
              onClick();
            }}
            className="p-2 text-gray-400 hover:text-black hover:bg-gray-100 rounded-lg transition-colors"
            title="Modifier"
          >
            <Edit2 className="w-4 h-4" />
          </button>
          {onDelete && (
            <button
              onClick={(e) => {
                e.stopPropagation();
                onDelete();
              }}
              className="p-2 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
              title="Supprimer"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      <div className="space-y-2">
        {candidate.email && (
          <div className="flex items-center gap-2 text-sm text-gray-600">
            <Mail className="w-4 h-4" />
            <span>{candidate.email}</span>
          </div>
        )}
        {candidate.phone && (
          <div className="flex items-center gap-2 text-sm text-gray-600">
            <Phone className="w-4 h-4" />
            <span>{candidate.phone}</span>
          </div>
        )}
        <div className="flex items-center gap-2 text-sm text-gray-600">
          <Calendar className="w-4 h-4" />
          <span>Ajouté le {format(new Date(candidate.created_at), 'dd/MM/yyyy')}</span>
        </div>
        {trainingDate && (
          <div className="flex items-center gap-2 text-sm text-green-700 bg-green-50 px-2 py-1 rounded">
            <Calendar className="w-4 h-4" />
            <span className="font-medium">Formation: {format(new Date(trainingDate), 'dd/MM/yyyy')}</span>
          </div>
        )}
      </div>

      {candidate.suggested_position && (
        <div className="mt-3 pt-3 border-t border-gray-200">
          <p className="text-sm text-gray-600">
            <span className="font-medium">Poste suggéré:</span> {candidate.suggested_position}
          </p>
        </div>
      )}

      {candidate.tags && candidate.tags.length > 0 && (
        <div className="mt-3 flex items-center gap-2 flex-wrap">
          <Tag className="w-4 h-4 text-gray-400" />
          {candidate.tags.map((tag, index) => (
            <span
              key={index}
              className="text-xs px-2 py-1 bg-gray-100 text-gray-700 rounded"
            >
              {tag}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
