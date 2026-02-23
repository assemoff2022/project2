import { X, Eye } from 'lucide-react';

interface ViewCMResponseModalProps {
  taskTitle: string;
  postContent: any;
  submittedAt: string;
  onClose: () => void;
}

export function ViewCMResponseModal({
  taskTitle,
  postContent,
  submittedAt,
  onClose,
}: ViewCMResponseModalProps) {
  const renderFormattedText = (text: string) => {
    let formatted = text;
    formatted = formatted.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>');
    formatted = formatted.replace(/_(.*?)_/g, '<em>$1</em>');
    formatted = formatted.replace(/\[(.*?)\]\((.*?)\)/g, '<a href="$2" class="text-blue-500 hover:underline" target="_blank">$1</a>');
    return <span dangerouslySetInnerHTML={{ __html: formatted }} />;
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-lg max-w-2xl w-full max-h-[90vh] overflow-hidden flex flex-col">
        <div className="p-6 border-b border-gray-200 flex items-center justify-between">
          <div>
            <h2 className="text-2xl font-bold text-gray-900">Votre Réponse</h2>
            <p className="text-sm text-gray-500 mt-1">{taskTitle}</p>
          </div>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600 transition-colors">
            <X className="w-6 h-6" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4">
            <p className="text-sm text-yellow-800">
              <strong>En attente de validation</strong> - Votre réponse est en cours de révision par votre formateur.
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

          <div className="bg-white border-2 border-gray-200 rounded-xl overflow-hidden">
            <div className="bg-[#517DA2] px-4 py-3">
              <h3 className="text-white font-semibold flex items-center gap-2">
                <Eye className="w-5 h-5" />
                Aperçu de votre post
              </h3>
            </div>

            <div className="p-6">
              {postContent.text && (
                <div className="text-gray-900 text-[15px] leading-relaxed whitespace-pre-wrap">
                  {postContent.formattedText ? (
                    renderFormattedText(postContent.formattedText)
                  ) : (
                    postContent.text
                  )}
                </div>
              )}

              {!postContent.text && (
                <p className="text-gray-500 text-sm italic">Aucun contenu disponible</p>
              )}
            </div>
          </div>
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
