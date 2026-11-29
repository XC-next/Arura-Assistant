import React from 'react';

interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  message?: string;
  children?: React.ReactNode;
  size?: 'sm' | 'md' | 'lg' | 'xl' | '2xl' | 'full';
}

export const Modal: React.FC<ModalProps> = ({ isOpen, onClose, onConfirm, title, message, children, size = 'sm' }) => {
  if (!isOpen) return null;

  const sizeClasses = {
    sm: 'max-w-sm',
    md: 'max-w-md',
    lg: 'max-w-lg',
    xl: 'max-w-xl',
    '2xl': 'max-w-2xl',
    full: 'max-w-4xl'
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      {/* Backdrop */}
      <div 
        className="absolute inset-0 bg-black/70 backdrop-blur-sm transition-opacity"
        onClick={onClose}
      />
      
      {/* Modal Content */}
      <div className={`relative bg-arura-dark/95 border border-arura-cyan/40 rounded-xl p-6 ${sizeClasses[size]} w-full shadow-[0_0_30px_rgba(0,243,255,0.15)] transform scale-100 transition-all`}>
        {/* Decorative corner accents */}
        <div className="absolute top-0 left-0 w-3 h-3 border-t-2 border-l-2 border-arura-cyan" />
        <div className="absolute top-0 right-0 w-3 h-3 border-t-2 border-r-2 border-arura-cyan" />
        <div className="absolute bottom-0 left-0 w-3 h-3 border-b-2 border-l-2 border-arura-cyan" />
        <div className="absolute bottom-0 right-0 w-3 h-3 border-b-2 border-r-2 border-arura-cyan" />

        <h3 className="text-xl font-display text-arura-cyan mb-2 tracking-wide uppercase">
          {title}
        </h3>
        
        {message && (
          <p className="text-gray-300 font-sans mb-6 leading-relaxed">
            {message}
          </p>
        )}

        {children && (
          <div className="mb-6 text-gray-300 font-sans leading-relaxed max-h-[60vh] overflow-y-auto custom-scrollbar pr-2">
            {children}
          </div>
        )}
        
        <div className="flex gap-3 justify-end">
          <button 
            onClick={onClose}
            className="px-4 py-2 rounded text-sm font-display tracking-wider border border-gray-600 hover:border-gray-400 text-gray-400 hover:text-white transition-colors"
          >
            CANCEL
          </button>
          <button 
            onClick={onConfirm}
            className="px-4 py-2 rounded text-sm font-display tracking-wider bg-arura-cyan/20 border border-arura-cyan text-arura-cyan hover:bg-arura-cyan hover:text-black transition-all shadow-[0_0_10px_rgba(0,243,255,0.2)]"
          >
            CONFIRM
          </button>
        </div>
      </div>
    </div>
  );
};