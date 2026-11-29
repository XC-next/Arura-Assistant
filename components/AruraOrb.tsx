import React from 'react';
import { AruraState } from '../types';

interface AruraOrbProps {
  state: AruraState;
  avatarId?: string;
}

export const AruraOrb: React.FC<AruraOrbProps> = ({ state, avatarId = 'orb-default' }) => {
  // Determine colors and animation speeds based on state
  const getOrbColor = () => {
    switch (state) {
      case AruraState.LISTENING: return '#ff3b30'; // Red/Orange for listening input
      case AruraState.THINKING: return '#a855f7'; // Bright Purple for processing
      case AruraState.SPEAKING: return '#00f3ff'; // Cyan for output
      case AruraState.IDLE: default: return '#ffffff'; // White/Idle
    }
  };

  const color = getOrbColor();

  // --- AVATAR VARIANTS ---

  // 1. DEFAULT ORB
  if (avatarId === 'orb-default') {
    const getRingClass = (index: number) => {
      const base = "absolute border border-current rounded-full opacity-60";
      
      if (state === AruraState.THINKING) {
        const direction = index % 2 === 0 ? 'animate-[spin_12s_linear_infinite]' : 'animate-[spin_10s_linear_infinite_reverse]';
        return `${base} ${direction} opacity-60`;
      }
      
      if (state === AruraState.LISTENING) {
        return `${base} transition-transform duration-500 scale-105 opacity-70 shadow-[0_0_10px_currentColor]`;
      }
  
      if (state === AruraState.SPEAKING) {
        return `${base} animate-pulse duration-1000`;
      }
      
      return `${base} transition-all duration-1000 transform scale-100 opacity-30`;
    };

    return (
      <div className="relative w-32 h-32 flex items-center justify-center pointer-events-none select-none">
        <div 
          className="absolute w-16 h-16 rounded-full blur-lg transition-all duration-700"
          style={{ 
            backgroundColor: color, 
            opacity: state === AruraState.IDLE ? 0.1 : 0.3,
            transform: state === AruraState.LISTENING ? 'scale(1.1)' : (state === AruraState.THINKING ? 'scale(1.05)' : 'scale(1)')
          }}
        />
        <div 
          className="relative w-14 h-14 bg-black rounded-full border flex items-center justify-center z-10 overflow-hidden transition-all duration-700"
          style={{ 
            borderColor: color,
            boxShadow: `0 0 ${state === AruraState.THINKING ? '10px' : '5px'} ${color}`
          }}
        >
          <div 
            className={`w-10 h-10 rounded-full opacity-70 transition-all duration-500 
              ${state === AruraState.SPEAKING ? 'scale-95' : 'scale-100'}
              ${state === AruraState.THINKING ? 'scale-95 opacity-90' : ''}
            `}
            style={{ 
              background: `radial-gradient(circle at 30% 30%, ${color}, transparent)`,
              boxShadow: `0 0 8px ${color}`
            }}
          />
          {state === AruraState.SPEAKING && (
             <div className="absolute inset-0 flex items-center justify-center gap-0.5 opacity-40">
               <div className="w-0.5 h-2 bg-black"/>
               <div className="w-0.5 h-4 bg-black"/>
               <div className="w-0.5 h-2 bg-black"/>
             </div>
          )}
        </div>
        <div className={`${getRingClass(0)} w-20 h-20 border-t-2 border-b-0`} style={{ color: color, transition: 'color 0.5s' }} />
        <div className={`${getRingClass(1)} w-24 h-24 border-l-2 border-r-0 rotate-45`} style={{ color: color, transition: 'color 0.5s' }} />
        <div className={`${getRingClass(2)} w-28 h-28 border-dashed border-1`} style={{ color: color, transition: 'color 0.5s' }} />
      </div>
    );
  }

  // 2. CYBER HEX
  if (avatarId === 'cyber-hex') {
     return (
        <div className="relative w-32 h-32 flex items-center justify-center animate-float pointer-events-none select-none">
           {/* Hexagon Background Glow */}
           <div className="absolute w-20 h-20 bg-current blur-xl opacity-20 transition-all duration-500" style={{ color }} />
           
           {/* Rotating Hexagons */}
           <div className="absolute w-24 h-24 border border-current opacity-20 animate-[spin_30s_linear_infinite]" 
                style={{ color, clipPath: 'polygon(50% 0%, 100% 25%, 100% 75%, 50% 100%, 0% 75%, 0% 25%)' }} />
           
           <div className="absolute w-20 h-20 border-2 border-current opacity-30 animate-[spin_20s_linear_infinite_reverse]" 
                style={{ color, clipPath: 'polygon(50% 0%, 100% 25%, 100% 75%, 50% 100%, 0% 75%, 0% 25%)' }} />

           {/* Core */}
           <div className="relative w-12 h-12 bg-black flex items-center justify-center z-10" 
                style={{ clipPath: 'polygon(50% 0%, 100% 25%, 100% 75%, 50% 100%, 0% 75%, 0% 25%)' }}>
               <div className={`w-full h-full bg-current opacity-80 transition-all duration-300 ${state === AruraState.SPEAKING ? 'animate-pulse' : ''}`} style={{ color }} />
           </div>
        </div>
     );
  }

  // 3. FLUX CORE
  if (avatarId === 'flux-core') {
      return (
        <div className="relative w-32 h-32 flex items-center justify-center pointer-events-none select-none">
            <div className="absolute inset-0 flex items-center justify-center">
                <div className="w-24 h-24 rounded-full border border-current opacity-20 animate-[ping_3s_cubic-bezier(0,0,0.2,1)_infinite]" style={{ color }} />
                <div className="absolute w-20 h-20 rounded-full border border-current opacity-30 animate-[ping_3s_cubic-bezier(0,0,0.2,1)_infinite] delay-75" style={{ color }} />
            </div>
            
            <div className={`relative w-16 h-16 rounded-full bg-black border-2 border-current flex items-center justify-center overflow-hidden shadow-[0_0_15px_currentColor] transition-all duration-300 ${state === AruraState.SPEAKING ? 'scale-110' : 'scale-100'}`} style={{ color }}>
                <div className="absolute inset-0 bg-current opacity-20 animate-pulse" style={{ color }} />
                <div className="w-8 h-8 bg-current rounded-full blur-md" style={{ color }} />
                <div className="absolute w-full h-1 bg-current/20 top-1/2 -translate-y-1/2 animate-[spin_10s_linear_infinite]" style={{ color }} />
                <div className="absolute w-1 h-full bg-current/20 left-1/2 -translate-x-1/2 animate-[spin_10s_linear_infinite]" style={{ color }} />
            </div>
        </div>
      );
  }

  // Fallback
  return null;
};