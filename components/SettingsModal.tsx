
import React, { useState } from 'react';
import { Modal } from './Modal';
import { AppSettings, APP_THEMES, ThemeDefinition } from '../types';

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  settings: AppSettings;
  onUpdateSettings: (newSettings: AppSettings) => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({ isOpen, onClose, settings, onUpdateSettings }) => {
  const [languageFeedback, setLanguageFeedback] = useState(false);
  
  const handleThemeToggle = () => {
    onUpdateSettings({
      ...settings,
      theme: settings.theme === 'dark' ? 'light' : 'dark'
    });
  };

  const handleModelChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    onUpdateSettings({
      ...settings,
      model: e.target.value
    });
  };

  const handleLanguageChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    onUpdateSettings({
      ...settings,
      language: e.target.value
    });
    
    // Trigger feedback animation
    setLanguageFeedback(true);
    setTimeout(() => setLanguageFeedback(false), 2000);
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      onConfirm={onClose}
      size="2xl"
      title="SYSTEM CONFIGURATION / ការកំណត់ប្រព័ន្ធ"
    >
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 w-full">
            <div className="space-y-6">
                {/* Prominent AI Model Display */}
                <div className="bg-arura-cyan/5 border border-arura-cyan/20 rounded-lg p-5 text-center relative overflow-hidden group">
                    <div className="absolute inset-0 bg-arura-cyan/5 blur-xl group-hover:bg-arura-cyan/10 transition-colors" />
                    <span className="relative z-10 text-[10px] uppercase tracking-[0.3em] text-gray-500 dark:text-gray-400 block mb-1">Active Neural Engine</span>
                    <h2 className="relative z-10 text-xl font-display font-bold text-arura-cyan break-words">
                      {settings.model}
                    </h2>
                    <div className="mt-1 relative z-10 flex justify-center">
                       <span className="w-1.5 h-1.5 rounded-full bg-green-500 animate-pulse inline-block mr-2 mt-1"></span>
                       <span className="text-[9px] uppercase text-green-500 tracking-wider">Online / កំពុងដំណើរការ</span>
                    </div>
                </div>

                {/* AI Model Selection */}
                <div className="flex flex-col gap-2">
                    <label className="text-xs uppercase tracking-widest text-gray-500 font-bold flex justify-between">
                        <span>Neural Core</span>
                        <span className="opacity-50 font-normal">ម៉ាស៊ីន AI</span>
                    </label>
                    <div className="relative group">
                      <select 
                        value={settings.model}
                        onChange={handleModelChange}
                        className="w-full bg-black/10 dark:bg-black/50 border border-arura-cyan/30 text-gray-800 dark:text-white text-sm rounded p-3 focus:border-arura-cyan outline-none transition-colors appearance-none"
                      >
                          <option value="gemini-3.5-flash">Gemini 3.5 Flash (Standard / Free)</option>
                          <option value="gemini-3.1-pro-preview">Gemini 3.1 Pro (Advanced / Paid)</option>
                          <option value="gemini-3.1-flash-lite">Gemini 3.1 Flash Lite (Lite / Fast)</option>
                      </select>
                      <div className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none text-gray-500 group-hover:text-arura-cyan transition-colors">
                          <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-4 h-4">
                            <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 8.25l-7.5 7.5-7.5-7.5" />
                          </svg>
                      </div>
                    </div>
                </div>

                {/* Language Selection */}
                <div className="flex flex-col gap-2 relative">
                    <div className="flex justify-between items-end">
                        <label className="text-xs uppercase tracking-widest text-gray-500 font-bold flex flex-col">
                            <span>System Language</span>
                            <span className="text-[10px] opacity-50 font-normal">ភាសាប្រព័ន្ធ</span>
                        </label>
                        
                        {/* Visual Confirmation */}
                        <div className={`text-[9px] font-display tracking-widest text-arura-cyan flex items-center gap-1 transition-opacity duration-300 ${languageFeedback ? 'opacity-100' : 'opacity-0'}`}>
                             <span className="text-green-400">LOCALE UPDATED</span>
                        </div>
                    </div>
                    
                    <div className="relative group">
                        <select 
                          value={settings.language}
                          onChange={handleLanguageChange}
                          className={`w-full bg-black/10 dark:bg-black/50 border text-gray-800 dark:text-white text-sm rounded p-3 outline-none transition-all duration-300 appearance-none
                            ${languageFeedback 
                               ? 'border-green-500/50 shadow-[0_0_10px_rgba(34,197,94,0.2)]' 
                               : 'border-arura-cyan/30 focus:border-arura-cyan'
                            }`}
                        >
                            <option value="English">English (Global)</option>
                            <option value="Khmer">ភាសាខ្មែរ (Khmer)</option>
                            <option value="Thai">ภาษาไทย (Thai)</option>
                            <option value="Vietnamese">Tiếng Việt (Vietnamese)</option>
                            <option value="Japanese">日本語 (Japanese)</option>
                            <option value="Chinese">中文 (Chinese)</option>
                        </select>
                        <div className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none text-gray-500">
                            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-4 h-4">
                                <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 8.25l-7.5 7.5-7.5-7.5" />
                            </svg>
                        </div>
                    </div>
                </div>
            </div>

            <div className="space-y-6">
                {/* Device Mode Selection */}
                <div className="flex flex-col gap-2">
                    <label className="text-xs uppercase tracking-widest text-gray-500 font-bold flex justify-between">
                        <span>Display Profile</span>
                        <span className="opacity-50 font-normal">ទម្រង់បង្ហាញ</span>
                    </label>
                    <div className="grid grid-cols-3 gap-2">
                        {[
                            { id: 'phone', label: 'Phone', khmer: 'ទូរស័ព្ទ', icon: (
                                <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-4 h-4">
                                    <path strokeLinecap="round" strokeLinejoin="round" d="M10.5 1.5H8.25A2.25 2.25 0 006 3.75v16.5a2.25 2.25 0 002.25 2.25h7.5A2.25 2.25 0 0018 20.25V3.75a2.25 2.25 0 00-2.25-2.25H13.5m-3 0V3h3V1.5m-3 0h3m-3 18.75h3" />
                                </svg>
                            )},
                            { id: 'computer', label: 'Desktop', khmer: 'កុំព្យូទ័រ', icon: (
                                <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-4 h-4">
                                    <path strokeLinecap="round" strokeLinejoin="round" d="M9 17.25v1.007a3 3 0 01-.878 2.122L7.5 21h9l-.622-.621a3 3 0 01-.878-2.122v-1.007M9 17.25h6m-6 0a6 6 0 01-6-6V4.5a6 6 0 016-6h6a6 6 0 016 6v6.75a6 6 0 01-6 6H9z" />
                                </svg>
                            )},
                            { id: 'fullscreen', label: 'Full', khmer: 'ពេញ', icon: (
                                <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-4 h-4">
                                    <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 3.75v4.5m0-4.5h4.5m-4.5 0L9 9M3.75 20.25v-4.5m0 4.5h4.5m-4.5 0L9 15M20.25 3.75h-4.5m4.5 0v4.5m0-4.5L15 9m5.25 11.25h-4.5m4.5 0v-4.5m0 4.5L15 15" />
                                </svg>
                            )}
                        ].map(mode => (
                            <button
                                key={mode.id}
                                onClick={() => onUpdateSettings({ ...settings, deviceMode: mode.id as any })}
                                className={`flex flex-col items-center justify-center gap-1 p-2 rounded border transition-all ${
                                    settings.deviceMode === mode.id
                                    ? 'bg-arura-cyan/20 border-arura-cyan text-arura-cyan shadow-[0_0_10px_rgba(0,243,255,0.2)]'
                                    : 'bg-black/20 border-white/10 text-gray-500 hover:border-white/30 hover:text-gray-300'
                                }`}
                            >
                                {mode.icon}
                                <div className="flex flex-col items-center">
                                    <span className="text-[10px] font-medium">{mode.label}</span>
                                    <span className="text-[8px] opacity-70">{mode.khmer}</span>
                                </div>
                            </button>
                        ))}
                    </div>
                </div>

                {/* Interface Customization */}
                <div className="flex flex-col gap-2">
                    <label className="text-xs uppercase tracking-widest text-gray-500 font-bold flex justify-between">
                        <span>Interface & Voice</span>
                        <span className="opacity-50 font-normal">ចំណុចប្រទាក់ និង សំឡេង</span>
                    </label>
                    
                    <div className="flex flex-col gap-3">
                        {/* Voice Toggle */}
                        <div>
                            <button 
                                onClick={() => onUpdateSettings({ ...settings, isVoiceEnabled: !settings.isVoiceEnabled })}
                                className={`w-full flex items-center justify-between p-3 rounded border transition-all 
                                    ${settings.isVoiceEnabled ? 'border-arura-cyan/50 bg-arura-cyan/5' : 'border-white/10 bg-black/5 dark:bg-black/30 hover:border-white/30'}`}
                            >
                                <div className="flex flex-col text-left">
                                    <span className="text-xs font-semibold">ARURA Voice Assistant / ជំនួយការសំឡេង</span>
                                    <span className="text-[10px] text-gray-400">Enable spoken responses when interacting</span>
                                </div>
                                <span className={`text-[10px] uppercase font-display border px-2 py-0.5 rounded ${settings.isVoiceEnabled ? 'text-arura-cyan border-arura-cyan/30' : 'text-gray-500 border-transparent'}`}>
                                    {settings.isVoiceEnabled ? 'ON' : 'OFF'}
                                </span>
                            </button>
                        </div>

                        {/* Theme Selection Grid */}
                        <div className="flex flex-col gap-1.5">
                            <label className="text-[11px] uppercase tracking-wider text-gray-400 font-bold flex justify-between">
                                <span>Theme / ស្បែកពណ៌</span>
                                <span className="opacity-50 font-normal">ជ្រើសរើសពណ៌</span>
                            </label>
                            <div className="grid grid-cols-2 gap-2 max-h-48 overflow-y-auto pr-1 custom-scrollbar">
                                {APP_THEMES.map((themeOption) => (
                                    <button
                                        key={themeOption.id}
                                        onClick={() => onUpdateSettings({ ...settings, theme: themeOption.id })}
                                        className={`flex items-center gap-2.5 p-2 rounded border text-left transition-all group ${
                                            settings.theme === themeOption.id
                                            ? 'bg-arura-cyan/10 border-arura-cyan text-arura-cyan shadow-[0_0_10px_rgba(0,243,255,0.15)] font-bold'
                                            : 'border-white/10 bg-black/10 dark:bg-black/30 text-gray-400 hover:border-white/30 hover:text-gray-200'
                                        }`}
                                    >
                                        <div 
                                            className="w-4 h-4 rounded-full border border-white/20 shrink-0 flex items-center justify-center" 
                                            style={{ backgroundColor: themeOption.dark }}
                                        >
                                            <div className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: themeOption.cyan }} />
                                        </div>
                                        <div className="flex flex-col min-w-0">
                                            <span className="text-[11px] truncate">{settings.language === 'Khmer' ? themeOption.nameKh : themeOption.nameEn}</span>
                                            <span className="text-[8px] opacity-60 truncate font-mono uppercase">{themeOption.id}</span>
                                        </div>
                                    </button>
                                ))}
                            </div>
                        </div>
                        
                        <div className="grid grid-cols-3 gap-2">
                            {[
                                { id: 'orb-default', name: 'Default' },
                                { id: 'cyber-hex', name: 'Cyber' },
                                { id: 'flux-core', name: 'Flux' }
                            ].map(avatar => (
                                <button
                                    key={avatar.id}
                                    onClick={() => onUpdateSettings({ ...settings, avatarId: avatar.id })}
                                    className={`p-2 rounded border text-[9px] font-display uppercase tracking-wider transition-all
                                        ${settings.avatarId === avatar.id 
                                            ? 'bg-arura-cyan/20 border-arura-cyan text-arura-cyan shadow-[0_0_10px_rgba(0,243,255,0.2)]' 
                                            : 'bg-black/20 border-white/10 text-gray-500 hover:border-white/30 hover:text-gray-300'
                                        }
                                    `}
                                >
                                    {avatar.name}
                                </button>
                            ))}
                        </div>
                    </div>
                </div>

                <div className="pt-4 border-t border-gray-200 dark:border-white/10 mt-auto">
                    <p className="text-[9px] text-gray-400 text-center font-mono opacity-50 tracking-tighter uppercase">
                        ARURA OPS // NEURAL CORE V2.5 // SECURITY: OPTIMAL
                    </p>
                </div>
            </div>
        </div>
    </Modal>
  );
};
