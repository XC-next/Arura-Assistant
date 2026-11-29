
import React, { useState, useEffect, useRef } from 'react';
import { AruraOrb } from './AruraOrb';
import { AruraState } from '../types';
import { LiveSession } from '../services/geminiService';
import { VSCodeEditor } from './VSCodeEditor';

interface LiveChatViewProps {
  onClose: () => void;
}

export const LiveChatView: React.FC<LiveChatViewProps> = ({ onClose }) => {
  const [connectionState, setConnectionState] = useState<'idle' | 'connecting' | 'connected' | 'speaking' | 'error'>('idle');
  const [selectedLanguage, setSelectedLanguage] = useState('English');
  const liveSessionRef = useRef<LiveSession | null>(null);
  
  // Code Display State
  const [codePayload, setCodePayload] = useState<{ code: string; language: string } | null>(null);
  const [isCodeModalOpen, setIsCodeModalOpen] = useState(false);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (liveSessionRef.current) {
        liveSessionRef.current.disconnect();
      }
    };
  }, []);

  const getOrbState = () => {
    switch (connectionState) {
      case 'connecting': return AruraState.THINKING;
      case 'connected': return AruraState.LISTENING;
      case 'speaking': return AruraState.SPEAKING;
      case 'error': return AruraState.IDLE;
      default: return AruraState.IDLE;
    }
  };

  const getStatusText = () => {
    switch (connectionState) {
      case 'idle': return "READY TO CONNECT";
      case 'connecting': return "ESTABLISHING UPLINK...";
      case 'connected': return "LISTENING...";
      case 'speaking': return "VOICE TRANSMISSION ACTIVE";
      case 'error': return "CONNECTION FAILED";
      default: return "OFFLINE";
    }
  };

  const toggleConnection = async () => {
    if (connectionState === 'idle' || connectionState === 'error') {
      // Connect
      const session = new LiveSession(
        (newState) => {
            setConnectionState(newState);
        },
        // Callback for Code Generation
        (code, lang) => {
            setCodePayload({ code, language: lang });
            setIsCodeModalOpen(true);
        }
      );
      
      liveSessionRef.current = session;
      
      try {
        await session.connect();
      } catch (e) {
        console.error(e);
        setConnectionState('error');
      }

    } else {
      // Disconnect
      liveSessionRef.current?.disconnect();
      liveSessionRef.current = null;
      setConnectionState('idle');
    }
  };

  return (
    <div className="flex-1 flex flex-col items-center justify-center p-6 h-full relative overflow-hidden bg-black">
      
      {/* Background Ambience */}
      <div className="absolute inset-0 pointer-events-none">
         <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,_rgba(0,243,255,0.05),_transparent_70%)]" />
         <div className="absolute bottom-0 left-0 right-0 h-1/3 bg-gradient-to-t from-arura-cyan/5 to-transparent" />
      </div>

      {/* Code Editor Modal (Live Overlay) */}
      {isCodeModalOpen && codePayload && (
          <div className="absolute inset-4 md:inset-10 z-50 bg-black/90 backdrop-blur-xl border border-arura-cyan/30 rounded-xl shadow-[0_0_50px_rgba(0,243,255,0.2)] flex flex-col animate-in zoom-in-95 duration-300">
              <div className="flex items-center justify-between p-4 border-b border-white/10">
                  <div className="flex items-center gap-3">
                      <div className="flex items-center gap-2 text-arura-cyan">
                          <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-5 h-5">
                              <path strokeLinecap="round" strokeLinejoin="round" d="M17.25 6.75L22.5 12l-5.25 5.25m-10.5 0L1.5 12l5.25-5.25m7.5-3l-4.5 21" />
                          </svg>
                          <span className="font-display tracking-widest text-sm">LIVE CODE GENERATION</span>
                      </div>
                      <span className="text-xs text-gray-500 uppercase px-2 py-0.5 rounded bg-white/5">{codePayload.language}</span>
                  </div>
                  <button 
                      onClick={() => setIsCodeModalOpen(false)}
                      className="p-2 hover:bg-white/10 rounded-full text-gray-400 hover:text-white transition-colors"
                  >
                      <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-6 h-6">
                          <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                      </svg>
                  </button>
              </div>
              <div className="flex-1 overflow-auto p-4 custom-scrollbar">
                  <VSCodeEditor code={codePayload.code} language={codePayload.language} />
              </div>
          </div>
      )}

      {/* Header Controls */}
      <div className="absolute top-6 left-6 right-6 flex justify-between items-start z-20">
         <div className="flex flex-col">
            <h2 className="text-2xl font-display font-bold text-arura-cyan tracking-widest">LIVE UPLINK</h2>
            <span className="text-[10px] text-gray-500 font-mono">REAL-TIME AUDIO PROTOCOL</span>
         </div>

         <div className="flex items-center gap-4">
             {/* Language Selector */}
             <div className="relative group">
                <select 
                  value={selectedLanguage}
                  onChange={(e) => {
                    if (connectionState === 'idle' || connectionState === 'error') {
                        setSelectedLanguage(e.target.value);
                    } else {
                        // Ideally we would update session config, but for now user must reconnect
                        alert("Please disconnect to change language protocol.");
                    }
                  }}
                  className="bg-black/50 border border-arura-cyan/30 text-arura-cyan text-xs font-display tracking-widest uppercase py-2 px-4 rounded outline-none appearance-none hover:bg-arura-cyan/10 transition-colors disabled:opacity-50"
                  disabled={connectionState !== 'idle' && connectionState !== 'error'}
                >
                    <option value="English">Protocol: English</option>
                    <option value="Khmer">Protocol: Khmer</option>
                </select>
                <div className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none text-arura-cyan">
                    <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7"/></svg>
                </div>
             </div>
             
             {/* Show Code Button (if code exists but modal closed) */}
             {codePayload && !isCodeModalOpen && (
                 <button 
                    onClick={() => setIsCodeModalOpen(true)}
                    className="p-2 text-arura-cyan hover:bg-arura-cyan/10 rounded border border-arura-cyan/30 animate-pulse"
                    title="View Generated Code"
                 >
                     <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-6 h-6">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M14.25 9.75L16.5 12l-2.25 2.25m-4.5 0L7.5 12l2.25-2.25M6 20.25h12A2.25 2.25 0 0020.25 18V6A2.25 2.25 0 0018 3.75H6A2.25 2.25 0 003.75 6v12A2.25 2.25 0 006 20.25z" />
                     </svg>
                 </button>
             )}

             <button 
                onClick={onClose}
                className="flex items-center gap-2 px-3 py-1.5 rounded-lg border border-white/10 bg-white/5 text-gray-400 hover:text-white hover:border-arura-cyan/40 hover:bg-arura-cyan/10 transition-all font-display text-xs tracking-wider"
                title="Exit Live Mode"
             >
                <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-4 h-4">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M9 15L3 9m0 0l6-6M3 9h12a6 6 0 010 12h-3" />
                </svg>
                BACK
             </button>
         </div>
      </div>

      {/* Main Orb Visualizer */}
      <div className="relative z-10 flex flex-col items-center">
         <div className={`transition-all duration-700 ${connectionState === 'speaking' ? 'scale-125' : 'scale-100'}`}>
            <AruraOrb state={getOrbState()} />
         </div>

         {/* Status Text */}
         <div className="mt-12 text-center space-y-2">
            <div className={`text-xl font-display tracking-[0.3em] ${connectionState === 'error' ? 'text-red-500' : 'text-arura-cyan'} animate-pulse`}>
                {getStatusText()}
            </div>
            {connectionState === 'connected' && (
                <p className="text-xs text-gray-500 font-sans tracking-wide">Listening for voice input...</p>
            )}
            {connectionState === 'speaking' && (
                <div className="flex justify-center gap-1 h-4 items-end">
                    {[...Array(5)].map((_, i) => (
                        <div key={i} className="w-1 bg-arura-cyan animate-[pulse_0.5s_ease-in-out_infinite]" style={{ height: `${Math.random() * 100}%`, animationDelay: `${i * 0.1}s` }} />
                    ))}
                </div>
            )}
         </div>
      </div>

      {/* Bottom Controls */}
      <div className="absolute bottom-12 flex items-center justify-center gap-6 z-20">
         <button
            onClick={toggleConnection}
            className={`w-20 h-20 rounded-full border-2 flex items-center justify-center transition-all duration-300 shadow-[0_0_30px_rgba(0,0,0,0.5)]
              ${connectionState === 'idle' || connectionState === 'error' 
                 ? 'border-arura-cyan bg-arura-cyan/10 text-arura-cyan hover:bg-arura-cyan hover:text-black hover:scale-110' 
                 : 'border-red-500 bg-red-500/20 text-red-500 hover:bg-red-500 hover:text-black hover:scale-110'
              }
            `}
         >
            {connectionState === 'idle' || connectionState === 'error' ? (
                <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-8 h-8">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M12 18.75a6 6 0 006-6v-1.5m-6 7.5a6 6 0 01-6-6v-1.5m6 7.5v3.75m-3.75 0h7.5M12 15.75a3 3 0 01-3-3V4.5a3 3 0 116 0v8.25a3 3 0 01-3 3z" />
                </svg>
            ) : (
                <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-8 h-8">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M18.364 18.364A9 9 0 005.636 5.636m12.728 12.728A9 9 0 015.636 5.636m12.728 12.728L5.636 5.636" />
                </svg>
            )}
         </button>
      </div>
      
      {/* Decorative Elements */}
      <div className="absolute bottom-12 left-12 hidden md:block">
         <div className="w-32 h-px bg-arura-cyan/30 mb-2" />
         <div className="text-[9px] text-gray-500 font-mono">LATENCY: &lt;50ms</div>
         <div className="text-[9px] text-gray-500 font-mono">BANDWIDTH: STABLE</div>
      </div>
      
      <div className="absolute bottom-12 right-12 hidden md:block text-right">
         <div className="w-32 h-px bg-arura-cyan/30 mb-2 ml-auto" />
         <div className="text-[9px] text-gray-500 font-mono">AUDIO: 24kHz / 16-BIT</div>
         <div className="text-[9px] text-gray-500 font-mono">ENCRYPTION: AES-256</div>
      </div>
    </div>
  );
};
