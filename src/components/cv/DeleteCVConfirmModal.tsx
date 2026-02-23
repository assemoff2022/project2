import { useState } from 'react';
import { X, Archive, Ban, Trash2, AlertTriangle } from 'lucide-react';

interface DeleteCVConfirmModalProps {
  cvName: string;
  onClose: () => void;
  onArchive: (reason: string) => void;
  onBlacklist: (reason: string) => void;
  onPermanentDelete: () => void;
}

export function DeleteCVConfirmModal({
  cvName,
  onClose,
  onArchive,
  onBlacklist,
  onPermanentDelete
}: DeleteCVConfirmModalProps) {
  const [selectedAction, setSelectedAction] = useState<'archive' | 'blacklist' | 'delete' | null>(null);
  const [reason, setReason] = useState('');

  const handleConfirm = () => {
    if (selectedAction === 'archive') {
      onArchive(reason);
    } else if (selectedAction === 'blacklist') {
      onBlacklist(reason);
    } else if (selectedAction === 'delete') {
      onPermanentDelete();
    }
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-lg shadow-xl max-w-2xl w-full">
        <div className="flex items-center justify-between p-6 border-b border-gray-200">
          <div className="flex items-center gap-3">
            <AlertTriangle className="w-6 h-6 text-orange-600" />
            <h2 className="text-xl font-semibold text-gray-900">
              Que souhaitez-vous faire avec ce CV ?
            </h2>
          </div>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 transition-colors"
          >
            <X className="w-6 h-6" />
          </button>
        </div>

        <div className="p-6">
          <p className="text-gray-700 mb-6">
            CV: <strong>{cvName}</strong>
          </p>

          <div className="space-y-3 mb-6">
            <button
              onClick={() => setSelectedAction('archive')}
              className={`w-full flex items-center gap-4 p-4 rounded-lg border-2 transition-all ${
                selectedAction === 'archive'
                  ? 'border-blue-500 bg-blue-50'
                  : 'border-gray-200 hover:border-gray-400 hover:bg-gray-100'
              }`}
            >
              <Archive className="w-6 h-6 text-black flex-shrink-0" />
              <h3 className="font-semibold text-gray-900">Archiver</h3>
            </button>

            <button
              onClick={() => setSelectedAction('blacklist')}
              className={`w-full flex items-center gap-4 p-4 rounded-lg border-2 transition-all ${
                selectedAction === 'blacklist'
                  ? 'border-red-500 bg-red-50'
                  : 'border-gray-200 hover:border-red-300 hover:bg-red-50'
              }`}
            >
              <Ban className="w-6 h-6 text-red-600 flex-shrink-0" />
              <h3 className="font-semibold text-gray-900">Liste noire</h3>
            </button>

            <button
              onClick={() => setSelectedAction('delete')}
              className={`w-full flex items-center gap-4 p-4 rounded-lg border-2 transition-all ${
                selectedAction === 'delete'
                  ? 'border-red-600 bg-red-50'
                  : 'border-gray-200 hover:border-red-400 hover:bg-red-50'
              }`}
            >
              <Trash2 className="w-6 h-6 text-red-700 flex-shrink-0" />
              <h3 className="font-semibold text-gray-900">Supprimer définitivement</h3>
            </button>
          </div>

          {(selectedAction === 'archive' || selectedAction === 'blacklist') && (
            <div className="mb-6">
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Raison {selectedAction === 'archive' ? '(optionnelle)' : '(recommandée)'}
              </label>
              <textarea
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                rows={3}
                placeholder={
                  selectedAction === 'archive'
                    ? 'Ex: Profil ne correspond pas aux critères actuels'
                    : 'Ex: Comportement inapproprié lors de l\'entretien'
                }
                className="w-full border border-gray-300 rounded-lg px-4 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
          )}

          <div className="flex gap-3">
            <button
              onClick={onClose}
              className="flex-1 px-4 py-2 bg-gray-200 text-gray-700 rounded-lg hover:bg-gray-300 transition-colors"
            >
              Annuler
            </button>
            <button
              onClick={handleConfirm}
              disabled={!selectedAction}
              className={`flex-1 px-4 py-2 rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed ${
                selectedAction === 'delete'
                  ? 'bg-red-600 text-white hover:bg-red-700'
                  : selectedAction === 'blacklist'
                  ? 'bg-red-500 text-white hover:bg-red-600'
                  : 'bg-black text-white hover:bg-gray-800'
              }`}
            >
              {selectedAction === 'delete' && 'Supprimer définitivement'}
              {selectedAction === 'blacklist' && 'Ajouter à la liste noire'}
              {selectedAction === 'archive' && 'Archiver'}
              {!selectedAction && 'Choisir une action'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
