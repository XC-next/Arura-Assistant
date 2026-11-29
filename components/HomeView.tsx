
import React, { useState, useEffect } from 'react';
import { AruraState, AppView } from '../types';
import { AruraOrb } from './AruraOrb';

interface HomeViewProps {
  onStartChat: () => void;
  onViewDashboard: () => void;
  onViewCommunity: () => void;
  onViewTaskManager: () => void;
}

export const HomeView: React.FC<HomeViewProps> = ({ onStartChat, onViewDashboard, onViewCommunity, onViewTaskManager }) => {
  const [isLoading, setIsLoading] = useState(true);
  const [loadingStep, setLoadingStep] = useState(0);

  useEffect(() => {
    // Check if we've already shown the intro in this session to avoid repetition
    const hasLoaded = sessionStorage.getItem('arura_intro_shown');
    
    // Sequence timing config
    const steps = [
      { time: 800 },   // 0: Initializing
      { time: 1500 },  // 1: Connecting
      { time: 1000 },  // 2: Verifying
      { time: 800 }    // 3: Ready
    ];

    // If already loaded once, make it much faster
    const speedMultiplier = hasLoaded ? 0.3 : 1;

    let currentStep = 0;
    let timer: ReturnType<typeof setTimeout>;

    const runSequence = () => {
      if (currentStep >= steps.length) {
        setIsLoading(false);
        sessionStorage.setItem('arura_intro_shown', 'true');
        return;
      }

      setLoadingStep(currentStep);
      timer = setTimeout(() => {
        currentStep++;
        runSequence();
      }, steps[currentStep].time * speedMultiplier);
    };

    runSequence();

    return () => clearTimeout(timer);
  }, []);

  const getLoadingText = () => {
    switch (loadingStep) {
      case 0: return "INITIALIZING SYSTEM PROTOCOLS...";
      case 1: return "ESTABLISHING SECURE NEURAL LINK...";
      case 2: return "CALIBRATING VISUAL INTERFACE...";
      case 3: return "SYSTEM ONLINE.";
      default: return "STANDING BY...";
    }
  };

  const getLoadingProgress = () => {
     return Math.min(((loadingStep + 1) / 4) * 100, 100);
  };

  const getOrbState = () => {
      if (loadingStep === 1) return AruraState.LISTENING; // Red scan
      if (loadingStep === 2) return AruraState.THINKING; // Purple process
      if (loadingStep === 3) return AruraState.SPEAKING; // Cyan ready
      return AruraState.IDLE;
  };

  if (isLoading) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center bg-black z-50 absolute inset-0 overflow-hidden">
         {/* Background Grid */}
         <div className="absolute inset-0 pointer-events-none opacity-20 animate-[pulse_4s_ease-in-out_infinite]" 
              style={{ 
                backgroundImage: 'linear-gradient(rgba(0, 243, 255, 0.1) 1px, transparent 1px), linear-gradient(90deg, rgba(0, 243, 255, 0.1) 1px, transparent 1px)',
                backgroundSize: '50px 40px'
              }}
         />

         {/* Orb Container */}
         <div className="scale-125 mb-16 relative">
            <div className="absolute inset-0 bg-arura-cyan/10 blur-xl rounded-full animate-pulse" />
            <AruraOrb state={getOrbState()} />
         </div>
         
         {/* Progress Bar */}
         <div className="w-64 md:w-96 h-1 bg-gray-900 border border-gray-800 rounded-full overflow-hidden mb-6 relative shadow-[0_0_5px_rgba(0,0,0,0.5)]">
            <div 
              className="h-full bg-gradient-to-r from-blue-500 via-arura-cyan to-white transition-all duration-300 ease-linear shadow-[0_0_8px_#00f3ff]" 
              style={{ width: `${getLoadingProgress()}%` }}
            />
         </div>

         {/* Status Text */}
         <div className="h-8 flex flex-col items-center">
            <div className="text-arura-cyan font-display text-sm md:text-base tracking-[0.2em] animate-pulse whitespace-nowrap">
                {getLoadingText()}
            </div>
            <div className="text-[10px] text-gray-600 font-mono mt-2">
                PROCESS_ID: {Math.floor(Math.random() * 99999).toString().padStart(5, '0')} // MEM: {Math.floor(getLoadingProgress())}%
            </div>
         </div>
      </div>
    );
  }

  return (
    <div className="flex-1 flex flex-col items-center justify-center p-6 text-center animate-in zoom-in-95 fade-in duration-700">
      <div className="mb-10 scale-110 hover:scale-125 transition-transform duration-700 cursor-pointer">
        <AruraOrb state={AruraState.IDLE} />
      </div>
      
      <h1 className="text-4xl md:text-6xl font-display font-bold text-transparent bg-clip-text bg-gradient-to-r from-arura-cyan via-white to-purple-500 drop-shadow-[0_0_10px_rgba(0,243,255,0.3)] mb-2 md:mb-4">
        ARURA
      </h1>
      
      <p className="text-gray-300 text-base md:text-lg max-w-lg mb-8 md:mb-12 font-sans font-medium tracking-wide">
        Advanced Reactive User Response Agent <br/>
        <span className="text-[10px] md:text-xs font-bold uppercase tracking-[0.3em] opacity-80 text-arura-cyan">System Ready • v2.5.0 • Neural Link Active</span>
      </p>

      <div className="grid grid-cols-2 gap-3 md:gap-4 w-full max-w-2xl px-2">
        <button 
          onClick={onStartChat}
          className="group relative overflow-hidden p-4 md:p-6 rounded-xl md:rounded-2xl bg-arura-panel border border-arura-cyan/20 hover:border-arura-cyan transition-all hover:shadow-[0_0_20px_rgba(0,243,255,0.2)] hover:scale-[1.02]"
        >
          <div className="absolute inset-0 bg-gradient-to-br from-arura-cyan/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
          <h3 className="text-base md:text-xl font-display font-bold text-arura-cyan mb-1 md:mb-2 group-hover:tracking-wider transition-all">INITIATE CHAT</h3>
          <p className="text-xs md:text-sm text-gray-300 font-medium hidden sm:block">Start a new secure session with the core AI.</p>
        </button>

        <button 
          onClick={onViewDashboard}
          className="group relative overflow-hidden p-4 md:p-6 rounded-xl md:rounded-2xl bg-arura-panel border border-purple-500/20 hover:border-purple-500 transition-all hover:shadow-[0_0_20px_rgba(168,85,247,0.2)] hover:scale-[1.02]"
        >
           <div className="absolute inset-0 bg-gradient-to-br from-purple-500/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
           <h3 className="text-base md:text-xl font-display font-bold text-purple-400 mb-1 md:mb-2 group-hover:tracking-wider transition-all">SYSTEM STATUS</h3>
           <p className="text-xs md:text-sm text-gray-300 font-medium hidden sm:block">View performance metrics and logs.</p>
        </button>
        
        <button 
          onClick={onViewCommunity}
          className="group relative overflow-hidden p-4 md:p-6 rounded-xl md:rounded-2xl bg-arura-panel border border-green-500/20 hover:border-green-500 transition-all hover:shadow-[0_0_20px_rgba(34,197,94,0.2)] hover:scale-[1.02]"
        >
           <div className="absolute inset-0 bg-gradient-to-br from-green-500/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
           <h3 className="text-base md:text-xl font-display font-bold text-green-400 mb-1 md:mb-2 group-hover:tracking-wider transition-all">COMMUNITY</h3>
           <p className="text-xs md:text-sm text-gray-300 font-medium hidden sm:block">Explore and share open-source projects.</p>
        </button>
        
        <button 
          onClick={onViewTaskManager}
          className="group relative overflow-hidden p-4 md:p-6 rounded-xl md:rounded-2xl bg-arura-panel border border-yellow-500/20 hover:border-yellow-500 transition-all hover:shadow-[0_0_20px_rgba(234,179,8,0.2)] hover:scale-[1.02]"
        >
           <div className="absolute inset-0 bg-gradient-to-br from-yellow-500/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
           <h3 className="text-base md:text-xl font-display font-bold text-yellow-400 mb-1 md:mb-2 group-hover:tracking-wider transition-all">TASK MANAGER</h3>
           <p className="text-xs md:text-sm text-gray-300 font-medium hidden sm:block">AI-assisted scheduling and reminders.</p>
        </button>
      </div>
      
      <div className="mt-16 flex gap-8 opacity-50">
          <div className="flex flex-col items-center gap-1">
             <span className="text-xs font-display text-arura-cyan">REACT</span>
             <div className="w-1 h-1 bg-arura-cyan rounded-full"></div>
          </div>
          <div className="flex flex-col items-center gap-1">
             <span className="text-xs font-display text-purple-500">GEMINI 2.5</span>
             <div className="w-1 h-1 bg-purple-500 rounded-full"></div>
          </div>
          <div className="flex flex-col items-center gap-1">
             <span className="text-xs font-display text-blue-500">TYPESCRIPT</span>
             <div className="w-1 h-1 bg-blue-500 rounded-full"></div>
          </div>
      </div>
    </div>
  );
};
