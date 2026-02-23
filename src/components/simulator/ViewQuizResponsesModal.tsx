import { X, CheckCircle, XCircle, HelpCircle } from 'lucide-react';

interface QuizResponse {
  question_text: string;
  response_text: string;
  question_type: string;
  order_index: number;
}

interface ViewQuizResponsesModalProps {
  quizTitle: string;
  responses: QuizResponse[];
  submittedAt: string;
  onClose: () => void;
}

export function ViewQuizResponsesModal({
  quizTitle,
  responses,
  submittedAt,
  onClose,
}: ViewQuizResponsesModalProps) {
  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-lg max-w-3xl w-full max-h-[90vh] overflow-hidden flex flex-col">
        <div className="p-6 border-b border-gray-200 flex items-center justify-between">
          <div>
            <h2 className="text-2xl font-bold text-gray-900">Vos Réponses</h2>
            <p className="text-sm text-gray-500 mt-1">{quizTitle}</p>
          </div>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600 transition-colors">
            <X className="w-6 h-6" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4">
            <p className="text-sm text-yellow-800">
              <strong>En attente de validation</strong> - Vos réponses sont en cours de révision par votre formateur.
            </p>
            <p className="text-xs text-yellow-600 mt-1">
              Soumis le {new Date(submittedAt).toLocaleDateString('fr-FR', {
                day: 'numeric',
                month: 'long',
                year: 'numeric',
                hour: '2-digit',
                minute: '2-digit'
              })}
            </p>
          </div>

          {responses.length === 0 ? (
            <div className="text-center py-12 text-gray-500">
              <HelpCircle className="w-12 h-12 mx-auto mb-3 text-gray-400" />
              <p>Aucune réponse enregistrée</p>
            </div>
          ) : (
            <div className="space-y-4">
              {responses.map((response, index) => (
                <div
                  key={index}
                  className="bg-white border-2 border-gray-200 rounded-xl p-5"
                >
                  <div className="flex items-start gap-3 mb-3">
                    <span className="flex-shrink-0 w-8 h-8 bg-blue-100 text-blue-600 rounded-full flex items-center justify-center font-bold text-sm">
                      {response.order_index}
                    </span>
                    <div className="flex-1">
                      <p className="text-gray-900 font-medium leading-relaxed">
                        {response.question_text}
                      </p>
                      <span className="inline-block mt-2 px-2 py-1 text-xs font-medium bg-gray-100 text-gray-600 rounded">
                        {response.question_type === 'text' ? 'Texte libre' :
                         response.question_type === 'multiple_choice' ? 'Choix multiple' :
                         response.question_type}
                      </span>
                    </div>
                  </div>
                  {response.response_text === '[Pas de réponse - Temps écoulé]' ? (
                    <div className="ml-11 mt-3 p-4 bg-red-50 border-l-4 border-red-400 rounded-r-lg">
                      <p className="text-sm font-semibold text-red-900 mb-1">Votre réponse:</p>
                      <p className="text-sm text-red-700 italic">
                        ⏰ Aucune réponse - Le temps imparti est écoulé
                      </p>
                    </div>
                  ) : (
                    <div className="ml-11 mt-3 p-4 bg-blue-50 border-l-4 border-blue-400 rounded-r-lg">
                      <p className="text-sm font-semibold text-blue-900 mb-1">Votre réponse:</p>
                      <p className="text-sm text-blue-800 whitespace-pre-wrap">
                        {response.response_text || <em className="text-gray-500">Pas de réponse</em>}
                      </p>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="p-6 border-t border-gray-200 flex justify-end">
          <button
            onClick={onClose}
            className="px-6 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
          >
            Fermer
          </button>
        </div>
      </div>
    </div>
  );
}
