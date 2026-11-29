
import React, { useState, useEffect, useRef } from 'react';

import { auth, db } from '../firebase';
import { doc, onSnapshot, setDoc } from 'firebase/firestore';

export interface FileNode {
  name: string;
  language: string;
  content: string;
  isOpen?: boolean;
}

interface VSCodeEditorProps {
  files?: FileNode[];
  code?: string;
  language?: string;
  initialCode?: string;
  initialLanguage?: string;
  className?: string;
  onFixCode?: (fileIndex: number, currentCode: string) => void;
  isFixing?: boolean;
}

interface Snippet {
  id: string;
  name: string;
  language: string;
  code: string;
  timestamp: number;
}

export const VSCodeEditor: React.FC<VSCodeEditorProps> = ({ 
  files: externalFiles, 
  code, 
  language: propLanguage, 
  initialCode = "", 
  initialLanguage = "html", 
  className = "",
  onFixCode,
  isFixing = false
}) => {
  const [activeTab, setActiveTab] = useState<'code' | 'preview'>('code');
  const [previewMode, setPreviewMode] = useState<'desktop' | 'tablet' | 'mobile'>('desktop');
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);
  
  const [files, setFiles] = useState<FileNode[]>(externalFiles || [{ 
    name: propLanguage ? `file.${propLanguage}` : 'index.html', 
    language: propLanguage || initialLanguage, 
    content: code || initialCode 
  }]);
  const [activeFileIndex, setActiveFileIndex] = useState(0);
  
  const [internalCode, setInternalCode] = useState(files[activeFileIndex]?.content || "");
  const [language, setLanguage] = useState(files[activeFileIndex]?.language || "html");
  
  const [copied, setCopied] = useState(false);
  const [lines, setLines] = useState<string[]>([]);
  
  // Snippet & Sidebar State
  const [snippets, setSnippets] = useState<Snippet[]>([]);
  const [showSidebar, setShowSidebar] = useState(false);
  const [activeSideView, setActiveSideView] = useState<'explorer' | 'snippets' | 'live'>('explorer');

  // Live Collaboration State
  const [isLive, setIsLive] = useState(false);
  const [channelId, setChannelId] = useState('');
  const [joinInput, setJoinInput] = useState('');

  // Split view layout and dynamic console logger states
  const [layoutMode, setLayoutMode] = useState<'editor' | 'split' | 'preview'>(() => {
    if (typeof window !== 'undefined' && window.innerWidth >= 1024) {
      return 'split';
    }
    return 'editor';
  });
  const [consoleLogs, setConsoleLogs] = useState<{ type: 'log' | 'error', text: string, timestamp: string }[]>([]);
  const [isConsoleOpen, setIsConsoleOpen] = useState(false);

  // Monitor layoutMode transitions
  useEffect(() => {
    if (layoutMode === 'preview') {
      setActiveTab('preview');
    } else {
      setActiveTab('code');
    }
  }, [layoutMode]);

  // Debounced auto-preview reloader
  useEffect(() => {
    if (layoutMode !== 'editor') {
      const timer = setTimeout(() => {
        setRefreshKey(prev => prev + 1);
      }, 800);
      return () => clearTimeout(timer);
    }
  }, [internalCode, layoutMode]);

  // Capture logging messages posted from the preview iframe
  useEffect(() => {
    const handleConsoleMessage = (event: MessageEvent) => {
      if (event.data && event.data.type === 'PREVIEW_CONSOLE_LOG') {
        setConsoleLogs(prev => [
          ...prev,
          { type: 'log' as const, text: String(event.data.text), timestamp: new Date().toLocaleTimeString() }
        ].slice(-100));
      } else if (event.data && event.data.type === 'PREVIEW_CONSOLE_ERROR') {
        setConsoleLogs(prev => [
          ...prev,
          { type: 'error' as const, text: String(event.data.text), timestamp: new Date().toLocaleTimeString() }
        ].slice(-100));
      }
    };
    window.addEventListener('message', handleConsoleMessage);
    return () => window.removeEventListener('message', handleConsoleMessage);
  }, []);

  // System alert when environment is refreshed
  useEffect(() => {
    setConsoleLogs([{ 
      type: 'log', 
      text: 'System: Environment loaded. Capturing preview console outputs...', 
      timestamp: new Date().toLocaleTimeString() 
    }]);
  }, [refreshKey]);

  useEffect(() => {
    if (externalFiles && externalFiles.length > 0) {
      setFiles(externalFiles);
      // Keep current active file if it still exists, otherwise reset to 0
      const currentFileName = files[activeFileIndex]?.name;
      const newIndex = externalFiles.findIndex(f => f.name === currentFileName);
      if (newIndex !== -1) {
        setActiveFileIndex(newIndex);
        setInternalCode(externalFiles[newIndex].content);
        setLanguage(externalFiles[newIndex].language);
      } else {
        setActiveFileIndex(0);
        setInternalCode(externalFiles[0].content);
        setLanguage(externalFiles[0].language);
      }
    } else if (code !== undefined) {
      // Single file mode update
      const newFiles = [{ 
        name: propLanguage ? `file.${propLanguage}` : 'index.html', 
        language: propLanguage || initialLanguage, 
        content: code 
      }];
      setFiles(newFiles);
      setActiveFileIndex(0);
      setInternalCode(code);
      setLanguage(propLanguage || initialLanguage);
    }
  }, [externalFiles, code, propLanguage]);

  useEffect(() => {
    setLines(internalCode.split('\n'));
    // Update the file content in the files array
    setFiles(prev => {
      const updated = [...prev];
      if (updated[activeFileIndex]) {
        updated[activeFileIndex].content = internalCode;
      }
      return updated;
    });
  }, [internalCode]);

  // Load snippets from local storage
  useEffect(() => {
    const saved = localStorage.getItem('arura_vscode_snippets');
    if (saved && saved !== 'undefined' && saved !== 'null') {
      try {
        setSnippets(JSON.parse(saved));
      } catch (e) {
        console.error("Failed to parse snippets", e);
      }
    }
  }, []);

  // --- COLLABORATION LOGIC ---
  useEffect(() => {
    let unsubscribe: any = null;

    if (isLive && channelId) {
        // Broadcast changes (throttle to avoid infinite loops)
        const docRef = doc(db, 'live_sessions', channelId);
        
        // Listen for changes from others
        unsubscribe = onSnapshot(docRef, (docSnap) => {
            if (docSnap.exists()) {
                const data = docSnap.data();
                // Only update if different code and we didn't just type it
                if (data.code !== internalCode) {
                    setInternalCode(data.code);
                    if (data.language) setLanguage(data.language);
                }
            }
        }, (err) => {
            console.error("Collaboration Snapshot Error:", err);
            setIsLive(false);
        });

        // Set up the current channel
        setDoc(docRef, { code: internalCode, language, timestamp: Date.now() }, { merge: true })
            .catch(err => console.error("Collaboration SetDoc Error:", err));
    }

    return () => {
        if (unsubscribe) unsubscribe();
    };
  }, [isLive, channelId]);

  // Handle local code changes when live
  useEffect(() => {
    if (isLive && channelId) {
        const timeoutId = setTimeout(() => {
            const docRef = doc(db, 'live_sessions', channelId);
            setDoc(docRef, { code: internalCode, language, timestamp: Date.now() }, { merge: true });
        }, 500); // Debounce to avoid flooding Firestore
        return () => clearTimeout(timeoutId);
    }
  }, [internalCode, isLive, channelId, language]);

  const startLiveSession = () => {
    const newId = Math.floor(Math.random() * 900000 + 100000).toString();
    setChannelId(newId);
    setIsLive(true);
  };

  const joinLiveSession = () => {
      if (!joinInput) return;
      setChannelId(joinInput);
      setIsLive(true);
      setJoinInput('');
  };

  const stopLiveSession = () => {
      setIsLive(false);
      setChannelId('');
  };

  // --- SNIPPET LOGIC ---
  const saveSnippet = () => {
    const name = prompt("Enter a name for this snippet:");
    if (!name) return;

    const newSnippet: Snippet = {
      id: Date.now().toString(),
      name,
      language,
      code: internalCode,
      timestamp: Date.now()
    };

    const updated = [newSnippet, ...snippets];
    setSnippets(updated);
    localStorage.setItem('arura_vscode_snippets', JSON.stringify(updated));
    setActiveSideView('snippets');
    setShowSidebar(true);
  };

  const deleteSnippet = (id: string) => {
    if (confirm("Delete this snippet?")) {
        const updated = snippets.filter(s => s.id !== id);
        setSnippets(updated);
        localStorage.setItem('arura_vscode_snippets', JSON.stringify(updated));
    }
  };

  const loadSnippet = (snippetCode: string) => {
      if (confirm("This will replace the current code. Continue?")) {
          setInternalCode(snippetCode);
      }
  };

  const insertSnippet = (snippetCode: string) => {
      setInternalCode(prev => prev + '\n\n' + snippetCode);
  };

  const handleCopy = () => {
    navigator.clipboard.writeText(internalCode);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const getFileName = (lang: string) => {
    switch (lang.toLowerCase()) {
      case 'html': return 'index.html';
      case 'css': return 'style.css';
      case 'javascript': case 'js': return 'script.js';
      case 'typescript': case 'ts': return 'main.ts';
      case 'python': case 'py': return 'main.py';
      case 'jsx': case 'tsx': return 'App.tsx';
      case 'json': return 'data.json';
      case 'bash': case 'sh': return 'terminal';
      case 'svg': return 'icon.svg';
      case 'xml': return 'data.xml';
      default: return `file.${lang}`;
    }
  };

  const handleDownload = () => {
    const blob = new Blob([internalCode], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = getFileName(language);
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const getFileIcon = (name: string, lang: string) => {
    const extension = name.split('.').pop()?.toLowerCase();
    const l = lang.toLowerCase();
    
    // HTML
    if (l === 'html' || extension === 'html') return (
      <svg className="w-3.5 h-3.5 text-orange-500" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5" /></svg>
    );
    // CSS
    if (l === 'css' || extension === 'css') return (
      <svg className="w-3.5 h-3.5 text-blue-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5" /></svg>
    );
    // JS/TS
    if (['javascript', 'js', 'jsx', 'typescript', 'ts', 'tsx'].includes(l) || ['js', 'jsx', 'ts', 'tsx'].includes(extension)) return (
      <svg className="w-3.5 h-3.5 text-yellow-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M13 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V9z" /><path d="M13 2v7h7" /></svg>
    );
    // Python
    if (l === 'python' || l === 'py' || extension === 'py') return (
      <svg className="w-3.5 h-3.5 text-blue-300" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 2v20M2 12h20" /></svg>
    );
    // JSON
    if (l === 'json' || extension === 'json') return (
      <svg className="w-3.5 h-3.5 text-yellow-200" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /><path d="M9 10a1 1 0 011-1h4a1 1 0 011 1v4a1 1 0 01-1 1h-4a1 1 0 01-1-1v-4z" /></svg>
    );
    // SVG/XML
    if (['svg', 'xml'].includes(l) || ['svg', 'xml'].includes(extension)) return (
      <svg className="w-3.5 h-3.5 text-purple-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5" /></svg>
    );
    
    return (
      <svg className="w-3.5 h-3.5 text-gray-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M13 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V9z" /><path d="M13 2v7h7" /></svg>
    );
  };

  // Determine if we can show a preview tab
  const isImageCode = internalCode.trim().startsWith('data:image') || (language.match(/(png|jpg|jpeg|gif)/i) && internalCode.trim().length > 20);
  const isPreviewable = ['html', 'svg', 'xml', 'javascript', 'js', 'css'].includes(language.toLowerCase()) || isImageCode;

  const selectFile = (index: number) => {
    setActiveFileIndex(index);
    setInternalCode(files[index].content);
    setLanguage(files[index].language);
    setActiveTab('code');
  };

  const closeFile = (e: React.MouseEvent, index: number) => {
    e.stopPropagation();
    if (files.length <= 1) return; // Don't close the last file
    
    const newFiles = files.filter((_, i) => i !== index);
    setFiles(newFiles);
    
    if (activeFileIndex === index) {
      const nextIndex = Math.min(index, newFiles.length - 1);
      setActiveFileIndex(nextIndex);
      setInternalCode(newFiles[nextIndex].content);
      setLanguage(newFiles[nextIndex].language);
    } else if (activeFileIndex > index) {
      setActiveFileIndex(activeFileIndex - 1);
    }
  };

  // Construct Preview Content
  const getPreviewContent = () => {
    // Find index.html for the main preview
    const indexFile = files.find(f => f.name.toLowerCase() === 'index.html') || files[0];
    const content = indexFile.content;
    const lang = indexFile.language.toLowerCase();

    // Console hook script for intercepting client logs and errors and sending them to the parent
    const consoleHookScript = `
      <script>
        (function() {
          const originalLog = console.log;
          const originalError = console.error;
          const originalWarn = console.warn;
          
          console.log = function(...args) {
            window.parent.postMessage({
              type: 'PREVIEW_CONSOLE_LOG',
              text: args.map(a => typeof a === 'object' ? JSON.stringify(a) : String(a)).join(' ')
            }, '*');
            originalLog.apply(console, args);
          };
          
          console.error = function(...args) {
            window.parent.postMessage({
              type: 'PREVIEW_CONSOLE_ERROR',
              text: args.map(a => typeof a === 'object' ? JSON.stringify(a) : String(a)).join(' ')
            }, '*');
            originalError.apply(console, args);
          };

          console.warn = function(...args) {
            window.parent.postMessage({
              type: 'PREVIEW_CONSOLE_LOG',
              text: '[WARN] ' + args.map(a => typeof a === 'object' ? JSON.stringify(a) : String(a)).join(' ')
            }, '*');
            originalWarn.apply(console, args);
          };

          window.onerror = function(message, source, lineno, colno, error) {
            window.parent.postMessage({
              type: 'PREVIEW_CONSOLE_ERROR',
              text: message + " (at " + (source ? source.split('/').pop() : 'script') + ":" + lineno + ":" + colno + ")"
            }, '*');
          };
        })();
      </script>
    `;

    if (isImageCode) {
        const src = internalCode.trim();
        return `
          <body style="margin:0; display:flex; justify-content:center; align-items:center; height:100vh; background-color:#1e1e1e;">
            <img src="${src}" style="max-width:100%; max-height:100%; object-fit:contain;" />
          </body>
        `;
    }
    
    if (language.toLowerCase() === 'svg') {
        return `
          <body style="margin:0; display:flex; justify-content:center; align-items:center; height:100vh; background-color:#fff;">
            ${internalCode}
          </body>
        `;
    }

    if (language.toLowerCase() === 'javascript' || language.toLowerCase() === 'js') {
        return `
          <!DOCTYPE html>
          <html>
            <head>
              ${consoleHookScript}
            </head>
            <body style="background-color:#111827; color:#f3f4f6; font-family: sans-serif; padding: 20px;">
              <h3 style="color:#10b981; font-size:14px; margin-top:0;">Console Output Sandbox:</h3>
              <div id="console-output" style="font-family:monospace; font-size:12px; line-height:1.6; white-space:pre-wrap;"></div>
              <script>
                const output = document.getElementById('console-output');
                try {
                  ${internalCode}
                } catch(e) {
                  console.error(e.message);
                }
              </script>
            </body>
          </html>
        `;
    }

    if (language.toLowerCase() === 'css') {
         return `
          <!DOCTYPE html>
          <html>
            <head>
              ${consoleHookScript}
              <style>${internalCode}</style>
            </head>
            <body>
               <div style="padding:20px; font-family:sans-serif;">
                  <h1 style="margin-top:0;">CSS Sandbox</h1>
                  <div class="box" style="padding:15px; margin: 15px 0; border-radius:8px; border:1px solid #ccc; text-align:center;">Sample Element</div>
                  <p>This is a paragraph to demonstrate standard stylesheet definitions.</p>
                  <button style="padding:8px 16px; border-radius:4px; cursor:pointer;">Sample Button</button>
               </div>
            </body>
          </html>
        `;
    }
    
    // For HTML files, inject the head, Tailwind CDN, Kantumruy Pro font, and console logger script
    const lowerContent = content.toLowerCase();
    let updatedContent = content;
    
    if (lowerContent.includes('<head>')) {
      updatedContent = content.replace(/<head>/i, `<head>\n${consoleHookScript}`);
    } else {
      updatedContent = `${consoleHookScript}\n${content}`;
    }

    if (!lowerContent.includes('<html')) {
      return `
        <!DOCTYPE html>
        <html lang="km">
          <head>
            <meta charset="UTF-8">
            <meta name="viewport" content="width=device-width, initial-scale=1.0">
            <script src="https://cdn.tailwindcss.com"></script>
            <style>
              @import url('https://fonts.googleapis.com/css2?family=Kantumruy+Pro:wght@100..700&display=swap');
              body { font-family: 'Kantumruy Pro', sans-serif; }
            </style>
            ${consoleHookScript}
          </head>
          <body class="bg-white text-gray-900">
            ${content}
          </body>
        </html>
      `;
    }

    return updatedContent;
  };

  const getDeviceWidth = () => {
    switch (previewMode) {
      case 'mobile': return '375px';
      case 'tablet': return '768px';
      default: return '100%';
    }
  };

  return (
    <div className={`rounded-lg overflow-hidden border border-[#3e3e42] bg-[#1e1e1e] shadow-2xl font-mono text-sm flex flex-col group transition-all duration-300 hover:shadow-[0_0_20px_rgba(0,0,0,0.5)] ${isFullscreen ? 'fixed inset-0 z-[100] m-0 rounded-none' : className || 'h-[500px] w-full'}`}>
      
      {/* VS Code Title Bar */}
      <div className="flex items-center justify-between bg-[#252526] px-4 py-2 border-b border-[#1e1e1e]">
        <div className="flex items-center gap-2">
           <div className="flex gap-1.5 mr-4">
             <button onClick={() => isFullscreen && setIsFullscreen(false)} className="w-3 h-3 rounded-full bg-[#ff5f56] hover:bg-[#ff3b30]" />
             <button className="w-3 h-3 rounded-full bg-[#ffbd2e] hover:bg-[#ffaa00]" />
             <button onClick={() => setIsFullscreen(!isFullscreen)} className="w-3 h-3 rounded-full bg-[#27c93f] hover:bg-[#00aa00]" />
           </div>
           <span className="text-gray-400 text-xs select-none">Visual Studio Code {isFullscreen && '— Fullscreen Mode'}</span>
        </div>
        <div className="flex items-center gap-3">
             {isLive && (
                 <div className="flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-red-900/50 border border-red-500/30">
                     <span className="w-2 h-2 rounded-full bg-red-500 animate-pulse"></span>
                     <span className="text-[9px] text-red-300 font-bold tracking-wider">LIVE</span>
                 </div>
             )}
             <span className="text-gray-500 text-xs">ARURA_DEV</span>
        </div>
      </div>

      {/* Editor Main Layout */}
      <div className="flex flex-1 min-h-0">
        
        {/* Activity Bar (Left Vertical Strip) */}
        <div className="w-12 bg-[#333333] flex flex-col items-center py-2 gap-4 border-r border-[#252526] shrink-0">
            <button 
                onClick={() => { setActiveSideView('explorer'); setShowSidebar(!showSidebar && activeSideView === 'explorer' ? true : activeSideView !== 'explorer' ? true : !showSidebar); }}
                className={`p-2 rounded hover:text-white transition-colors ${activeSideView === 'explorer' && showSidebar ? 'text-white border-l-2 border-white' : 'text-gray-400'}`}
                title="Explorer"
            >
               <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-6 h-6">
                 <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 9.776c.112-.017.227-.026.344-.026h15.812c.117 0 .232.009.344.026m-16.5 0a2.25 2.25 0 00-1.883 2.542l.857 6a2.25 2.25 0 002.227 1.932H19.05a2.25 2.25 0 002.227-1.932l.857-6a2.25 2.25 0 00-1.883-2.542m-16.5 0V6A2.25 2.25 0 016 3.75h3.879a1.5 1.5 0 011.06.44l2.122 2.12a1.5 1.5 0 001.06.44H18A2.25 2.25 0 0120.25 9v.776" />
               </svg>
            </button>
            <button 
                onClick={() => { setActiveSideView('snippets'); setShowSidebar(!showSidebar && activeSideView === 'snippets' ? true : activeSideView !== 'snippets' ? true : !showSidebar); }}
                className={`p-2 rounded hover:text-white transition-colors ${activeSideView === 'snippets' && showSidebar ? 'text-white border-l-2 border-white' : 'text-gray-400'}`}
                title="Snippet Library"
            >
               <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-6 h-6">
                 <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 6A2.25 2.25 0 016 3.75h2.25A2.25 2.25 0 0110.5 6v2.25a2.25 2.25 0 01-2.25 2.25H6a2.25 2.25 0 01-2.25-2.25V6zM3.75 15.75A2.25 2.25 0 016 13.5h2.25a2.25 2.25 0 012.25 2.25V18a2.25 2.25 0 01-2.25 2.25H6A2.25 2.25 0 013.75 18v-2.25zM13.5 6a2.25 2.25 0 012.25-2.25H18A2.25 2.25 0 0120.25 6v2.25A2.25 2.25 0 0118 10.5h-2.25a2.25 2.25 0 01-2.25-2.25V6zM13.5 15.75a2.25 2.25 0 012.25-2.25H18a2.25 2.25 0 012.25 2.25V18A2.25 2.25 0 0118 20.25h-2.25A2.25 2.25 0 0113.5 18v-2.25z" />
               </svg>
            </button>
            <button 
                onClick={() => { setActiveSideView('live'); setShowSidebar(!showSidebar && activeSideView === 'live' ? true : activeSideView !== 'live' ? true : !showSidebar); }}
                className={`p-2 rounded hover:text-white transition-colors ${activeSideView === 'live' && showSidebar ? 'text-white border-l-2 border-white' : 'text-gray-400'} ${isLive ? 'text-red-400 hover:text-red-300' : ''}`}
                title="Live Share"
            >
               <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-6 h-6">
                 <path strokeLinecap="round" strokeLinejoin="round" d="M12.75 19.5v-.75a7.5 7.5 0 00-7.5-7.5H4.5m0-6.75h.75c7.87 0 14.25 6.38 14.25 14.25v.75M6 18.75a.75.75 0 11-1.5 0 .75.75 0 011.5 0z" />
               </svg>
            </button>
        </div>

        {/* Side Panel (Collapsible) */}
        {showSidebar && (
            <div className="w-48 bg-[#252526] border-r border-[#1e1e1e] flex flex-col">
                <div className="p-2 text-xs uppercase tracking-wider text-gray-500 font-bold px-4 pt-3 mb-1">
                    {activeSideView === 'explorer' ? 'Explorer' : activeSideView === 'snippets' ? 'Snippet Library' : 'Live Share'}
                </div>
                
                {activeSideView === 'explorer' && (
                     <div className="px-2 py-2 space-y-1">
                        {files.map((file, idx) => (
                            <div 
                                key={idx}
                                onClick={() => selectFile(idx)}
                                className={`group flex items-center gap-2 text-xs py-1.5 px-3 rounded cursor-pointer transition-colors ${activeFileIndex === idx ? 'bg-[#37373d] text-white' : 'text-gray-400 hover:bg-[#2a2d2e] hover:text-gray-200'}`}
                            >
                                {getFileIcon(file.name, file.language)}
                                <span className="truncate flex-1">{file.name}</span>
                                <button 
                                    onClick={(e) => closeFile(e, idx)}
                                    className="opacity-0 group-hover:opacity-100 p-0.5 hover:bg-white/10 rounded transition-opacity"
                                    title="Close File"
                                >
                                    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-3 h-3">
                                        <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                                    </svg>
                                </button>
                            </div>
                        ))}
                     </div>
                )}

                {activeSideView === 'snippets' && (
                    <div className="flex-1 flex flex-col overflow-hidden">
                        <button 
                           onClick={saveSnippet}
                           className="mx-3 mb-3 text-[10px] bg-[#007acc] text-white py-1 px-2 rounded hover:bg-[#0062a3] transition-colors flex items-center justify-center gap-1"
                        >
                            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-3 h-3"><path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v15m7.5-7.5h-15"/></svg>
                            Save Current
                        </button>
                        
                        <div className="flex-1 overflow-y-auto custom-scrollbar px-2 space-y-1">
                            {snippets.map(snippet => (
                                <div key={snippet.id} className="group p-2 rounded hover:bg-[#37373d] text-gray-300 text-xs">
                                    <div className="flex items-center justify-between mb-1">
                                        <span className="font-bold truncate">{snippet.name}</span>
                                        <span className="text-[9px] text-gray-500 uppercase">{snippet.language}</span>
                                    </div>
                                    <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                                        <button 
                                          onClick={() => loadSnippet(snippet.code)} 
                                          className="p-1 hover:text-white hover:bg-white/10 rounded" 
                                          title="Replace Content"
                                        >
                                           <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-3 h-3"><path strokeLinecap="round" strokeLinejoin="round" d="M4.5 12.75l6 6 9-13.5"/></svg>
                                        </button>
                                        <button 
                                          onClick={() => insertSnippet(snippet.code)} 
                                          className="p-1 hover:text-white hover:bg-white/10 rounded" 
                                          title="Insert at Bottom"
                                        >
                                           <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-3 h-3"><path strokeLinecap="round" strokeLinejoin="round" d="M12 9v6m3-3H9m12 0a9 9 0 11-18 0 9 9 0 0118 0z"/></svg>
                                        </button>
                                        <button 
                                          onClick={() => deleteSnippet(snippet.id)} 
                                          className="p-1 hover:text-red-400 hover:bg-red-500/10 rounded ml-auto" 
                                          title="Delete"
                                        >
                                           <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-3 h-3"><path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12"/></svg>
                                        </button>
                                    </div>
                                </div>
                            ))}
                            {snippets.length === 0 && (
                                <div className="text-gray-600 text-[10px] text-center mt-4">No saved snippets</div>
                            )}
                        </div>
                    </div>
                )}

                {activeSideView === 'live' && (
                    <div className="flex-1 flex flex-col p-3 space-y-4">
                        {!isLive ? (
                            <>
                                <div>
                                    <label className="text-[10px] text-gray-500 uppercase tracking-wider block mb-2">Host Session</label>
                                    <button 
                                        onClick={startLiveSession}
                                        className="w-full bg-[#007acc] text-white py-1.5 px-3 rounded text-xs hover:bg-[#0062a3] transition-colors"
                                    >
                                        Start Broadcast
                                    </button>
                                </div>
                                <div className="border-t border-[#3e3e42]"></div>
                                <div>
                                    <label className="text-[10px] text-gray-500 uppercase tracking-wider block mb-2">Join Session</label>
                                    <input 
                                        type="text" 
                                        value={joinInput}
                                        onChange={(e) => setJoinInput(e.target.value)}
                                        placeholder="Enter ID..."
                                        className="w-full bg-[#1e1e1e] border border-[#3e3e42] text-white text-xs p-2 rounded mb-2 outline-none focus:border-[#007acc]"
                                    />
                                    <button 
                                        onClick={joinLiveSession}
                                        disabled={!joinInput}
                                        className="w-full bg-[#3e3e42] text-white py-1.5 px-3 rounded text-xs hover:bg-[#4e4e52] transition-colors disabled:opacity-50"
                                    >
                                        Connect
                                    </button>
                                </div>
                                <p className="text-[9px] text-gray-500 mt-2">
                                    Syncs code across browser tabs in real-time.
                                </p>
                            </>
                        ) : (
                            <>
                                <div className="bg-[#1e1e1e] p-3 rounded border border-red-900/50">
                                    <div className="flex items-center gap-2 mb-2">
                                        <span className="w-2 h-2 rounded-full bg-red-500 animate-pulse"></span>
                                        <span className="text-xs text-red-400 font-bold">LIVE ON AIR</span>
                                    </div>
                                    <div className="text-[10px] text-gray-500 uppercase mb-1">Session ID</div>
                                    <div className="text-lg font-mono text-white tracking-widest">{channelId}</div>
                                </div>
                                
                                <button 
                                    onClick={stopLiveSession}
                                    className="w-full bg-red-600/20 border border-red-600/50 text-red-400 py-1.5 px-3 rounded text-xs hover:bg-red-600 hover:text-white transition-colors"
                                >
                                    Stop Session
                                </button>
                                
                                <p className="text-[9px] text-gray-500">
                                    Changes are being broadcasted to connected peers.
                                </p>
                            </>
                        )}
                    </div>
                )}
            </div>
        )}

        {/* Content Area */}
        <div className="flex-1 flex flex-col min-w-0">
            {/* Editor Tabs & Actions */}
            <div className="flex items-center justify-between bg-[#2d2d2d] border-b border-[#1e1e1e] shrink-0">
                {/* Tabs */}
                <div className="flex overflow-x-auto no-scrollbar">
                    {files.map((file, idx) => (
                        <div 
                            key={idx}
                            onClick={() => selectFile(idx)}
                            className={`group flex items-center gap-2 px-4 py-2 text-xs border-r border-[#1e1e1e] transition-colors whitespace-nowrap cursor-pointer ${activeTab === 'code' && activeFileIndex === idx ? 'bg-[#1e1e1e] text-white border-t-2 border-t-[#007acc]' : 'text-gray-400 hover:bg-[#2d2d2d]'}`}
                        >
                            {getFileIcon(file.name, file.language)}
                            {file.name}
                            <button 
                                onClick={(e) => closeFile(e, idx)}
                                className="ml-2 opacity-0 group-hover:opacity-100 p-0.5 hover:bg-white/10 rounded transition-opacity"
                                title="Close File"
                            >
                                <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-3 h-3">
                                    <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                                </svg>
                            </button>
                        </div>
                    ))}
                    
                    {isPreviewable && (
                    <button 
                        onClick={() => setActiveTab('preview')}
                        className={`flex items-center gap-2 px-4 py-2 text-xs border-r border-[#1e1e1e] transition-colors whitespace-nowrap ${activeTab === 'preview' ? 'bg-[#1e1e1e] text-white border-t-2 border-t-[#007acc]' : 'text-gray-400 hover:bg-[#2d2d2d]'}`}
                    >
                        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" className="w-3 h-3 text-green-400">
                        <path fillRule="evenodd" d="M4.5 5.653c0-1.426 1.529-2.33 2.779-1.643l11.54 6.348c1.295.712 1.295 2.573 0 3.285L7.28 19.991c-1.25.687-2.779-.217-2.779-1.643V5.653z" clipRule="evenodd" />
                        </svg>
                        Run Preview
                    </button>
                    )}
                </div>

                {/* Actions */}
                <div className="flex items-center px-2 gap-1 shrink-0">
                    {activeTab === 'code' && onFixCode && (
                        <button 
                            onClick={() => onFixCode(activeFileIndex, internalCode)}
                            disabled={isFixing}
                            className="mr-2 flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold rounded bg-gradient-to-r from-arura-cyan to-purple-500 text-white hover:opacity-90 transition-opacity disabled:opacity-50 disabled:cursor-not-allowed"
                            title="Auto-Fix Code with AI"
                        >
                            {isFixing ? (
                                <svg className="w-3.5 h-3.5 animate-spin" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                  <path strokeLinecap="round" strokeLinejoin="round" d="M12 2v4m0 12v4M4.93 4.93l2.83 2.83m8.48 8.48l2.83 2.83M2 12h4m12 0h4M4.93 19.07l2.83-2.83m8.48-8.48l2.83-2.83" />
                                </svg>
                            ) : (
                                <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" className="w-3.5 h-3.5">
                                    <path fillRule="evenodd" d="M9.315 7.584C12.195 3.883 16.695 1.5 21.5 1.5c-1.5 4.805-3.883 9.305-7.584 12.185a1.5 1.5 0 01-2.122 0l-2.48-2.479a1.5 1.5 0 010-2.122L9.315 7.584zM2.48 19.398a1.5 1.5 0 000 2.122l2.479 2.48a1.5 1.5 0 002.122 0l2.48-2.48a1.5 1.5 0 000-2.122l-2.48-2.48a1.5 1.5 0 00-2.122 0l-2.48 2.48z" clipRule="evenodd" />
                                    <path d="M12.94 11.06a.75.75 0 00-1.06 1.06l1.59 1.59-1.59 1.59a.75.75 0 101.06 1.06l1.59-1.59 1.59 1.59a.75.75 0 101.06-1.06l-1.59-1.59 1.59-1.59a.75.75 0 00-1.06-1.06l-1.59 1.59-1.59-1.59z" />
                                </svg>
                            )}
                            {isFixing ? 'Fixing...' : 'Fix code with AI'}
                        </button>
                    )}
                    {activeTab === 'preview' && (
                        <div className="flex items-center bg-[#1e1e1e] rounded-md px-1 mr-2 border border-[#3e3e42]">
                            <button 
                                onClick={() => setPreviewMode('desktop')}
                                className={`p-1 rounded transition-colors ${previewMode === 'desktop' ? 'text-arura-cyan' : 'text-gray-500 hover:text-gray-300'}`}
                                title="Desktop View"
                            >
                                <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-4 h-4">
                                    <path strokeLinecap="round" strokeLinejoin="round" d="M9 17.25v1.007a3 3 0 01-.879 2.122L7.5 21h9l-.621-.621A3 3 0 0115 18.257V17.25m6-12V15a2.25 2.25 0 01-2.25 2.25H5.25A2.25 2.25 0 013 15V5.25m18 0A2.25 2.25 0 0018.75 3H5.25A2.25 2.25 0 003 5.25m18 0V12a2.25 2.25 0 01-2.25 2.25H5.25A2.25 2.25 0 013 12V5.25" />
                                </svg>
                            </button>
                            <button 
                                onClick={() => setPreviewMode('tablet')}
                                className={`p-1 rounded transition-colors ${previewMode === 'tablet' ? 'text-arura-cyan' : 'text-gray-500 hover:text-gray-300'}`}
                                title="Tablet View"
                            >
                                <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-4 h-4">
                                    <path strokeLinecap="round" strokeLinejoin="round" d="M10.5 1.5H8.25A2.25 2.25 0 006 3.75v16.5a2.25 2.25 0 002.25 2.25h7.5A2.25 2.25 0 0018 20.25V3.75a2.25 2.25 0 00-2.25-2.25H13.5m-3 0V3h3V1.5m-3 0h3m-3 18.75h3" />
                                </svg>
                            </button>
                            <button 
                                onClick={() => setPreviewMode('mobile')}
                                className={`p-1 rounded transition-colors ${previewMode === 'mobile' ? 'text-arura-cyan' : 'text-gray-500 hover:text-gray-300'}`}
                                title="Mobile View"
                            >
                                <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-4 h-4">
                                    <path strokeLinecap="round" strokeLinejoin="round" d="M10.5 1.5H8.25A2.25 2.25 0 006 3.75v16.5a2.25 2.25 0 002.25 2.25h7.5A2.25 2.25 0 0018 20.25V3.75a2.25 2.25 0 00-2.25-2.25H13.5m-3 0V3h3V1.5m-3 0h3m-3 18.75h3" />
                                </svg>
                            </button>
                        </div>
                    )}
                    {/* Layout Mode Toggles */}
                    <div className="flex items-center bg-[#1e1e1e] rounded-md p-0.5 mr-2 border border-[#3e3e42] gap-0.5 select-none shrink-0">
                        <button 
                            onClick={() => setLayoutMode('editor')}
                            className={`px-1.5 py-0.5 text-[9px] font-bold rounded transition-colors ${layoutMode === 'editor' ? 'bg-[#3e3e42] text-arura-cyan' : 'text-gray-500 hover:text-gray-300'}`}
                            title="Editor Only"
                        >
                            CODE
                        </button>
                        <button 
                            onClick={() => setLayoutMode('split')}
                            className={`px-1.5 py-0.5 text-[9px] font-bold rounded transition-colors ${layoutMode === 'split' ? 'bg-[#3e3e42] text-arura-cyan' : 'text-gray-500 hover:text-gray-300'}`}
                            title="Split View (Side-by-Side)"
                        >
                            SPLIT
                        </button>
                        <button 
                            onClick={() => setLayoutMode('preview')}
                            className={`px-1.5 py-0.5 text-[9px] font-bold rounded transition-colors ${layoutMode === 'preview' ? 'bg-[#3e3e42] text-arura-cyan' : 'text-gray-500 hover:text-gray-300'}`}
                            title="Preview Only"
                        >
                            PREVIEW
                        </button>
                    </div>

                    <button 
                        onClick={() => setIsFullscreen(!isFullscreen)}
                        className={`p-1.5 rounded hover:bg-[#3e3e42] transition-colors ${isFullscreen ? 'text-arura-cyan' : 'text-gray-400 hover:text-white'}`}
                        title={isFullscreen ? "Exit Fullscreen" : "Enter Fullscreen"}
                    >
                        <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-4 h-4">
                            <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 3.75v4.5m0-4.5h4.5m-4.5 0L9 9M3.75 20.25v-4.5m0 4.5h4.5m-4.5 0L9 15M20.25 3.75h-4.5m4.5 0v4.5m0-4.5L15 9m5.25 11.25h-4.5m4.5 0v-4.5m0 4.5L15 15" />
                        </svg>
                    </button>

                    {(activeTab === 'preview' || layoutMode === 'split') && (
                        <button 
                            onClick={() => setRefreshKey(prev => prev + 1)}
                            className="p-1.5 text-gray-400 hover:text-white rounded hover:bg-[#3e3e42] transition-colors"
                            title="Refresh Preview"
                        >
                            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-4 h-4">
                                <path strokeLinecap="round" strokeLinejoin="round" d="M16.023 9.348h4.992v-.001M2.985 19.644v-4.992m0 0h4.992m-4.993 0l3.181 3.183a8.25 8.25 0 0013.803-3.7M4.031 9.865a8.25 2.25 0 0113.803-3.7l3.181 3.182m0-4.991v4.99" />
                            </svg>
                        </button>
                    )}

                    <button 
                        onClick={handleDownload}
                        className="p-1.5 text-gray-400 hover:text-white rounded hover:bg-[#3e3e42] transition-colors"
                        title="Save Code"
                    >
                        <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-4 h-4">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M3 16.5v2.25A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75V16.5M16.5 12L12 16.5m0 0L7.5 12m4.5 4.5V3" />
                        </svg>
                    </button>

                    <button 
                    onClick={handleCopy}
                    className="p-1.5 text-gray-400 hover:text-white rounded hover:bg-[#3e3e42] transition-colors relative"
                    title="Copy Code"
                    >
                    {copied ? (
                        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" className="w-4 h-4 text-green-400">
                        <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                        </svg>
                    ) : (
                        <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-4 h-4">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 17.25v3.375c0 .621-.504 1.125-1.125 1.125h-9.75a1.125 1.125 0 01-1.125-1.125V7.875c0-.621.504-1.125 1.125-1.125H6.75a9.06 9.06 0 011.5.124m7.5 10.376h3.375c.621 0 1.125-.504 1.125-1.125V11.25c0-4.46-3.243-8.161-7.5-8.876a9.06 9.06 0 00-1.5-.124H9.375c-.621 0-1.125.504-1.125 1.125v3.5m7.5 10.375H9.375a1.125 1.125 0 01-1.125-1.125v-9.25m12 6.625v-1.875a3.375 3.375 0 00-3.375-3.375h-1.5a1.125 1.125 0 01-1.125-1.125v-1.5a3.375 3.375 0 00-3.375-3.375H9.75" />
                        </svg>
                    )}
                    </button>
                </div>
            </div>

            {/* Split, Editor or Preview Container */}
            <div className="flex-1 flex flex-col overflow-hidden">
                <div className="flex-1 flex flex-col lg:flex-row overflow-hidden relative">
                    {/* Code Editor Part */}
                    {(layoutMode === 'editor' || layoutMode === 'split') && (
                        <div className={`flex flex-col min-w-0 h-full overflow-hidden ${layoutMode === 'split' ? 'flex-1 lg:w-1/2 border-r border-[#3e3e42]' : 'w-full'}`}>
                            {/* Standard Editor content */}
                            <div className="relative bg-[#1e1e1e] flex-1 overflow-auto custom-scrollbar">
                                <div className="flex min-h-full min-w-max">
                                    {/* Line Numbers */}
                                    <div className="sticky left-0 z-10 flex flex-col items-end px-3 py-4 text-gray-600 bg-[#1e1e1e] border-r border-[#3e3e42] select-none text-xs leading-5 min-w-[3rem]">
                                        {lines.map((_, i) => (
                                            <span key={i} className="hover:text-[#c5c5c5]">{i + 1}</span>
                                        ))}
                                    </div>
                                    
                                    {/* Code Content */}
                                    <div className="relative min-w-[800px] flex-1">
                                        <textarea 
                                            value={internalCode}
                                            onChange={(e) => setInternalCode(e.target.value)}
                                            className="absolute inset-0 w-full h-full p-4 text-[#d4d4d4] text-xs md:text-sm leading-5 font-mono bg-transparent outline-none resize-none whitespace-pre overflow-x-auto"
                                            spellCheck={false}
                                        />
                                    </div>
                                </div>
                            </div>
                        </div>
                    )}

                    {/* Live Preview Part */}
                    {(layoutMode === 'preview' || layoutMode === 'split') && (
                        <div className={`flex flex-col h-full bg-[#1e1e1e] overflow-hidden ${layoutMode === 'split' ? 'flex-1 lg:w-1/2' : 'w-full'}`}>
                            {/* Toolbar for Split View Refresh/Width options if inside Split view */}
                            {layoutMode === 'split' && (
                                <div className="flex items-center justify-between px-3 py-1 bg-[#1e1e1e] border-b border-[#3e3e42] text-[10px] text-gray-400 select-none shrink-0">
                                    <div className="flex items-center gap-2">
                                        <span className="w-1.5 h-1.5 bg-green-500 rounded-full animate-pulse"></span>
                                        <span className="font-semibold text-gray-300">Live Reload Running / ដំណើរការទិដ្ឋភាពផ្ទាល់</span>
                                    </div>
                                    <div className="flex items-center gap-2">
                                        <button 
                                            onClick={() => setRefreshKey(prev => prev + 1)}
                                            className="p-1 text-gray-400 hover:text-white rounded hover:bg-[#3e3e42] transition-colors"
                                            title="Force Refresh Preview"
                                        >
                                            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-3.5 h-3.5">
                                                <path strokeLinecap="round" strokeLinejoin="round" d="M16.023 9.348h4.992v-.001M2.985 19.644v-4.992m0 0h4.992m-4.993 0l3.181 3.183a8.25 8.25 0 0013.803-3.7M4.031 9.865a8.25 2.25 0 0113.803-3.7l3.181 3.182m0-4.991v4.99" />
                                            </svg>
                                        </button>
                                    </div>
                                </div>
                            )}

                            <div className="flex-1 bg-[#f0f0f0] flex justify-center overflow-auto p-4 transition-all duration-500 relative">
                                <div 
                                    className="bg-white shadow-2xl transition-all duration-500 overflow-hidden relative"
                                    style={{ 
                                        width: layoutMode === 'split' ? '100%' : getDeviceWidth(), 
                                        height: previewMode === 'desktop' ? '100%' : '667px',
                                        maxHeight: '100%' 
                                    }}
                                >
                                    <iframe 
                                        key={refreshKey}
                                        srcDoc={getPreviewContent()}
                                        className="w-full h-full border-none"
                                        title="Preview"
                                        sandbox="allow-scripts allow-same-origin"
                                    />
                                    {/* Device Frame Overlay for Mobile/Tablet */}
                                    {previewMode !== 'desktop' && layoutMode !== 'split' && (
                                        <div className="absolute inset-x-0 top-0 h-6 bg-gray-800 flex items-center justify-center gap-1">
                                            <div className="w-1 h-1 rounded-full bg-gray-600" />
                                            <div className="w-8 h-1 rounded-full bg-gray-600" />
                                        </div>
                                    )}
                                </div>
                            </div>
                        </div>
                    )}
                </div>

                {/* Captured Output Console Drawer (VS Code Terminal Style) */}
                {isConsoleOpen && (
                    <div className="h-44 bg-[#0c0c0e] border-t border-[#3e3e42] flex flex-col shrink-0">
                        {/* Terminal Toolbar */}
                        <div className="flex items-center justify-between px-4 py-1.5 bg-[#18181c] border-b border-[#3e3e42] text-[10px] text-gray-400 select-none">
                            <div className="flex items-center gap-3">
                                <span className="font-bold uppercase tracking-wider text-white">Console Output Log / ផ្ទាំងលទ្ធផល Console</span>
                                <span className="bg-red-500/20 text-red-400 px-1.5 py-0.2 rounded font-semibold">
                                    {consoleLogs.filter(l => l.type === 'error').length} Errors
                                </span>
                            </div>
                            <div className="flex items-center gap-2">
                                <button 
                                    onClick={() => setConsoleLogs([])}
                                    className="px-2 py-0.5 hover:text-white bg-white/5 rounded transition-colors hover:bg-white/10 text-[9px]"
                                >
                                    Clear Log
                                </button>
                                <button 
                                    onClick={() => setIsConsoleOpen(false)}
                                    className="p-1 hover:text-white transition-colors"
                                >
                                    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-3.5 h-3.5">
                                        <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                                    </svg>
                                </button>
                            </div>
                        </div>
                        {/* Terminal Body */}
                        <div className="flex-1 overflow-y-auto p-3 font-mono text-[11px] space-y-1.5 select-text custom-scrollbar bg-[#050507]">
                            {consoleLogs.map((log, index) => (
                                <div key={index} className={`flex items-start gap-2 ${log.type === 'error' ? 'text-red-400 bg-red-500/5 px-2 py-0.5 rounded' : 'text-emerald-400'}`}>
                                    <span className="text-gray-600 shrink-0 select-none">[{log.timestamp}]</span>
                                    <span className="shrink-0 select-none">{log.type === 'error' ? '❌' : '⚡'}</span>
                                    <span className="whitespace-pre-wrap break-all">{log.text}</span>
                                </div>
                            ))}
                            {consoleLogs.length === 0 && (
                                <div className="text-gray-600 italic text-center py-4">No console logs or errors captured yet. Run preview to see logs!</div>
                            )}
                        </div>
                    </div>
                )}
            </div>

            {/* Status Bar */}
            <div 
                className="flex items-center justify-between px-3 py-1 bg-[#007acc] hover:bg-[#006cb3] text-white text-[10px] shrink-0 cursor-pointer select-none transition-colors"
                onClick={() => setIsConsoleOpen(!isConsoleOpen)}
                title="Click to toggle Console Output drawer"
            >
                <div className="flex gap-3">
                    <span className="flex items-center gap-1">
                    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" className="w-3 h-3">
                        <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM6.75 9.25a.75.75 0 000 1.5h6.5a.75.75 0 000-1.5h-6.5z" clipRule="evenodd" />
                    </svg>
                    master*
                    </span>
                    <span className="flex items-center gap-1.5">
                        <span className={`w-1.5 h-1.5 rounded-full ${consoleLogs.some(l => l.type === 'error') ? 'bg-red-400 animate-pulse' : 'bg-green-400'}`} />
                        {consoleLogs.filter(l => l.type === 'error').length} errors, {consoleLogs.filter(l => l.type === 'log').length} logs
                    </span>
                </div>
                <div className="flex gap-3">
                    <span>Ln {lines.length}, Col 1</span>
                    <span>UTF-8</span>
                    <span>{language.toUpperCase()}</span>
                    <span className="hidden md:inline">Prettier</span>
                    {isLive && <span>📡 LIVE</span>}
                    <span>📢 Toggle Console</span>
                </div>
            </div>
        </div>

      </div>
    </div>
  );
};
