import { useState, useRef, useEffect } from 'react';
import {
  ArrowLeft, Search, MoreVertical, Eye, ThumbsUp, MessageCircle,
  Send, Smile, Image as ImageIcon, Paperclip, Bold, Italic, Link as LinkIcon,
  X
} from 'lucide-react';

interface ChannelInfo {
  name: string;
  description: string;
  avatar?: string;
  subscriberCount: number;
}

interface Post {
  id: string;
  type: 'text' | 'image' | 'video' | 'file' | 'poll' | 'link_preview' | 'mixed';
  content: {
    text?: string;
    formattedText?: string;
    emojis?: string;
    imageUrl?: string;
    videoUrl?: string;
    fileUrl?: string;
    fileName?: string;
    linkUrl?: string;
    linkTitle?: string;
    linkDescription?: string;
    pollQuestion?: string;
    pollOptions?: string[];
  };
  timestamp: Date;
  viewCount: number;
  isPreview?: boolean;
}

interface TelegramChannelInterfaceProps {
  channelInfo: ChannelInfo;
  posts: Post[];
  taskInstructions: string;
  requiredElements: {
    text: boolean;
    emojis: boolean;
    formatting: boolean;
    images: boolean;
    link: boolean;
  };
  onBack: () => void;
  onSubmit: (postContent: any) => void;
  onSaveDraft: (postContent: any) => void;
}

const EMOJI_CATEGORIES = {
  recent: {
    label: '🕒',
    title: 'Récents',
    emojis: ['😊', '👍', '❤️', '🔥', '👏', '🎉', '✨', '💪']
  },
  smileys: {
    label: '😊',
    title: 'Smileys',
    emojis: ['😊', '😂', '😍', '😎', '🥳', '🤩', '😇', '🤗', '🙂', '😉', '😌', '😁', '😄', '😃', '😀', '🤣', '😅', '😆', '🥲', '😋', '😛', '😝', '😜', '🤪', '🤨', '🧐', '🤓', '😏', '😒', '😞', '😔', '😟', '😕']
  },
  gestures: {
    label: '👋',
    title: 'Gestes',
    emojis: ['👋', '🤚', '🖐️', '✋', '🖖', '👌', '🤌', '🤏', '✌️', '🤞', '🤟', '🤘', '🤙', '👈', '👉', '👆', '👇', '☝️', '👍', '👎', '✊', '👊', '🤛', '🤜', '👏', '🙌', '👐', '🤲', '🤝', '🙏', '💪', '🦾']
  },
  hearts: {
    label: '❤️',
    title: 'Cœurs',
    emojis: ['❤️', '🧡', '💛', '💚', '💙', '💜', '🖤', '🤍', '🤎', '💔', '❤️‍🔥', '❤️‍🩹', '❣️', '💕', '💞', '💓', '💗', '💖', '💘', '💝', '💟']
  },
  objects: {
    label: '💼',
    title: 'Objets',
    emojis: ['📱', '💻', '⌨️', '🖥️', '🖨️', '📧', '✉️', '📨', '📩', '📤', '📥', '📦', '📫', '📪', '📬', '📭', '📮', '🗳️', '✏️', '✒️', '🖊️', '🖋️', '📝', '💼', '📁', '📂', '🗂️', '📅', '📆', '📇', '📈', '📉', '📊', '📋']
  },
  symbols: {
    label: '🎯',
    title: 'Symboles',
    emojis: ['🔥', '⚡', '✨', '⭐', '🌟', '💫', '✅', '❌', '🚀', '🎯', '🏆', '🎓', '💡', '💯', '🔔', '🎁', '🎊', '🎉', '🌈', '☀️', '⛅', '🌤️', '🌥️', '☁️', '🌦️', '🌧️', '⛈️', '🌩️', '⚡', '🔥', '💧', '🌊']
  }
};

