import React, { useState, useRef, useEffect } from 'react';
import { Message, AruraState } from '../types';

interface Base44ViewProps {
  onBack: () => void;
  messages: Message[];
  onSendMessage: (text: string) => void;
  aruraState: AruraState;
}

type Tab = 'preview' | 'code' | 'database';

export const Base44View: React.FC<Base44ViewProps> = ({ onBack, messages, onSendMessage, aruraState }) => {
  const [input, setInput] = useState('');
  const [activeTab, setActiveTab] = useState<Tab>('preview');
  const [isSidebarOpen, setSidebarOpen] = useState(true);
  const [attachedContent, setAttachedContent] = useState<string>('');
  const [attachmentName, setAttachmentName] = useState<string>('');
  
  const scrollRef = useRef<HTMLDivElement>(null);
  const folderInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  const handleFolderUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    let folderContent = "";
    let processedCount = 0;
    const maxFiles = 50;

    for (let i = 0; i < Math.min(files.length, maxFiles); i++) {
        const file = files[i];
        if (file.type.match(/text.*/) || file.name.match(/\.(js|ts|tsx|py|html|css|json|md|txt|jsx|java|c|cpp|h|hpp|sql|xml|yaml|yml|sh|bat|ps1)$/)) {
             try {
                 const text = await file.text();
                 folderContent += `\n--- File: ${file.webkitRelativePath || file.name} ---\n${text.slice(0, 10000)}\n`;
                 processedCount++;
             } catch (err) {
                 console.error("Error reading file:", file.name, err);
             }
        }
    }

    if (processedCount > 0) {
        setAttachedContent(folderContent);
        setAttachmentName(`Folder Upload (${processedCount} files)`);
    }
  };

  const handleSend = () => {
    if (!input.trim() && !attachedContent) return;
    
    let finalMessage = input;
    if (attachedContent) {
        finalMessage = `${attachedContent}\n\n${input}`;
    }
    
    onSendMessage(finalMessage);
    setInput('');
    setAttachedContent('');
    setAttachmentName('');
    if (folderInputRef.current) folderInputRef.current.value = '';
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  return (
    <div className="flex h-full bg-[#09090b] text-white font-sans overflow-hidden">
      
      {/* 1. Projects Sidebar (Collapsible) */}
      <div className={`${isSidebarOpen ? 'w-64' : 'w-0'} bg-black border-r border-white/10 transition-all duration-300 flex flex-col overflow-hidden shrink-0`}>
        <div className="p-4 border-b border-white/10 flex items-center justify-between">
            <div className="flex items-center gap-2 font-semibold">
                <div className="w-6 h-6 bg-white rounded-md flex items-center justify-center text-black text-xs font-bold">B</div>
                <span>Base44</span>
            </div>
            <button onClick={onBack} className="text-gray-500 hover:text-white" title="Exit to Main Menu">
                <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-5 h-5">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 9V5.25A2.25 2.25 0 0013.5 3h-6a2.25 2.25 0 00-2.25 2.25v13.5A2.25 2.25 0 007.5 21h6a2.25 2.25 0 002.25-2.25V15m3 0l3-3m0 0l-3-3m3 3H9" />
                </svg>
            </button>
        </div>
        
        <div className="flex-1 overflow-y-auto p-2 space-y-1">
            <div className="px-2 py-1.5 text-xs font-medium text-gray-500 uppercase tracking-wider">Your Apps</div>
            <button className="w-full text-left px-3 py-2 rounded-md bg-white/10 text-white text-sm font-medium flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-green-500"></span>
                Untitled App
            </button>
            <button className="w-full text-left px-3 py-2 rounded-md hover:bg-white/5 text-gray-400 hover:text-white text-sm transition-colors flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-gray-600"></span>
                CRM Dashboard
            </button>
            <button className="w-full text-left px-3 py-2 rounded-md hover:bg-white/5 text-gray-400 hover:text-white text-sm transition-colors flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-gray-600"></span>
                Inventory Tracker
            </button>
        </div>

        <div className="p-4 border-t border-white/10">
            <button className="w-full flex items-center justify-center gap-2 bg-white text-black py-2 rounded-md text-sm font-medium hover:bg-gray-200 transition-colors">
                <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-4 h-4">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v15m7.5-7.5h-15" />
                </svg>
                New Project
            </button>
        </div>
      </div>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        
        {/* Header */}
        <header className="h-14 border-b border-white/10 bg-[#09090b] flex items-center justify-between px-4 shrink-0">
            <div className="flex items-center gap-3">
                <button onClick={() => setSidebarOpen(!isSidebarOpen)} className="text-gray-400 hover:text-white">
                    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-6 h-6">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 6.75h16.5M3.75 12h16.5m-16.5 5.25h16.5" />
                    </svg>
                </button>
                <div className="h-6 w-px bg-white/10 mx-1"></div>
                <h1 className="text-sm font-medium">Untitled App / <span className="text-gray-500">Page 1</span></h1>
            </div>

            <div className="flex items-center gap-3">
                <div className="flex items-center gap-2 px-3 py-1.5 bg-white/5 rounded-full border border-white/5">
                    <span className={`w-1.5 h-1.5 rounded-full ${aruraState === AruraState.THINKING ? 'bg-yellow-500 animate-pulse' : 'bg-green-500'}`}></span>
                    <span className="text-xs text-gray-300">{aruraState === AruraState.THINKING ? 'Building...' : 'Ready'}</span>
                </div>
                <button className="px-4 py-1.5 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-medium rounded-md transition-colors">
                    Deploy
                </button>
            </div>
        </header>

        {/* Split Pane */}
        <div className="flex-1 flex overflow-hidden">
            
            {/* Left: Chat Interface */}
            <div className="w-[400px] flex flex-col border-r border-white/10 bg-[#09090b] shrink-0">
                <div 
                    ref={scrollRef}
                    className="flex-1 overflow-y-auto p-4 space-y-6 scrollbar-thin scrollbar-thumb-white/10"
                >
                    {messages.length === 0 && (
                        <div className="mt-10 text-center px-6">
                            <h2 className="text-xl font-semibold mb-2">What can I build for you?</h2>
                            <p className="text-sm text-gray-400">I can create full-stack apps with databases, authentication, and custom UI. Just ask.</p>
                        </div>
                    )}

                    {messages.map((msg) => (
                        <div key={msg.id} className={`flex gap-3 ${msg.role === 'user' ? 'flex-row-reverse' : ''}`}>
                            <div className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${msg.role === 'user' ? 'bg-white/10' : 'bg-indigo-600'}`}>
                                {msg.role === 'user' ? 'U' : 'AI'}
                            </div>
                            <div className={`max-w-[85%] text-sm leading-relaxed p-3 rounded-lg ${msg.role === 'user' ? 'bg-white/10 text-white' : 'text-gray-300'}`}>
                                {msg.content}
                            </div>
                        </div>
                    ))}
                    
                    {aruraState === AruraState.THINKING && (
                        <div className="flex gap-3">
                            <div className="w-8 h-8 rounded-full bg-indigo-600 flex items-center justify-center shrink-0">AI</div>
                            <div className="text-sm text-gray-400 flex items-center gap-2">
                                <span className="w-2 h-2 bg-gray-400 rounded-full animate-bounce"></span>
                                <span className="w-2 h-2 bg-gray-400 rounded-full animate-bounce delay-100"></span>
                                <span className="w-2 h-2 bg-gray-400 rounded-full animate-bounce delay-200"></span>
                            </div>
                        </div>
                    )}
                </div>

                <div className="p-4 border-t border-white/10">
                    <div className="relative bg-white/5 border border-white/10 rounded-xl focus-within:border-white/30 transition-colors">
                        {attachmentName && (
                            <div className="px-3 py-2 border-b border-white/5 flex items-center justify-between bg-white/5">
                                <div className="flex items-center gap-2 text-xs text-gray-300">
                                    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-4 h-4 text-yellow-500">
                                        <path strokeLinecap="round" strokeLinejoin="round" d="M2.25 12.75V12A2.25 2.25 0 014.5 9.75h15A2.25 2.25 0 0121.75 12v.75m-8.69-6.44l-2.12-2.12a1.5 1.5 0 00-1.061-.44H4.5A2.25 2.25 0 002.25 6v12a2.25 2.25 0 002.25 2.25h15A2.25 2.25 0 0021.75 18V9a2.25 2.25 0 00-2.25-2.25h-5.379a1.5 1.5 0 01-1.06-.44z" />
                                    </svg>
                                    <span>{attachmentName}</span>
                                </div>
                                <button onClick={() => { setAttachedContent(''); setAttachmentName(''); }} className="text-gray-500 hover:text-white">
                                    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-4 h-4">
                                        <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                                    </svg>
                                </button>
                            </div>
                        )}
                        <textarea
                            value={input}
                            onChange={(e) => setInput(e.target.value)}
                            onKeyDown={handleKeyDown}
                            placeholder="Describe your app..."
                            className="w-full bg-transparent border-none outline-none text-sm text-white p-3 h-24 resize-none placeholder-gray-500"
                        />
                        <div className="flex items-center justify-between p-2 border-t border-white/5">
                            <div className="flex gap-2">
                                <input 
                                    type="file" 
                                    ref={folderInputRef} 
                                    onChange={handleFolderUpload} 
                                    className="hidden" 
                                    {...({ webkitdirectory: "", directory: "" } as any)} 
                                    multiple
                                />
                                <button 
                                    onClick={() => folderInputRef.current?.click()}
                                    className="p-1.5 text-gray-400 hover:text-white rounded hover:bg-white/10"
                                    title="Upload Folder"
                                >
                                    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-4 h-4">
                                        <path strokeLinecap="round" strokeLinejoin="round" d="M18.375 12.739l-7.693 7.693a4.5 4.5 0 01-6.364-6.364l10.94-10.94A3 3 0 1119.5 7.372L8.552 18.32m.009-.01l-.01.01m5.699-9.941l-7.81 7.81a1.5 1.5 0 002.112 2.13" />
                                    </svg>
                                </button>
                                <button className="p-1.5 text-gray-400 hover:text-white rounded hover:bg-white/10">
                                    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-4 h-4">
                                        <path strokeLinecap="round" strokeLinejoin="round" d="M2.25 15.75l5.159-5.159a2.25 2.25 0 013.182 0l5.159 5.159m-1.5-1.5l1.409-1.409a2.25 2.25 0 013.182 0l2.909 2.909m-18 3.75h16.5a1.5 1.5 0 001.5-1.5V6a1.5 1.5 0 00-1.5-1.5H3.75A1.5 1.5 0 002.25 6v12a1.5 1.5 0 001.5 1.5zm10.5-11.25h.008v.008h-.008V8.25zm.375 0a.375.375 0 11-.75 0 .375.375 0 01.75 0z" />
                                    </svg>
                                </button>
                            </div>
                            <button 
                                onClick={handleSend}
                                disabled={!input.trim() && !attachedContent}
                                className="p-1.5 bg-white text-black rounded-lg hover:bg-gray-200 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                            >
                                <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-4 h-4">
                                    <path strokeLinecap="round" strokeLinejoin="round" d="M6 12L3.269 3.126A59.768 59.768 0 0121.485 12 59.77 59.77 0 013.27 20.876L5.999 12zm0 0h7.5" />
                                </svg>
                            </button>
                        </div>
                    </div>
                </div>
            </div>

            {/* Right: Preview / Code */}
            <div className="flex-1 flex flex-col bg-[#0c0c0e] min-w-0">
                {/* Tabs */}
                <div className="h-10 border-b border-white/10 flex items-center px-4 gap-6 bg-[#09090b]">
                    <button 
                        onClick={() => setActiveTab('preview')}
                        className={`h-full text-xs font-medium border-b-2 transition-colors ${activeTab === 'preview' ? 'border-indigo-500 text-white' : 'border-transparent text-gray-500 hover:text-gray-300'}`}
                    >
                        Preview
                    </button>
                    <button 
                        onClick={() => setActiveTab('code')}
                        className={`h-full text-xs font-medium border-b-2 transition-colors ${activeTab === 'code' ? 'border-indigo-500 text-white' : 'border-transparent text-gray-500 hover:text-gray-300'}`}
                    >
                        Code
                    </button>
                    <button 
                        onClick={() => setActiveTab('database')}
                        className={`h-full text-xs font-medium border-b-2 transition-colors ${activeTab === 'database' ? 'border-indigo-500 text-white' : 'border-transparent text-gray-500 hover:text-gray-300'}`}
                    >
                        Database
                    </button>
                </div>

                {/* Content */}
                <div className="flex-1 relative overflow-hidden">
                    {aruraState === AruraState.THINKING && (
                        <div className="absolute inset-0 z-10 bg-black/50 backdrop-blur-sm flex flex-col items-center justify-center">
                            <div className="w-12 h-12 border-4 border-indigo-500 border-t-transparent rounded-full animate-spin mb-4"></div>
                            <div className="text-white font-medium">Generating App Structure...</div>
                            <div className="text-xs text-gray-400 mt-2">Writing components, configuring database...</div>
                        </div>
                    )}

                    {activeTab === 'preview' && (
                        <div className="w-full h-full bg-white relative">
                            {messages.filter(m => m.role !== 'user').length > 0 ? (
                                (() => {
                                    const aiMessages = messages.filter(m => m.role !== 'user');
                                    const lastMsg = aiMessages[aiMessages.length - 1];
                                    const codeMatch = lastMsg?.content.match(/```(?:html|tsx|html)?\n([\s\S]*?)```/);
                                    const code = codeMatch ? codeMatch[1] : '';
                                    return (
                                        <iframe 
                                            srcDoc={code || `<div style="padding: 20px; font-family: sans-serif; height: 100%; display: flex; align-items: center; justify-content: center; color: #666;">Waiting for AI to generate code...</div>`}
                                            className="w-full h-full border-none"
                                            title="Preview"
                                            sandbox="allow-scripts"
                                        />
                                    );
                                })()
                            ) : (
                                <div className="w-full h-full flex flex-col items-center justify-center text-gray-500">
                                    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-12 h-12 mb-4 opacity-50">
                                        <path strokeLinecap="round" strokeLinejoin="round" d="M17.25 6.75L22.5 12l-5.25 5.25m-10.5 0L1.5 12l5.25-5.25m7.5-3l-4.5 16.5" />
                                    </svg>
                                    <p>Ask the AI to generate some HTML code</p>
                                </div>
                            )}
                        </div>
                    )}

                    {activeTab === 'code' && (
                        <div className="w-full h-full bg-[#1e1e1e] p-4 overflow-auto font-mono text-sm">
                            {(() => {
                                const aiMessages = messages.filter(m => m.role !== 'user');
                                const lastMsg = aiMessages[aiMessages.length - 1];
                                const codeMatch = lastMsg?.content.match(/```(?:html|tsx|html)?\n([\s\S]*?)```/);
                                const code = codeMatch ? codeMatch[1] : '// No code generated yet.';
                                return (
                                    <pre className="text-gray-300 whitespace-pre-wrap">{code}</pre>
                                );
                            })()}
                        </div>
                    )}

                    {activeTab === 'database' && (
                        <div className="w-full h-full bg-[#09090b] p-8">
                            <div className="border border-white/10 rounded-lg overflow-hidden">
                                <div className="bg-white/5 px-4 py-3 border-b border-white/10 flex items-center justify-between">
                                    <span className="font-medium text-sm">public.users</span>
                                    <span className="text-xs text-gray-500">14 records</span>
                                </div>
                                <table className="w-full text-sm text-left">
                                    <thead className="text-xs text-gray-400 uppercase bg-white/5">
                                        <tr>
                                            <th className="px-4 py-3">id</th>
                                            <th className="px-4 py-3">email</th>
                                            <th className="px-4 py-3">role</th>
                                            <th className="px-4 py-3">created_at</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-white/5">
                                        {[1, 2, 3, 4].map(i => (
                                            <tr key={i} className="hover:bg-white/5">
                                                <td className="px-4 py-3 font-mono text-xs text-gray-500">uuid-{i}</td>
                                                <td className="px-4 py-3">user{i}@example.com</td>
                                                <td className="px-4 py-3"><span className="px-2 py-0.5 rounded-full bg-indigo-500/20 text-indigo-300 text-xs">admin</span></td>
                                                <td className="px-4 py-3 text-gray-500">2023-10-2{i}</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    )}
                </div>
            </div>
        </div>
      </div>
    </div>
  );
};

