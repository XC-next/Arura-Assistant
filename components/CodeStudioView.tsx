import React from 'react';

interface CodeStudioViewProps {
  onBack: () => void;
}

export const CodeStudioView: React.FC<CodeStudioViewProps> = ({ onBack }) => {
  return (
    <div className="flex flex-col h-full bg-[#09090b] text-white font-sans">
      <header className="flex items-center justify-between px-6 py-3 border-b border-white/10 bg-[#09090b] shrink-0">
        <div className="flex items-center gap-4">
          <button 
            onClick={onBack}
            className="text-gray-400 hover:text-white p-2 rounded-lg hover:bg-white/5 transition-colors"
          >
            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-5 h-5">
              <path strokeLinecap="round" strokeLinejoin="round" d="M10.5 19.5L3 12m0 0l7.5-7.5M3 12h18" />
            </svg>
          </button>
          <h1 className="text-sm font-semibold tracking-wide">Code Studio</h1>
        </div>
      </header>
      <div className="flex-1 flex items-center justify-center text-gray-400">
        <div className="text-center">
          <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-16 h-16 mx-auto mb-4 opacity-50">
            <path strokeLinecap="round" strokeLinejoin="round" d="M17.25 6.75L22.5 12l-5.25 5.25m-10.5 0L1.5 12l5.25-5.25m7.5-3l-4.5 16.5" />
          </svg>
          <h2 className="text-xl font-medium text-white mb-2">Code Studio Module</h2>
          <p className="max-w-md mx-auto">This module will feature advanced code generation, refactoring, and debugging tools for large-scale projects.</p>
        </div>
      </div>
    </div>
  );
};