export function TelegramChannelInterface({
  channelInfo,
  posts,
  taskInstructions,
  requiredElements,
  onBack,
  onSubmit,
  onSaveDraft,
}: TelegramChannelInterfaceProps) {
  const [contentText, setContentText] = useState('');
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const [emojiCategory, setEmojiCategory] = useState<keyof typeof EMOJI_CATEGORIES>('recent');
  const [showFormatting, setShowFormatting] = useState(false);
  const [saving, setSaving] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [posts]);

  const formatText = (type: 'bold' | 'italic' | 'link') => {
    const textarea = textareaRef.current;
    if (!textarea) return;

    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    const selectedText = contentText.substring(start, end);

    if (!selectedText) {
      // No text selected, insert placeholder
      let formatted = '';
      switch (type) {
        case 'bold':
          formatted = '**texte en gras**';
          break;
        case 'italic':
          formatted = '_texte en italique_';
          break;
        case 'link':
          formatted = '[texte du lien](https://exemple.com)';
          break;
      }
      setContentText(contentText.substring(0, start) + formatted + contentText.substring(end));
    } else {
      // Format selected text
      let formatted = selectedText;
      switch (type) {
        case 'bold':
          formatted = `**${selectedText}**`;
          break;
        case 'italic':
          formatted = `_${selectedText}_`;
          break;
        case 'link':
          formatted = `[${selectedText}](https://exemple.com)`;
          break;
      }
      setContentText(contentText.substring(0, start) + formatted + contentText.substring(end));
    }
  };

  const addEmoji = (emoji: string) => {
    setContentText(contentText + emoji);
    textareaRef.current?.focus();
  };

  const renderFormattedText = (text: string) => {
    // Simple markdown-like formatting
    let formatted = text;

    // Bold: **text**
    formatted = formatted.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>');

    // Italic: _text_
    formatted = formatted.replace(/_(.*?)_/g, '<em>$1</em>');

    // Links: [text](url)
    formatted = formatted.replace(/\[(.*?)\]\((.*?)\)/g, '<a href="$2" class="text-blue-500 hover:underline" target="_blank">$1</a>');

    return <span dangerouslySetInnerHTML={{ __html: formatted }} />;
  };

  const handleSubmit = async () => {
    if (!contentText.trim()) {
      return;
    }

    const postContent = {
      text: contentText,
      formattedText: contentText,
    };

    setSaving(true);
    await onSubmit(postContent);
    setSaving(false);
  };

  const handleSaveDraft = async () => {
    const postContent = {
      text: contentText,
      formattedText: contentText,
    };

    setSaving(true);
    await onSaveDraft(postContent);
    setSaving(false);
  };

  const currentPost: Post | undefined = posts.find(p => p.isPreview);

  return (
    <div className="flex items-center justify-center min-h-screen bg-gradient-to-br from-gray-100 to-gray-200 p-4">
      <div className="w-full max-w-[375px] h-[667px] sm:max-w-[420px] sm:h-[844px] bg-white rounded-3xl shadow-2xl overflow-hidden flex flex-col relative telegram-phone-container">
        <div className="absolute inset-0 rounded-3xl border-[12px] border-gray-800 pointer-events-none z-50 phone-frame"></div>

        {/* Header */}
        <div className="bg-[#517DA2] px-4 py-3 flex items-center justify-between shadow-md">
          <button
            onClick={onBack}
            className="text-white hover:bg-white/10 rounded-full p-1 transition-colors"
          >
            <ArrowLeft className="w-6 h-6" />
          </button>

          <div className="flex-1 flex items-center gap-3 ml-3">
            <div className="w-10 h-10 bg-white/20 rounded-full flex items-center justify-center">
              <span className="text-white font-semibold text-sm">
                {channelInfo.name.substring(0, 2).toUpperCase()}
              </span>
            </div>
            <div className="flex-1">
              <h1 className="font-semibold text-white text-[15px] leading-tight">
                {channelInfo.name}
              </h1>
              <p className="text-white/80 text-xs">
                {channelInfo.subscriberCount.toLocaleString()} subscribers
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button className="text-white hover:bg-white/10 rounded-full p-1.5 transition-colors">
              <Search className="w-5 h-5" />
            </button>
            <button className="text-white hover:bg-white/10 rounded-full p-1.5 transition-colors">
              <MoreVertical className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Task Instructions Banner */}
        <div className="bg-blue-50 border-b border-blue-200 px-4 py-3">
          <p className="text-xs font-semibold text-blue-900 mb-1">📋 Tâche:</p>
          <p className="text-xs text-blue-800 leading-relaxed">{taskInstructions}</p>
        </div>

        {/* Channel Feed */}
        <div className="flex-1 overflow-y-auto bg-[#F5F5F5]">
          <div className="px-4 py-4 space-y-3">
            {posts.length === 0 ? (
              <div className="text-center py-12">
                <div className="w-16 h-16 bg-gray-200 rounded-full flex items-center justify-center mx-auto mb-4">
                  <Send className="w-8 h-8 text-gray-400" />
                </div>
                <p className="text-gray-500 text-sm">
                  Aucun post encore
                </p>
                <p className="text-gray-400 text-xs mt-1">
                  Créez votre premier post ci-dessous
                </p>
              </div>
            ) : (
              posts.map((post) => (
                <div
                  key={post.id}
                  className={`bg-white rounded-2xl shadow-sm overflow-hidden ${
                    post.isPreview ? 'border-2 border-blue-400' : ''
                  }`}
                >
                  {/* Post Header */}
                  <div className="px-4 pt-3 pb-2">
                    <div className="flex items-center gap-2 mb-3">
                      <div className="w-8 h-8 bg-blue-500 rounded-full flex items-center justify-center">
                        <span className="text-white font-semibold text-xs">
                          {channelInfo.name.substring(0, 2).toUpperCase()}
                        </span>
                      </div>
                      <div className="flex-1">
                        <span className="text-blue-600 font-medium text-sm">
                          {channelInfo.name}
                        </span>
                      </div>
                      {post.isPreview && (
                        <span className="text-xs bg-blue-100 text-blue-700 px-2 py-1 rounded-full font-medium">
                          Aperçu
                        </span>
                      )}
                    </div>

                    {/* Post Content */}
                    {post.content.text && (
                      <div className="text-gray-900 text-[15px] leading-relaxed mb-2 whitespace-pre-wrap">
                        {post.content.formattedText ? (
                          renderFormattedText(post.content.formattedText)
                        ) : (
                          post.content.text
                        )}
                      </div>
                    )}

                    {/* Post Footer */}
                    <div className="flex items-center justify-between mt-3 pt-2 border-t border-gray-100">
                      <div className="flex items-center gap-4 text-xs text-gray-500">
                        <span className="flex items-center gap-1">
                          <Eye className="w-4 h-4" />
                          {post.viewCount.toLocaleString()}
                        </span>
                        <span>
                          {post.timestamp.toLocaleTimeString('fr-FR', {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Reactions & Comments */}
                  {!post.isPreview && (
                    <div className="flex items-center gap-3 px-4 py-2.5 border-t border-gray-100 bg-gray-50">
                      <div className="flex items-center gap-1">
                        <button className="flex items-center gap-1 px-3 py-1.5 hover:bg-gray-200 rounded-full transition-colors">
                          <ThumbsUp className="w-4 h-4 text-gray-600" />
                          <span className="text-xs text-gray-700 font-medium">
                            {Math.floor(Math.random() * 50) + 10}
                          </span>
                        </button>
                      </div>
                      <button className="flex items-center gap-1.5 px-3 py-1.5 hover:bg-gray-200 rounded-full transition-colors">
                        <MessageCircle className="w-4 h-4 text-blue-600" />
                        <span className="text-xs text-blue-600 font-medium">
                          {Math.floor(Math.random() * 15) + 2} Comments
                        </span>
                      </button>
                    </div>
                  )}
                </div>
              ))
            )}
            <div ref={messagesEndRef} />
          </div>
        </div>

        {/* Input Area */}
        <div className="border-t border-gray-200 bg-white p-3 space-y-2">
          {/* Formatting Toolbar */}
          {requiredElements.formatting && (
            <div className="flex items-center gap-1 pb-2 border-b border-gray-100">
              <button
                onClick={() => formatText('bold')}
                className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
                title="Gras"
              >
                <Bold className="w-4 h-4 text-gray-600" />
              </button>
              <button
                onClick={() => formatText('italic')}
                className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
                title="Italique"
              >
                <Italic className="w-4 h-4 text-gray-600" />
              </button>
              <button
                onClick={() => formatText('link')}
                className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
                title="Lien"
              >
                <LinkIcon className="w-4 h-4 text-gray-600" />
              </button>
            </div>
          )}

          {/* Text Input */}
          <textarea
            ref={textareaRef}
            value={contentText}
            onChange={(e) => setContentText(e.target.value)}
            rows={3}
            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-400 focus:border-transparent resize-none text-[15px]"
            placeholder="Écrivez votre message..."
          />

          {/* Emoji Picker */}
          {showEmojiPicker && (
            <div className="bg-white rounded-t-lg border border-gray-200 shadow-lg">
              {/* Emoji Category Tabs */}
              <div className="flex items-center gap-1 px-2 py-2 border-b border-gray-200 bg-gray-50">
                {Object.entries(EMOJI_CATEGORIES).map(([key, category]) => (
                  <button
                    key={key}
                    onClick={() => setEmojiCategory(key as keyof typeof EMOJI_CATEGORIES)}
                    className={`px-2 py-1.5 text-lg rounded transition-colors ${
                      emojiCategory === key
                        ? 'bg-blue-100 text-blue-600'
                        : 'hover:bg-gray-100'
                    }`}
                    title={category.title}
                  >
                    {category.label}
                  </button>
                ))}
              </div>

              {/* Emoji Grid */}
              <div className="p-2 max-h-48 overflow-y-auto">
                <div className="grid grid-cols-8 gap-1">
                  {EMOJI_CATEGORIES[emojiCategory].emojis.map((emoji, index) => (
                    <button
                      key={index}
                      onClick={() => addEmoji(emoji)}
                      className="text-2xl hover:bg-gray-100 rounded p-1.5 transition-colors"
                    >
                      {emoji}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Action Buttons */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1">
              <button
                onClick={() => setShowEmojiPicker(!showEmojiPicker)}
                className={`p-2 rounded-full transition-colors ${
                  showEmojiPicker ? 'bg-blue-100 text-blue-600' : 'hover:bg-gray-100 text-gray-500'
                }`}
                title="Emojis"
              >
                <Smile className="w-5 h-5" />
              </button>
              {requiredElements.formatting && (
                <button
                  onClick={() => setShowFormatting(!showFormatting)}
                  className={`p-2 rounded-full transition-colors ${
                    showFormatting ? 'bg-blue-100 text-blue-600' : 'hover:bg-gray-100 text-gray-500'
                  }`}
                  title="Formatage"
                >
                  <Bold className="w-5 h-5" />
                </button>
              )}
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={handleSaveDraft}
                disabled={saving || !contentText.trim()}
                className="px-4 py-2 text-sm text-gray-600 hover:text-gray-900 disabled:opacity-50 transition-colors"
              >
                Sauvegarder
              </button>
              <button
                onClick={handleSubmit}
                disabled={saving || !contentText.trim()}
                className="flex items-center gap-2 px-5 py-2 bg-blue-500 text-white rounded-full hover:bg-blue-600 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <Send className="w-4 h-4" />
                <span className="text-sm font-medium">Publier</span>
              </button>
            </div>
          </div>
        </div>

        <style>{`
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
              max-width: 390px !important;
              height: 740px !important;
            }
          }
        `}</style>
      </div>
    </div>
  );
}
