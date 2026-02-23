import { AlertTriangle, X } from 'lucide-react';

interface BlacklistWarningModalProps {
  firstName: string;
  lastName: string;
  reason?: string;
  onConfirm: () => void;
  onCancel: () => void;
}

export function BlacklistWarningModal({
  firstName,
  lastName,
  reason,
  onConfirm,
  onCancel
}: BlacklistWarningModalProps) {
  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-[60]">
      <div className="bg-white rounded-lg shadow-xl max-w-md w-full">
        <div className="flex items-start gap-4 p-6 border-b border-gray-200">
          <div className="flex-shrink-0 w-12 h-12 rounded-full bg-red-100 flex items-center justify-center">
            <AlertTriangle className="w-6 h-6 text-red-600" />
          </div>
          <div className="flex-1">
            <h2 className="text-xl font-semibold text-gray-900">
              Personne en Liste Noire
            </h2>
          </div>
          <button
            onClick={onCancel}
            className="text-gray-400 hover:text-gray-600 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-4">
          <div className="bg-red-50 border border-red-200 rounded-lg p-4">
            <p className="text-sm font-medium text-red-900 mb-2">
              <span className="font-semibold">{firstName} {lastName}</span> est actuellement dans la liste noire.
            </p>
            {reason && (
              <div className="mt-3 pt-3 border-t border-red-200">
                <p className="text-xs font-medium text-red-800 mb-1">Raison:</p>
                <p className="text-sm text-red-700">{reason}</p>
              </div>
            )}
          </div>

          <p className="text-sm text-gray-600">
            Cette personne a été ajoutée à la liste noire et ne devrait normalement pas être recrutée.
          </p>

          <p className="text-sm font-medium text-gray-900">
            Voulez-vous vraiment continuer?
          </p>
        </div>

        <div className="flex items-center justify-end gap-3 p-6 bg-gray-50 rounded-b-lg">
          <button
            onClick={onCancel}
            className="px-4 py-2 text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors"
          >
            Annuler
          </button>
          <button
            onClick={onConfirm}
            className="px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors"
          >
            Continuer quand même
          </button>
        </div>
      </div>
    </div>
  );
}
