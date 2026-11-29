
import React, { useEffect, useState, useRef } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import remarkBreaks from 'remark-breaks';
import { Prism as SyntaxHighlighter } from 'react-syntax-highlighter';
import { vscDarkPlus } from 'react-syntax-highlighter/dist/esm/styles/prism';
import { Message } from '../types';

interface ChatMessageProps {
  message: Message;
  onEdit?: (id: string, newContent: string) => void;
  onPreviewImage?: (imageUrl: string) => void;
  onTranslate?: (id: string, targetLanguage: string) => void;
  onRevertTranslation?: (id: string) => void;
}

export const ChatMessage: React.FC<ChatMessageProps> = ({ message, onEdit, onPreviewImage, onTranslate, onRevertTranslation }) => {
  const isUser = message.role === 'user';
  const [isVisible, setIsVisible] = useState(false);
  const [isCopied, setIsCopied] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [editValue, setEditValue] = useState(message.content);
  
  // Translation State
  const [showTranslateDropdown, setShowTranslateDropdown] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const supportedLanguages = [
    'English', 'Khmer', 'Lao', 'Thai', 'Vietnamese', 'Burmese', 
    'Malay', 'Indonesian', 'Chinese', 'Japanese', 'Korean', 
    'French', 'Spanish', 'German', 'Russian', 'Hindi', 'Arabic'
  ];

  useEffect(() => {
    // Animation trigger on mount
    const timer = setTimeout(() => setIsVisible(true), 10);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
      const handleClickOutside = (event: MouseEvent) => {
          if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
              setShowTranslateDropdown(false);
          }
      };
      document.addEventListener('mousedown', handleClickOutside);
      return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleCopy = () => {
    navigator.clipboard.writeText(message.content);
    setIsCopied(true);
    setTimeout(() => setIsCopied(false), 2000);
  };

  const handleSaveEdit = () => {
    if (onEdit && editValue.trim() !== "") {
      onEdit(message.id, editValue);
      setIsEditing(false);
    }
  };

  const handleCancelEdit = () => {
    setEditValue(message.content);
    setIsEditing(false);
  };
  
  const handleTranslateClick = (lang: string) => {
      if (onTranslate) {
          onTranslate(message.id, lang);
          setShowTranslateDropdown(false);
      }
  };

  const handleRevertClick = () => {
      if (onRevertTranslation) {
          onRevertTranslation(message.id);
          setShowTranslateDropdown(false);
      }
  };

  // Content Parser for Code Blocks
  const renderContent = (content: string) => {
    return (
      <div className={`prose prose-invert prose-xs md:prose-sm max-w-none prose-p:leading-relaxed prose-pre:bg-transparent prose-pre:p-0 prose-pre:m-0 mb-3 font-medium ${isUser ? 'text-gray-100' : 'text-white'}`}>
          <ReactMarkdown 
              remarkPlugins={[remarkGfm, remarkBreaks]}
              components={{
                  code({node, inline, className, children, ...props}: any) {
                      const match = /language-(\w+)/.exec(className || '')
                      return !inline && match ? (
                          <div className="my-4 rounded border border-white/10 bg-black/50 overflow-hidden font-mono group">
                              <div className="flex items-center justify-between px-3 py-1.5 bg-white/5 border-b border-white/5 text-[10px] text-gray-500 uppercase tracking-widest">
                                  <span>{match[1]}</span>
                                  <button 
                                      onClick={() => {
                                          navigator.clipboard.writeText(String(children).replace(/\n$/, ''));
                                      }}
                                      className="hover:text-arura-cyan transition-colors"
                                  >
                                      COPY
                                  </button>
                              </div>
                              <SyntaxHighlighter
                                  style={vscDarkPlus as any}
                                  language={match[1]}
                                  PreTag="div"
                                  customStyle={{
                                      margin: 0,
                                      padding: '1rem',
                                      background: 'transparent',
                                      fontSize: '13px',
                                  }}
                                  {...props}
                              >
                                  {String(children).replace(/\n$/, '')}
                              </SyntaxHighlighter>
                          </div>
                      ) : (
                          <code {...props} className={`${className} bg-black/30 px-1.5 py-0.5 rounded text-arura-cyan font-mono text-xs border border-arura-cyan/20`}>
                              {children}
                          </code>
                      )
                  }
              }}
          >
              {content}
          </ReactMarkdown>
      </div>
    );
  };

  return (
    <div
      className={`flex w-full mb-6 ${isUser ? 'justify-end' : 'justify-start'} 
      transition-all duration-500 transform ${isVisible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4'}`}
    >
      {/* Box Container */}
      <div
        className={`relative max-w-[95%] lg:max-w-[85%] overflow-visible border rounded-sm transition-all duration-300 group
        ${isUser 
          ? 'bg-arura-cyan/5 border-arura-cyan/40 hover:shadow-[0_0_15px_rgba(0,243,255,0.1)] hover:scale-[1.005]' 
          : 'bg-black/40 border-white/10 hover:border-arura-cyan/30 hover:shadow-[0_0_15px_rgba(112,0,255,0.1)] hover:scale-[1.005]'
        }`}
      >
        {/* Tech Header Bar */}
        <div className={`flex items-center justify-between px-2 py-1 text-[8px] font-display tracking-widest uppercase border-b select-none
           ${isUser 
             ? 'bg-arura-cyan/10 border-arura-cyan/20 text-arura-cyan' 
             : 'bg-white/5 border-white/10 text-gray-500'
           }`}
        >
           <div className="flex items-center gap-1.5">
              <span className={`w-1 h-1 rounded-sm ${isUser ? 'bg-arura-cyan animate-pulse' : 'bg-purple-500'}`} />
              <span>{isUser ? 'USER' : 'ARURA'}</span>
           </div>
           
           <div className="flex items-center gap-2">
             <span className="opacity-70 font-mono text-[8px]">
               {new Date(message.timestamp).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit', hour12: false})}
             </span>
             
             {/* Action Buttons */}
             <div className={`flex items-center gap-1.5 transition-opacity duration-200 ${isEditing ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'}`}>
                
                {/* Translate Button */}
                {!isEditing && onTranslate && (
                    <div className="relative" ref={dropdownRef}>
                        <button 
                            onClick={() => setShowTranslateDropdown(!showTranslateDropdown)}
                            className={`hover:text-white transition-colors ${message.originalContent ? 'text-arura-cyan' : ''}`}
                            title="Translate Message"
                        >
                            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-2.5 h-2.5">
                                <path strokeLinecap="round" strokeLinejoin="round" d="M12 21a9.004 9.004 0 008.716-6.747M12 21a9.004 9.004 0 01-8.716-6.747M12 21c2.485 0 4.5-4.03 4.5-9S14.485 3 12 3m0 18c-2.485 0-4.5-4.03-4.5-9S9.515 3 12 3m0 0a8.997 8.997 0 017.843 4.582M12 3a8.997 8.997 0 00-7.843 4.582m15.686 0A11.953 11.953 0 0112 10.5c-2.998 0-5.74-1.1-7.843-2.918m15.686 0A8.959 8.959 0 0121 12c0 .778-.099 1.533-.284 2.253m0 0A17.919 17.919 0 0112 16.5c-3.162 0-6.133-.815-8.716-2.247m0 0A9.015 9.015 0 013 12c0-1.605.42-3.113 1.157-4.418" />
                            </svg>
                        </button>
                        
                        {/* Translate Dropdown */}
                        {showTranslateDropdown && (
                            <div className="absolute top-4 right-0 w-28 bg-black border border-arura-cyan/30 rounded shadow-[0_0_10px_rgba(0,0,0,0.5)] z-50 overflow-hidden animate-in fade-in slide-in-from-top-1">
                                {message.originalContent && (
                                    <button 
                                        onClick={handleRevertClick}
                                        className="w-full text-left px-2 py-1.5 text-[10px] text-arura-cyan hover:bg-white/10 border-b border-white/10"
                                    >
                                        Show Original
                                    </button>
                                )}
                                <div className="max-h-32 overflow-y-auto custom-scrollbar">
                                    {supportedLanguages.map(lang => (
                                        <button
                                            key={lang}
                                            onClick={() => handleTranslateClick(lang)}
                                            className="w-full text-left px-2 py-1.5 text-[10px] text-gray-400 hover:text-white hover:bg-white/5 transition-colors"
                                        >
                                            {lang}
                                        </button>
                                    ))}
                                </div>
                            </div>
                        )}
                    </div>
                )}

                {/* Copy Text Button */}
                {!isEditing && (
                  <button 
                    onClick={handleCopy}
                    className="hover:text-white transition-colors relative"
                    title="Copy Text"
                  >
                    {isCopied ? (
                      <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-2.5 h-2.5 text-green-400">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M4.5 12.75l6 6 9-13.5" />
                      </svg>
                    ) : (
                      <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-2.5 h-2.5">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 17.25v3.375c0 .621-.504 1.125-1.125 1.125h-9.75a1.125 1.125 0 01-1.125-1.125V7.875c0-.621.504-1.125 1.125-1.125H6.75a9.06 9.06 0 011.5.124m7.5 10.376h3.375c.621 0 1.125-.504 1.125-1.125V11.25c0-4.46-3.243-8.161-7.5-8.876a9.06 9.06 0 00-1.5-.124H9.375c-.621 0-1.125.504-1.125 1.125v3.5m7.5 10.375H9.375a1.125 1.125 0 01-1.125-1.125v-9.25m12 6.625v-1.875a3.375 3.375 0 00-3.375-3.375h-1.5a1.125 1.125 0 01-1.125-1.125v-1.5a3.375 3.375 0 00-3.375-3.375H9.75" />
                      </svg>
                    )}
                  </button>
                )}

                {/* Edit Button (User Only) */}
                {isUser && !isEditing && onEdit && (
                  <button 
                    onClick={() => setIsEditing(true)}
                    className="hover:text-white transition-colors"
                    title="Edit Message"
                  >
                    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-2.5 h-2.5">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M16.862 4.487l1.687-1.688a1.875 1.875 0 112.652 2.652L6.832 19.82a4.5 4.5 0 01-1.897 1.13l-2.685.8.8-2.685a4.5 4.5 0 011.13-1.897L16.863 4.487zm0 0L19.5 7.125" />
                    </svg>
                  </button>
                )}
             </div>
           </div>
        </div>

        {/* Content Body */}
        <div className="p-3 md:p-4">
            {/* Render Image if exists */}
            {message.image && (
              <div 
                className="mb-3 p-1 border border-dashed border-white/20 rounded bg-black/30 group relative cursor-pointer overflow-hidden"
                onClick={() => onPreviewImage && onPreviewImage(message.image!)}
              >
                <img src={message.image} alt="User Upload" className="max-w-full h-auto max-h-60 object-contain mx-auto transition-transform duration-300 group-hover:scale-[1.02]" />
                
                {/* Hover Overlay for Click Hint */}
                <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                   <div className="bg-black/70 rounded-full p-1.5 border border-white/20 backdrop-blur-sm">
                      <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-5 h-5 text-white">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-5.197-5.197m0 0A7.5 7.5 0 105.196 5.196a7.5 7.5 0 0010.607 10.607zM10.5 7.5v6m3-3h-6" />
                      </svg>
                   </div>
                </div>
              </div>
            )}

            {isEditing ? (
              <div className="flex flex-col gap-2 animate-in fade-in">
                <textarea 
                  value={editValue}
                  onChange={(e) => setEditValue(e.target.value)}
                  className="w-full bg-black/20 border border-arura-cyan/30 text-gray-100 p-2 text-xs rounded focus:border-arura-cyan outline-none resize-none h-20 font-sans"
                />
                <div className="flex justify-end gap-2">
                  <button onClick={handleCancelEdit} className="text-[9px] uppercase border border-gray-600 px-2 py-1 rounded text-gray-400 hover:text-white hover:border-gray-400">Cancel</button>
                  <button onClick={handleSaveEdit} className="text-[9px] uppercase bg-arura-cyan/20 border border-arura-cyan px-2 py-1 rounded text-arura-cyan hover:bg-arura-cyan hover:text-black">Update</button>
                </div>
              </div>
            ) : (
              <div className={`font-sans text-sm leading-relaxed font-medium ${isUser ? 'text-white' : 'text-gray-100'}`}>
                {renderContent(message.content)}
                
                {message.originalContent && (
                    <div className="mt-2 text-[9px] text-arura-cyan/70 uppercase tracking-wider border-t border-arura-cyan/10 pt-1">
                        Translated from Original
                    </div>
                )}
                
                {message.isStreaming && (
                  <span className="inline-block w-1.5 h-3 ml-1 bg-arura-cyan animate-pulse align-middle shadow-[0_0_5px_#00f3ff]"/>
                )}
              </div>
            )}
        </div>

        {/* Decorative Corner Accents for AI Messages */}
        {!isUser && (
           <>
             <div className="absolute bottom-0 left-0 w-2 h-2 border-b border-l border-purple-500/50 opacity-50" />
             <div className="absolute bottom-0 right-0 w-2 h-2 border-b border-r border-purple-500/50 opacity-50" />
           </>
        )}
      </div>
    </div>
  );
};
