import { useState, useEffect, useRef } from 'react';
import { MoreVertical, Check, CheckCheck, Send } from 'lucide-react';

interface Message {
  id: string;
  type: 'incoming' | 'outgoing' | 'system';
  text: string;
  timestamp: Date;
  isRead?: boolean;
}

interface QuizQuestion {
  id: string;
  question_text: string;
  question_type: string;
  options?: string[];
  hints: string | null;
  points: number;
  timer_seconds: number;
  order_index: number;
}

interface TelegramQuizInterfaceProps {
  quizTitle: string;
  questions: QuizQuestion[];
  timeRemaining: number | null;
  onBack: () => void;
  onSubmitResponse: (questionId: string, response: string) => void;
  onQuestionAdvance: () => void;
  onComplete: () => void;
  currentQuestionIndex: number;
}

export function TelegramQuizInterface({
  quizTitle,
  questions,
  timeRemaining,
  onBack,
  onSubmitResponse,
  onQuestionAdvance,
  onComplete,
  currentQuestionIndex,
}: TelegramQuizInterfaceProps) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [inputText, setInputText] = useState('');
  const [selectedOption, setSelectedOption] = useState<string | null>(null);
  const [questionTimeRemaining, setQuestionTimeRemaining] = useState<number | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const displayedQuestionsRef = useRef<Set<number>>(new Set());

  useEffect(() => {
    const welcomeMessages: Message[] = [
      {
        id: 'welcome',
        type: 'system',
        text: `Quiz: ${quizTitle}`,
        timestamp: new Date(),
      },
    ];
    setMessages(welcomeMessages);
  }, [quizTitle]);

  useEffect(() => {
    if (questions[currentQuestionIndex] && !displayedQuestionsRef.current.has(currentQuestionIndex)) {
      displayedQuestionsRef.current.add(currentQuestionIndex);

      setTimeout(() => {
        addQuestionMessage(questions[currentQuestionIndex]);
        setQuestionTimeRemaining(questions[currentQuestionIndex].timer_seconds);
      }, currentQuestionIndex === 0 ? 500 : 800);
    }
  }, [currentQuestionIndex, questions]);

  useEffect(() => {
    if (questionTimeRemaining !== null && questionTimeRemaining > 0) {
      const timer = setTimeout(() => {
        setQuestionTimeRemaining(questionTimeRemaining - 1);
      }, 1000);
      return () => clearTimeout(timer);
    } else if (questionTimeRemaining === 0) {
      handleTimeUp();
    }
  }, [questionTimeRemaining]);

  const handleTimeUp = () => {
    const currentQuestion = questions[currentQuestionIndex];
    if (!currentQuestion) return;

    const systemMessage: Message = {
      id: `timeout-${Date.now()}`,
      type: 'system',
      text: '⏰ Temps écoulé pour cette question',
      timestamp: new Date(),
    };
    setMessages(prev => [...prev, systemMessage]);

    onSubmitResponse(currentQuestion.id, '[Pas de réponse - Temps écoulé]');
    setQuestionTimeRemaining(null);

    setTimeout(() => {
      if (currentQuestionIndex < questions.length - 1) {
        onQuestionAdvance();
      } else {
        onComplete();
      }
    }, 1500);
  };

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const addQuestionMessage = (question: QuizQuestion) => {
    const questionMessage: Message = {
      id: `q-${question.id}`,
      type: 'incoming',
      text: question.question_text,
      timestamp: new Date(),
      isRead: true,
    };
    setMessages(prev => [...prev, questionMessage]);

    if (question.hints) {
      setTimeout(() => {
        const hintMessage: Message = {
          id: `hint-${question.id}`,
          type: 'system',
          text: `💡 Astuce: ${question.hints}`,
          timestamp: new Date(),
        };
        setMessages(prev => [...prev, hintMessage]);
      }, 1000);
    }
  };

  const handleSendMessage = () => {
    if (!inputText.trim()) return;

    const currentQuestion = questions[currentQuestionIndex];
    if (!currentQuestion) return;

    const userMessage: Message = {
      id: `u-${Date.now()}`,
      type: 'outgoing',
      text: inputText,
      timestamp: new Date(),
      isRead: true,
    };

    setMessages(prev => [...prev, userMessage]);
    onSubmitResponse(currentQuestion.id, inputText);
    setInputText('');
    setSelectedOption(null);
    setQuestionTimeRemaining(null);

    if (currentQuestionIndex < questions.length - 1) {
      setTimeout(() => {
        onQuestionAdvance();
      }, 300);
    } else {
      setTimeout(() => {
        const completionMessage: Message = {
          id: 'complete',
          type: 'system',
          text: '✅ Quiz terminé ! Vos réponses sont envoyées pour validation.',
          timestamp: new Date(),
        };
        setMessages(prev => [...prev, completionMessage]);
        onComplete();
      }, 1000);
    }
  };

  const handleOptionSelect = (option: string) => {
    setSelectedOption(option);
    setInputText(option);
  };

  const formatTime = (seconds: number | null) => {
    if (seconds === null) return '';
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const formatTimestamp = (date: Date) => {
    return date.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
  };

  const currentQuestion = questions[currentQuestionIndex];
  const hasOptions = currentQuestion?.question_type === 'multiple_choice';

  return (
    <div className="flex items-center justify-center min-h-screen bg-gradient-to-br from-gray-100 to-gray-200 p-4">
      <div className="w-full max-w-[375px] h-[580px] sm:max-w-[390px] sm:h-[700px] bg-white rounded-3xl shadow-2xl overflow-hidden flex flex-col relative telegram-phone-container">
        <div className="absolute inset-0 rounded-3xl border-[12px] border-gray-800 pointer-events-none z-50 phone-frame"></div>

        <div className="flex flex-col h-full bg-[#0E1621]">
          <div className="bg-[#17212B] px-4 py-3 flex items-center justify-between shadow-lg">
            <div className="flex items-center gap-3 flex-1">
              <div className="flex items-center gap-3 flex-1">
                <div className="w-10 h-10 rounded-full bg-gradient-to-br from-[#2AABEE] to-[#229ED9] flex items-center justify-center text-white font-semibold text-sm">
                  Q
                </div>
                <div className="flex-1 min-w-0">
                  <h3 className="text-white font-medium text-sm truncate">{quizTitle}</h3>
                  <p className="text-[#8A96A3] text-xs">
                    Question {currentQuestionIndex + 1}/{questions.length}
                  </p>
                </div>
              </div>
            </div>
            <div className="flex items-center gap-3">
              {questionTimeRemaining !== null && (
                <div className={`text-sm font-bold px-3 py-1.5 rounded-lg ${
                  questionTimeRemaining < 10 ? 'bg-red-500/30 text-red-300 animate-pulse' :
                  questionTimeRemaining < 30 ? 'bg-orange-500/30 text-orange-300' :
                  'bg-[#2AABEE]/30 text-[#2AABEE]'
                }`}>
                  {questionTimeRemaining}s
                </div>
              )}
              <button className="text-[#8A96A3] hover:text-white transition-colors">
                <MoreVertical className="w-5 h-5" />
              </button>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto px-4 py-4 space-y-2 bg-[#0E1621]">
            {messages.map((message, index) => (
              <div
                key={message.id}
                className={`flex ${message.type === 'outgoing' ? 'justify-end' : 'justify-start'} animate-fadeIn`}
              >
                {message.type === 'system' ? (
                  <div className="max-w-[85%] mx-auto">
                    <div className="bg-[#182533]/60 backdrop-blur-sm text-[#8A96A3] text-xs px-4 py-2 rounded-2xl text-center">
                      {message.text}
                    </div>
                  </div>
                ) : message.type === 'incoming' ? (
                  <div className="max-w-[85%]">
                    <div className="bg-[#182533] text-white px-4 py-2.5 rounded-2xl rounded-tl-sm shadow-lg">
                      <p className="text-sm leading-relaxed whitespace-pre-wrap">{message.text}</p>
                      <div className="flex items-center justify-end gap-1 mt-1">
                        <span className="text-[#8A96A3] text-[10px]">
                          {formatTimestamp(message.timestamp)}
                        </span>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="max-w-[85%]">
                    <div className="bg-[#2B5278] text-white px-4 py-2.5 rounded-2xl rounded-tr-sm shadow-lg">
                      <p className="text-sm leading-relaxed whitespace-pre-wrap">{message.text}</p>
                      <div className="flex items-center justify-end gap-1 mt-1">
                        <span className="text-[#8EC1E8] text-[10px]">
                          {formatTimestamp(message.timestamp)}
                        </span>
                        {message.isRead ? (
                          <CheckCheck className="w-3.5 h-3.5 text-[#8EC1E8]" />
                        ) : (
                          <Check className="w-3.5 h-3.5 text-[#8EC1E8]" />
                        )}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            ))}
            <div ref={messagesEndRef} />
          </div>

          {hasOptions && currentQuestion.options && (
            <div className="px-4 pb-2 space-y-2">
              {currentQuestion.options.map((option, index) => (
                <button
                  key={index}
                  onClick={() => handleOptionSelect(option)}
                  className={`w-full text-left px-4 py-3 rounded-xl transition-all ${
                    selectedOption === option
                      ? 'bg-[#2AABEE] text-white shadow-lg scale-[0.98]'
                      : 'bg-[#182533] text-white hover:bg-[#1F2C3B]'
                  }`}
                >
                  <span className="text-sm font-medium">{option}</span>
                </button>
              ))}
            </div>
          )}

          <div className="bg-[#17212B] px-4 py-3 border-t border-[#0E1621]">
            <div className="flex items-center gap-2">
              <div className="flex-1 bg-[#0E1621] rounded-full px-4 py-2.5 flex items-center">
                <input
                  ref={inputRef}
                  type="text"
                  value={inputText}
                  onChange={(e) => setInputText(e.target.value)}
                  onKeyPress={(e) => e.key === 'Enter' && handleSendMessage()}
                  placeholder="Votre réponse..."
                  className="flex-1 bg-transparent text-white text-sm outline-none placeholder-[#8A96A3]"
                />
              </div>
              <button
                onClick={handleSendMessage}
                disabled={!inputText.trim()}
                className={`w-11 h-11 rounded-full flex items-center justify-center transition-all ${
                  inputText.trim()
                    ? 'bg-[#2AABEE] hover:bg-[#229ED9] scale-100'
                    : 'bg-[#182533] scale-95 opacity-50'
                }`}
              >
                <Send className="w-5 h-5 text-white" />
              </button>
            </div>
          </div>
        </div>
      </div>

      <style>{`
        @keyframes fadeIn {
          from {
            opacity: 0;
            transform: translateY(10px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }
        .animate-fadeIn {
          animation: fadeIn 0.3s ease-out;
        }

        @media (max-width: 640px) {
          .telegram-phone-container {
            max-width: 100% !important;
            height: 100vh !important;
            border-radius: 0 !important;
          }
          .phone-frame {
            display: none !important;
          }
        }

        @media (min-width: 641px) and (max-width: 1024px) {
          .telegram-phone-container {
            max-width: 360px !important;
            height: 640px !important;
          }
        }
      `}</style>
    </div>
  );
}
