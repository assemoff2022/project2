import { X } from 'lucide-react';

interface DeleteQuizConfirmModalProps {
  onConfirm: () => void;
  onCancel: () => void;
  quizTitle?: string;
}

export function DeleteQuizConfirmModal({ onConfirm, onCancel, quizTitle }: DeleteQuizConfirmModalProps) {
  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
      <div className="bg-white rounded-lg max-w-md w-full p-6">
        <div className="flex items-start justify-between mb-4">
          <h2 className="text-xl font-bold text-gray-900">Confirmer la suppression</h2>
          <button
            onClick={onCancel}
            className="text-gray-400 hover:text-gray-600 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <p className="text-gray-600 mb-6">
          {quizTitle ? (
            <>
              Êtes-vous sûr de vouloir supprimer le quiz <strong>"{quizTitle}"</strong> ? Cette action est irréversible.
            </>
          ) : (
            "Êtes-vous sûr de vouloir supprimer ce quiz ? Cette action est irréversible."
          )}
        </p>

        <div className="flex gap-3 justify-end">
          <button
            onClick={onCancel}
            className="px-4 py-2 text-gray-700 bg-gray-100 hover:bg-gray-200 rounded-lg transition-colors font-medium"
          >
            Annuler
          </button>
          <button
            onClick={onConfirm}
            className="px-4 py-2 text-white bg-red-600 hover:bg-red-700 rounded-lg transition-colors font-medium"
          >
            Supprimer
          </button>
        </div>
      </div>
    </div>
  );
}
