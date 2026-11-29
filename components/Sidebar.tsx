import React, { useState, useEffect } from 'react';
import { AppView, ChatSession, AppSettings } from '../types';

interface SidebarProps {
  currentView: AppView;
  onChangeView: (view: AppView) => void;
  sessions: ChatSession[];
  currentSessionId: string;
  onSelectSession: (id: string) => void;
  onNewChat: () => void;
  onDeleteSession: (id: string) => void;
  onDeleteAllSessions?: () => void;
  isOpen: boolean;
  toggleSidebar: () => void;
  onOpenSettings: () => void;
  onOpenFeedback: () => void;
  settings: AppSettings;
  onUpdateSettings?: (settings: AppSettings) => void;
  isDesktopCollapsed?: boolean;
  onToggleDesktop?: () => void;
  isAdmin?: boolean;
}

export const Sidebar: React.FC<SidebarProps> = ({ 
  currentView, 
  onChangeView, 
  sessions, 
  currentSessionId,
  onSelectSession,
  onNewChat,
  onDeleteSession,
  onDeleteAllSessions,
  isOpen,
  toggleSidebar,
  onOpenSettings,
  onOpenFeedback,
  settings,
  onUpdateSettings,
  isDesktopCollapsed,
  onToggleDesktop,
  isAdmin = false
}) => {
  const t = {
    KH: {
        menu: 'បញ្ជី',
        home: 'ទំព័រដើម',
        chat: 'ជជែកជាមួយ AI',
        web: 'បង្កើតគេហទំព័រ',
        visual: 'ការបង្កើតរូបភាព',
        live: 'ពេលវេលាពិត',
        dashboard: 'ផ្ទាំងគ្រប់គ្រង',
        community: 'សហគមន៍',
        task: 'គ្រប់គ្រងភារកិច្ច',
        flow: 'បង្កើតលំហូរ',
        doc: 'វិភាគឯកសារ',
        code: 'ពិនិត្យកូដ',
        seo: 'សេវាកម្ម SEO',
        api: 'តេស្ត API',
        workspace: 'ផ្ទាំងការងារ',
        knowledge: 'មូលដ្ឋានចំណេះដឹង',
        integrations: 'ការតភ្ជាប់ប្រព័ន្ធ',
        history: 'ប្រវត្តិជជែក',
        noArchives: 'មិនមានប្រវត្តិទុកឡើយ។',
        profile: 'ប្រវត្តិរូប',
        feedback: 'មតិកែលម្អ',
        settings: 'ការកំណត់',
        untitled: 'សម័យគ្មានចំណងជើង'
    },
    EN: {
        menu: 'MENU',
        home: 'HOME',
        chat: 'AI CHAT',
        web: 'WEB BUILDER',
        visual: 'VISUAL ENGINE',
        live: 'LIVE REAL-TIME',
        dashboard: 'DASHBOARD',
        community: 'COMMUNITY',
        task: 'TASK MANAGER',
        flow: 'FLOW BUILDER',
        doc: 'DOC ANALYZER',
        code: 'CODE REVIEWER',
        seo: 'SEO OPTIMIZER',
        api: 'API TESTER',
        workspace: 'WORKSPACE',
        knowledge: 'KNOWLEDGE BASE',
        integrations: 'INTEGRATIONS',
        history: 'Chat History',
        noArchives: 'NO ARCHIVES FOUND.',
        profile: 'Profile',
        feedback: 'FEEDBACK',
        settings: 'SETTINGS',
        untitled: 'Untitled Session'
    }
  };

  const labels = settings.language === 'Khmer' ? t.KH : t.EN;

  return (
    <>
      {/* Mobile Overlay */}
      <div 
        className={`fixed inset-0 bg-black/60 backdrop-blur-sm z-30 transition-opacity md:hidden ${isOpen ? 'opacity-100' : 'opacity-0 pointer-events-none'}`}
        onClick={toggleSidebar}
      />

      {/* Sidebar Container */}
      <aside 
        className={`fixed md:relative top-0 left-0 h-full bg-[#02040a] border-r border-arura-cyan/20 z-40 transform transition-all duration-300 ease-out flex flex-col 
        ${isOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0'}
        ${isDesktopCollapsed ? 'md:w-16' : 'md:w-64'}
        `}
      >
        
        {/* Header */}
        <div className={`p-3 md:p-4 flex items-center ${isDesktopCollapsed ? 'justify-center flex-col gap-3' : 'justify-between'}`}>
          <div className="flex items-center gap-2">
            {/* Styled Logo Icon */}
            <div className="relative w-8 h-8 flex items-center justify-center bg-black border border-arura-cyan/30 rounded shadow-[0_0_10px_rgba(0,243,255,0.1)] shrink-0 group overflow-hidden">
                 {/* Orange Corners */}
                 <div className="absolute top-0 left-0 w-2 h-2 border-t-2 border-l-2 border-orange-500 rounded-tl-sm transition-all group-hover:w-full group-hover:h-full group-hover:border-orange-500/50"></div>
                 <div className="absolute top-0 right-0 w-2 h-2 border-t-2 border-r-2 border-orange-500 rounded-tr-sm transition-all"></div>
                 <div className="absolute bottom-0 left-0 w-2 h-2 border-b-2 border-l-2 border-orange-500 rounded-bl-sm transition-all"></div>
                 <div className="absolute bottom-0 right-0 w-2 h-2 border-b-2 border-r-2 border-orange-500 rounded-br-sm transition-all"></div>
                 
                 {/* Center Glow */}
                 <div className="absolute inset-0 bg-arura-cyan/5 blur-sm group-hover:bg-arura-cyan/10 transition-colors"></div>
                 <span className="font-display font-bold text-arura-cyan text-xs relative z-10 group-hover:scale-110 transition-transform">AI</span>
            </div>

            {!isDesktopCollapsed && (
              <span className="font-display tracking-[0.15em] text-arura-cyan text-sm md:text-base uppercase">{labels.menu}</span>
            )}
          </div>
          
          {/* Mobile Toggle Close */}
          <button onClick={toggleSidebar} className="md:hidden text-arura-cyan">
            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-5 h-5">
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>

          {!isDesktopCollapsed && (
            <button 
                onClick={(e) => {
                  e.stopPropagation();
                  if (onUpdateSettings) {
                    onUpdateSettings({
                      ...settings,
                      language: settings.language === 'Khmer' ? 'English' : 'Khmer'
                    });
                  }
                }}
                className={`ml-auto mr-2 text-[10px] font-bold px-1.5 py-0.5 rounded border transition-all duration-300 flex items-center gap-1 shadow-[0_0_5px_rgba(0,243,255,0.1)]
                  ${settings.language === 'Khmer' 
                    ? 'border-arura-cyan/50 text-arura-cyan bg-arura-cyan/5' 
                    : 'border-white/20 text-gray-500 hover:border-arura-cyan/50 hover:text-arura-cyan'
                  }`}
                title={settings.language === 'Khmer' ? "ប្តូរទៅភាសាអង់គ្លេស" : "Switch to Khmer"}
            >
                <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-3 h-3">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M10.5 21l5.25-11.25L21 21m-9-3h7.5M3 5.621a48.474 48.474 0 016-.371m0 0c1.12 0 2.233.038 3.334.114M9 5.25V3m3.334 2.364C11.176 10.658 7.69 15.08 3 17.502m9.334-12.138A24.544 24.544 0 0113.234 12m-6.68 5.503a33.47 33.47 0 003.546-3.418l3.134 3.134" />
                </svg>
                {settings.language === 'Khmer' ? 'KH' : 'EN'}
            </button>
          )}

          {/* Desktop Collapse Toggle */}
          <button onClick={onToggleDesktop} className="hidden md:block text-arura-cyan/40 hover:text-arura-cyan transition-colors">
            {isDesktopCollapsed ? (
               <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-4 h-4">
                 <path strokeLinecap="round" strokeLinejoin="round" d="M11.25 4.5l7.5 7.5-7.5 7.5m-6-15l7.5 7.5-7.5 7.5" />
               </svg>
            ) : (
               <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-4 h-4">
                 <path strokeLinecap="round" strokeLinejoin="round" d="M18.75 19.5l-7.5-7.5 7.5-7.5m-6 15L5.25 12l7.5-7.5" />
               </svg>
            )}
          </button>
        </div>

        {/* Navigation */}
        <nav className="px-2 space-y-1 overflow-y-auto custom-scrollbar shrink-0 max-h-[45vh]">
          <button 
            onClick={() => { onChangeView(AppView.HOME); if(window.innerWidth < 768) toggleSidebar(); }}
            className={`w-full text-left px-3 py-2 rounded border flex items-center gap-3 transition-all group ${currentView === AppView.HOME ? 'bg-arura-cyan/10 text-arura-cyan border-arura-cyan/30 shadow-[0_0_10px_rgba(0,243,255,0.1)]' : 'border-transparent text-gray-500 hover:text-gray-200 hover:bg-white/5'} ${isDesktopCollapsed ? 'justify-center px-2' : ''}`}
            title="Home"
          >
            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-4 h-4 shrink-0 group-hover:scale-110 transition-transform">
              <path strokeLinecap="round" strokeLinejoin="round" d="M2.25 12l8.954-8.955c.44-.439 1.152-.439 1.591 0L21.75 12M4.5 9.75v10.125c0 .621.504 1.125 1.125 1.125H9.75v-4.875c0-.621.504-1.125 1.125-1.125h2.25c.621 0 1.125.504 1.125 1.125V21h4.125c.621 0 1.125-.504 1.125-1.125V9.75M8.25 21h8.25" />
            </svg>
            {!isDesktopCollapsed && <span className="font-display text-[11px] font-bold tracking-widest uppercase">{labels.home}</span>}
          </button>

          <button 
            onClick={() => { onChangeView(AppView.IMAGE_GEN); if(window.innerWidth < 768) toggleSidebar(); }}
            className={`w-full text-left px-3 py-2 rounded border flex items-center gap-3 transition-all group ${currentView === AppView.IMAGE_GEN ? 'bg-arura-cyan/10 text-arura-cyan border-arura-cyan/30 shadow-[0_0_10px_rgba(0,243,255,0.1)]' : 'border-transparent text-gray-400 hover:text-white hover:bg-white/5'} ${isDesktopCollapsed ? 'justify-center px-2' : ''}`}
            title="Visual Engine"
          >
            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-4 h-4 shrink-0 group-hover:scale-110 transition-transform">
              <path strokeLinecap="round" strokeLinejoin="round" d="M2.25 15.75l5.159-5.159a2.25 2.25 0 013.182 0l5.159 5.159m-1.5-1.5l1.409-1.409a2.25 2.25 0 013.182 0l2.909 2.909m-18 3.75h16.5a1.5 1.5 0 001.5-1.5V6a1.5 1.5 0 00-1.5-1.5H3.75A1.5 1.5 0 002.25 6v12a1.5 1.5 0 001.5 1.5zm10.5-11.25h.008v.008h-.008V8.25zm.375 0a.375.375 0 11-.75 0 .375.375 0 01.75 0z" />
            </svg>
            {!isDesktopCollapsed && <span className="font-display text-[11px] font-bold tracking-widest uppercase">{labels.visual}</span>}
          </button>
          
          <button 
            onClick={() => { onChangeView(AppView.LIVE); if(window.innerWidth < 768) toggleSidebar(); }}
            className={`w-full text-left px-3 py-2 rounded border flex items-center gap-3 transition-all group ${currentView === AppView.LIVE ? 'bg-arura-cyan/10 text-arura-cyan border-arura-cyan/30 shadow-[0_0_10px_rgba(0,243,255,0.1)]' : 'border-transparent text-gray-400 hover:text-white hover:bg-white/5'} ${isDesktopCollapsed ? 'justify-center px-2' : ''}`}
            title="Live Real-Time"
          >
            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-4 h-4 shrink-0 group-hover:scale-110 transition-transform">
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 18.75a6 6 0 006-6v-1.5m-6 7.5a6 6 0 01-6-6v-1.5m6 7.5v3.75m-3.75 0h7.5M12 15.75a3 3 0 01-3-3V4.5a3 3 0 116 0v8.25a3 3 0 01-3 3z" />
            </svg>
            {!isDesktopCollapsed && <span className="font-display text-[11px] font-bold tracking-widest uppercase">{labels.live}</span>}
          </button>




          <button 
            onClick={() => { onChangeView(AppView.DASHBOARD); if(window.innerWidth < 768) toggleSidebar(); }}
            className={`w-full text-left px-3 py-2 rounded border flex items-center gap-3 transition-all group ${currentView === AppView.DASHBOARD ? 'bg-arura-cyan/10 text-arura-cyan border-arura-cyan/30 shadow-[0_0_10px_rgba(0,243,255,0.1)]' : 'border-transparent text-gray-400 hover:text-white hover:bg-white/5'} ${isDesktopCollapsed ? 'justify-center px-2' : ''}`}
            title="Dashboard"
          >
            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-4 h-4 shrink-0 group-hover:scale-110 transition-transform">
              <path strokeLinecap="round" strokeLinejoin="round" d="M10.5 6a7.5 7.5 0 107.5 7.5h-7.5V6z" />
              <path strokeLinecap="round" strokeLinejoin="round" d="M13.5 10.5H21A7.5 7.5 0 0013.5 3v7.5z" />
            </svg>
            {!isDesktopCollapsed && <span className="font-display text-[11px] font-bold tracking-widest uppercase">{labels.dashboard}</span>}
          </button>

          <button 
            onClick={() => { onChangeView(AppView.COMMUNITY); if(window.innerWidth < 768) toggleSidebar(); }}
            className={`w-full text-left px-3 py-2 rounded border flex items-center gap-3 transition-all group ${currentView === AppView.COMMUNITY ? 'bg-arura-cyan/10 text-arura-cyan border-arura-cyan/30 shadow-[0_0_10px_rgba(0,243,255,0.1)]' : 'border-transparent text-gray-400 hover:text-white hover:bg-white/5'} ${isDesktopCollapsed ? 'justify-center px-2' : ''}`}
            title="Community Showcase"
          >
            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-4 h-4 shrink-0 group-hover:scale-110 transition-transform">
              <path strokeLinecap="round" strokeLinejoin="round" d="M18 18.72a9.094 9.094 0 003.741-.479 3 3 0 00-4.682-2.72m.94 3.198l.001.031c0 .225-.012.447-.037.666A11.944 11.944 0 0112 21c-2.17 0-4.207-.576-5.963-1.584A6.062 6.062 0 016 18.719m12 0a5.971 5.971 0 00-.941-3.197m0 0A5.995 5.995 0 0012 12.75a5.995 5.995 0 00-5.058 2.772m0 0a3 3 0 00-4.681 2.72 8.986 8.986 0 003.74.477m.94-3.197a5.971 5.971 0 00-.94 3.197M15 6.75a3 3 0 11-6 0 3 3 0 016 0zm6 3a2.25 2.25 0 11-4.5 0 2.25 2.25 0 014.5 0zm-13.5 0a2.25 2.25 0 11-4.5 0 2.25 2.25 0 014.5 0z" />
            </svg>
            {!isDesktopCollapsed && <span className="font-display text-[11px] font-bold tracking-widest uppercase">{labels.community}</span>}
          </button>

          <button 
            onClick={() => { onChangeView(AppView.TASK_MANAGER); if(window.innerWidth < 768) toggleSidebar(); }}
            className={`w-full text-left px-3 py-2 rounded border flex items-center gap-3 transition-all group ${currentView === AppView.TASK_MANAGER ? 'bg-arura-cyan/10 text-arura-cyan border-arura-cyan/30 shadow-[0_0_10px_rgba(0,243,255,0.1)]' : 'border-transparent text-gray-400 hover:text-white hover:bg-white/5'} ${isDesktopCollapsed ? 'justify-center px-2' : ''}`}
            title="AI Task Manager"
          >
            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-4 h-4 shrink-0 group-hover:scale-110 transition-transform">
              <path strokeLinecap="round" strokeLinejoin="round" d="M9 12h3.75M9 15h3.75M9 18h3.75m3 .75H18a2.25 2.25 0 002.25-2.25V6.108c0-1.135-.845-2.098-1.976-2.192a48.424 48.424 0 00-1.123-.08m-5.801 0c-.065.21-.1.433-.1.664 0 .414.336.75.75.75h4.5a.75.75 0 00.75-.75 2.25 2.25 0 00-.1-.664m-5.8 0A2.251 2.251 0 0113.5 2.25H15c1.012 0 1.867.668 2.15 1.586m-5.8 0c-.376.023-.75.05-1.124.08C9.095 4.01 8.25 4.973 8.25 6.108V8.25m0 0H4.875c-.621 0-1.125.504-1.125 1.125v11.25c0 .621.504 1.125 1.125 1.125h9.75c.621 0 1.125-.504 1.125-1.125V9.375c0-.621-.504-1.125-1.125-1.125H8.25zM6.75 12h.008v.008H6.75V12zm0 3h.008v.008H6.75V15zm0 3h.008v.008H6.75V18z" />
            </svg>
            {!isDesktopCollapsed && <span className="font-display text-[11px] font-bold tracking-widest uppercase">{labels.task}</span>}
          </button>

          <button 
            onClick={() => { onChangeView(AppView.FLOW_BUILDER); if(window.innerWidth < 768) toggleSidebar(); }}
            className={`w-full text-left px-3 py-2 rounded border flex items-center gap-3 transition-all group ${currentView === AppView.FLOW_BUILDER ? 'bg-arura-cyan/10 text-arura-cyan border-arura-cyan/30 shadow-[0_0_10px_rgba(0,243,255,0.1)]' : 'border-transparent text-gray-400 hover:text-white hover:bg-white/5'} ${isDesktopCollapsed ? 'justify-center px-2' : ''}`}
            title="AI Flow Builder"
          >
            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-4 h-4 shrink-0 group-hover:scale-110 transition-transform">
              <path strokeLinecap="round" strokeLinejoin="round" d="M10.5 6h9.75M10.5 6a1.5 1.5 0 1 1-3 0m3 0a1.5 1.5 0 1 0-3 0M3.75 6H7.5m3 12h9.75m-9.75 0a1.5 1.5 0 0 1-3 0m3 0a1.5 1.5 0 0 0-3 0m-3.75 0H7.5m9-6h3.75m-3.75 0a1.5 1.5 0 0 1-3 0m3 0a1.5 1.5 0 0 0-3 0m-9.75 0h9.75" />
            </svg>
            {!isDesktopCollapsed && <span className="font-display text-[11px] font-bold tracking-widest uppercase">{labels.flow}</span>}
          </button>

          <button 
            onClick={() => { onChangeView(AppView.DOC_ANALYZER); if(window.innerWidth < 768) toggleSidebar(); }}
            className={`w-full text-left px-3 py-2 rounded border flex items-center gap-3 transition-all group ${currentView === AppView.DOC_ANALYZER ? 'bg-arura-cyan/10 text-arura-cyan border-arura-cyan/30 shadow-[0_0_10px_rgba(0,243,255,0.1)]' : 'border-transparent text-gray-400 hover:text-white hover:bg-white/5'} ${isDesktopCollapsed ? 'justify-center px-2' : ''}`}
            title="Doc Analyzer"
          >
            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-4 h-4 shrink-0 group-hover:scale-110 transition-transform">
              <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 14.25v-2.625a3.375 3.375 0 0 0-3.375-3.375h-1.5A1.125 1.125 0 0 1 13.5 7.125v-1.5a3.375 3.375 0 0 0-3.375-3.375H8.25m2.25 0H5.625c-.621 0-1.125.504-1.125 1.125v17.25c0 .621.504 1.125 1.125 1.125h12.75c.621 0 1.125-.504 1.125-1.125V11.25a9 9 0 0 0-9-9Z" />
            </svg>
            {!isDesktopCollapsed && <span className="font-display text-[11px] font-bold tracking-widest uppercase">{labels.doc}</span>}
          </button>

          <button 
            onClick={() => { onChangeView(AppView.CODE_REVIEWER); if(window.innerWidth < 768) toggleSidebar(); }}
            className={`w-full text-left px-3 py-2 rounded border flex items-center gap-3 transition-all group ${currentView === AppView.CODE_REVIEWER ? 'bg-arura-cyan/10 text-arura-cyan border-arura-cyan/30 shadow-[0_0_10px_rgba(0,243,255,0.1)]' : 'border-transparent text-gray-400 hover:text-white hover:bg-white/5'} ${isDesktopCollapsed ? 'justify-center px-2' : ''}`}
            title="Code Reviewer"
          >
            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-4 h-4 shrink-0 group-hover:scale-110 transition-transform">
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3Z" />
            </svg>
            {!isDesktopCollapsed && <span className="font-display text-[11px] font-bold tracking-widest uppercase">{labels.code}</span>}
          </button>

          <button 
            onClick={() => { onChangeView(AppView.SEO_OPTIMIZER); if(window.innerWidth < 768) toggleSidebar(); }}
            className={`w-full text-left px-3 py-2 rounded border flex items-center gap-3 transition-all group ${currentView === AppView.SEO_OPTIMIZER ? 'bg-arura-cyan/10 text-arura-cyan border-arura-cyan/30 shadow-[0_0_10px_rgba(0,243,255,0.1)]' : 'border-transparent text-gray-400 hover:text-white hover:bg-white/5'} ${isDesktopCollapsed ? 'justify-center px-2' : ''}`}
            title="SEO Optimizer"
          >
            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-4 h-4 shrink-0 group-hover:scale-110 transition-transform">
              <path strokeLinecap="round" strokeLinejoin="round" d="M2.25 18 9 11.25l4.306 4.306a11.95 11.95 0 0 1 5.814-5.518l2.74-1.22m0 0-5.94-2.281m5.94 2.28-2.28 5.941" />
            </svg>
            {!isDesktopCollapsed && <span className="font-display text-[11px] font-bold tracking-widest uppercase">{labels.seo}</span>}
          </button>

          <button 
            onClick={() => { onChangeView(AppView.API_TESTER); if(window.innerWidth < 768) toggleSidebar(); }}
            className={`w-full text-left px-3 py-2 rounded border flex items-center gap-3 transition-all group ${currentView === AppView.API_TESTER ? 'bg-arura-cyan/10 text-arura-cyan border-arura-cyan/30 shadow-[0_0_10px_rgba(0,243,255,0.1)]' : 'border-transparent text-gray-400 hover:text-white hover:bg-white/5'} ${isDesktopCollapsed ? 'justify-center px-2' : ''}`}
            title="API Tester"
          >
            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-4 h-4 shrink-0 group-hover:scale-110 transition-transform">
              <path strokeLinecap="round" strokeLinejoin="round" d="M14.25 9.75 16.5 12l-2.25 2.25m-4.5 0L7.5 12l2.25-2.25M6 20.25h12A2.25 2.25 0 0 0 20.25 18V6A2.25 2.25 0 0 0 18 3.75H6A2.25 2.25 0 0 0 3.75 6v12A2.25 2.25 0 0 0 6 20.25Z" />
            </svg>
            {!isDesktopCollapsed && <span className="font-display text-[11px] font-bold tracking-widest uppercase">{labels.api}</span>}
          </button>

          <button 
            onClick={() => { onChangeView(AppView.WORKSPACE); if(window.innerWidth < 768) toggleSidebar(); }}
            className={`w-full text-left px-3 py-2 rounded border flex items-center gap-3 transition-all group ${currentView === AppView.WORKSPACE ? 'bg-arura-cyan/10 text-arura-cyan border-arura-cyan/30 shadow-[0_0_10px_rgba(0,243,255,0.1)]' : 'border-transparent text-gray-400 hover:text-white hover:bg-white/5'} ${isDesktopCollapsed ? 'justify-center px-2' : ''}`}
            title="Workspace"
          >
            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-4 h-4 shrink-0 group-hover:scale-110 transition-transform">
              <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 21h16.5M4.5 3h15M5.25 3v18m13.5-18v18M9 6.75h1.5m-1.5 3h1.5m-1.5 3h1.5m3-9h1.5m-1.5 3h1.5m-1.5 3h1.5M9 21v-3.375c0-.621.504-1.125 1.125-1.125h3.75c.621 0 1.125.504 1.125 1.125V21" />
            </svg>
            {!isDesktopCollapsed && <span className="font-display text-[11px] font-bold tracking-widest uppercase">{labels.workspace}</span>}
          </button>

          <button 
            onClick={() => { onChangeView(AppView.KNOWLEDGE); if(window.innerWidth < 768) toggleSidebar(); }}
            className={`w-full text-left px-3 py-2 rounded border flex items-center gap-3 transition-all group ${currentView === AppView.KNOWLEDGE ? 'bg-arura-cyan/10 text-arura-cyan border-arura-cyan/30 shadow-[0_0_10px_rgba(0,243,255,0.1)]' : 'border-transparent text-gray-400 hover:text-white hover:bg-white/5'} ${isDesktopCollapsed ? 'justify-center px-2' : ''}`}
            title="Knowledge Base"
          >
            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-4 h-4 shrink-0 group-hover:scale-110 transition-transform">
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 6.042A8.967 8.967 0 006 3.75c-1.052 0-2.062.18-3 .512v14.25A8.987 8.987 0 016 18c2.305 0 4.408.867 6 2.292m0-14.25a8.966 8.966 0 016-2.292c1.052 0 2.062.18 3 .512v14.25A8.987 8.987 0 0018 18a8.967 8.967 0 00-6 2.292m0-14.25v14.25" />
            </svg>
            {!isDesktopCollapsed && <span className="font-display text-[11px] font-bold tracking-widest uppercase">{labels.knowledge}</span>}
          </button>

          <button 
            onClick={() => { onChangeView(AppView.INTEGRATIONS); if(window.innerWidth < 768) toggleSidebar(); }}
            className={`w-full text-left px-3 py-2 rounded border flex items-center gap-3 transition-all group ${currentView === AppView.INTEGRATIONS ? 'bg-arura-cyan/10 text-arura-cyan border-arura-cyan/30 shadow-[0_0_10px_rgba(0,243,255,0.1)]' : 'border-transparent text-gray-400 hover:text-white hover:bg-white/5'} ${isDesktopCollapsed ? 'justify-center px-2' : ''}`}
            title="Integrations"
          >
            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-4 h-4 shrink-0 group-hover:scale-110 transition-transform">
              <path strokeLinecap="round" strokeLinejoin="round" d="M13.19 8.688a4.5 4.5 0 011.242 7.244l-4.5 4.5a4.5 4.5 0 01-6.364-6.364l1.757-1.757m13.35-.622l1.757-1.757a4.5 4.5 0 00-6.364-6.364l-4.5 4.5a4.5 4.5 0 001.242 7.244" />
            </svg>
            {!isDesktopCollapsed && <span className="font-display text-[11px] font-bold tracking-widest uppercase">{labels.integrations}</span>}
          </button>

          <button 
            onClick={() => { onChangeView(AppView.PROMPT_LIBRARY); if(window.innerWidth < 768) toggleSidebar(); }}
            className={`w-full text-left px-3 py-2 rounded border flex items-center gap-3 transition-all group ${currentView === AppView.PROMPT_LIBRARY ? 'bg-arura-cyan/10 text-arura-cyan border-arura-cyan/30 shadow-[0_0_10px_rgba(0,243,255,0.1)]' : 'border-transparent text-gray-400 hover:text-white hover:bg-white/5'} ${isDesktopCollapsed ? 'justify-center px-2' : ''}`}
            title="Prompt Library"
          >
            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-4 h-4 shrink-0 group-hover:scale-110 transition-transform">
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 21v-8.25M15.75 21v-8.25M8.25 21v-8.25M3 9l9-6 9 6m-1.5 12V10.332A48.36 48.36 0 0012 9.75c-2.551 0-5.056.2-7.5.582V21M3 21h18M12 6.75h.008v.008H12V6.75Z" />
            </svg>
            {!isDesktopCollapsed && <span className="font-display text-[11px] font-bold tracking-widest uppercase">{settings.language === 'Khmer' ? 'បណ្ណាល័យប្រំម' : 'PROMPT HUB'}</span>}
          </button>

          {isAdmin && (
            <button
              onClick={() => { onChangeView(AppView.ADMIN_PANEL); if(window.innerWidth < 768) toggleSidebar(); }}
              className={`w-full text-left px-3 py-2 rounded border flex items-center gap-3 transition-all group ${currentView === AppView.ADMIN_PANEL ? 'bg-purple-500/20 text-purple-300 border-purple-400/40 shadow-[0_0_10px_rgba(168,85,247,0.2)]' : 'border-purple-500/20 text-purple-300/80 hover:text-purple-200 hover:bg-purple-500/10'} ${isDesktopCollapsed ? 'justify-center px-2' : ''}`}
              title="Admin Panel"
            >
              <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-4 h-4 shrink-0">
                <path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75L11.25 15 15 9.75m-3-7.036A11.959 11.959 0 013.598 6 11.99 11.99 0 003 9.749c0 5.592 3.824 10.29 9 11.623 5.176-1.332 9-6.03 9-11.622 0-1.31-.21-2.571-.598-3.751h-.152c-3.196 0-6.1-1.248-8.25-3.285z" />
              </svg>
              {!isDesktopCollapsed && <span className="font-display text-[11px] font-bold tracking-widest uppercase">{settings.language === 'Khmer' ? 'ផ្ទាំង ADMIN' : 'ADMIN PANEL'}</span>}
            </button>
          )}

        </nav>

        {/* History Section */}
        <div className="flex-1 overflow-y-auto mt-6 px-3 custom-scrollbar border-t border-white/5 bg-white/[0.02]">
            {!isDesktopCollapsed && (
              <div className="flex items-center justify-between px-2 mb-3 pb-2 border-b border-white/5">
                  <span className="text-[10px] font-display text-gray-500 uppercase tracking-widest">{labels.history}</span>
                  <div className="flex items-center gap-1">
                      {sessions.length > 0 && onDeleteAllSessions && (
                          <button 
                            onClick={(e) => { e.stopPropagation(); onDeleteAllSessions(); }} 
                            className="p-1 text-gray-500 hover:text-red-500 transition-colors" 
                            title="Clear All History"
                          >
                             <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-4 h-4">
                               <path strokeLinecap="round" strokeLinejoin="round" d="M14.74 9l-.346 9m-4.788 0L9.26 9m9.968-3.21c.342.052.682.107 1.022.166m-1.022-.165L18.16 19.673a2.25 2.25 0 01-2.244 2.077H8.084a2.25 2.25 0 01-2.244-2.077L4.772 5.79m14.456 0a48.108 48.108 0 00-3.478-.397m-12 .562c.34-.059.68-.114 1.022-.165m0 0a48.11 48.11 0 013.478-.397m7.5 0v-.916c0-1.18-.91-2.164-2.09-2.201a51.964 51.964 0 00-3.32 0c-1.18.037-2.09 1.022-2.09 2.201v.916m7.5 0a48.667 48.667 0 00-7.5 0" />
                             </svg>
                          </button>
                      )}
                      <button onClick={onNewChat} className="p-1 text-arura-cyan hover:text-white transition-colors" title="New Chat">
                          <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-4 h-4">
                              <path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v15m7.5-7.5h-15" />
                          </svg>
                      </button>
                  </div>
              </div>
            )}
            
            {isDesktopCollapsed && (
              <div className="flex justify-center mb-4">
                 <button onClick={onNewChat} className="p-2 rounded-full bg-arura-cyan/10 text-arura-cyan hover:bg-arura-cyan/20 border border-arura-cyan/30">
                     <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-5 h-5">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v15m7.5-7.5h-15" />
                     </svg>
                 </button>
              </div>
            )}
            
            <div className="space-y-1">
                {sessions.length === 0 ? (
                   !isDesktopCollapsed && <div className="text-xs text-gray-500 px-2 italic font-mono uppercase">{labels.noArchives}</div>
                ) : (
                    sessions.map(session => (
                        <div key={session.id} className="group relative flex items-center">
                          <button
                              onClick={() => { onSelectSession(session.id); if(window.innerWidth < 768) toggleSidebar(); }}
                              className={`w-full text-left px-3 py-2 rounded text-xs font-sans truncate transition-all pr-8 border border-transparent
                                ${currentSessionId === session.id 
                                  ? 'bg-white/5 text-arura-cyan border-white/10' 
                                  : 'text-gray-500 hover:bg-white/5 hover:text-gray-300'
                                } 
                                ${isDesktopCollapsed ? 'text-center px-0 justify-center flex' : ''}`}
                              title={session.title}
                          >
                              {isDesktopCollapsed ? (
                                  <span className={`block w-1.5 h-1.5 rounded-full ${currentSessionId === session.id ? 'bg-arura-cyan shadow-[0_0_8px_#00f3ff]' : 'bg-gray-600'}`} />
                              ) : (
                                  session.title || labels.untitled
                              )}
                          </button>
                          
                          {/* Delete Button */}
                          {!isDesktopCollapsed && (
                            <button 
                              onClick={(e) => { e.stopPropagation(); onDeleteSession(session.id); }}
                              className="absolute right-1 p-1.5 text-gray-600 hover:text-red-500 opacity-0 group-hover:opacity-100 transition-opacity"
                              title="Delete Chat"
                            >
                              <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-3.5 h-3.5">
                                <path strokeLinecap="round" strokeLinejoin="round" d="M14.74 9l-.346 9m-4.788 0L9.26 9m9.968-3.21c.342.052.682.107 1.022.166m-1.022-.165L18.16 19.673a2.25 2.25 0 01-2.244 2.077H8.084a2.25 2.25 0 01-2.244-2.077L4.772 5.79m14.456 0a48.108 48.108 0 00-3.478-.397m-12 .562c.34-.059.68-.114 1.022-.165m0 0a48.11 48.11 0 013.478-.397m7.5 0v-.916c0-1.18-.91-2.164-2.09-2.201a51.964 51.964 0 00-3.32 0c-1.18.037-2.09 1.022-2.09 2.201v.916m7.5 0a48.667 48.667 0 00-7.5 0" />
                              </svg>
                            </button>
                          )}
                        </div>
                    ))
                )}
            </div>
        </div>

        {/* Footer Settings & Clock */}
        <div className="p-5 border-t border-arura-cyan/10 bg-black/40 backdrop-blur-md">

            <div className="space-y-3">
              <button 
                  onClick={() => { onChangeView(AppView.PROFILE); if(window.innerWidth < 768) toggleSidebar(); }}
                  className={`w-full flex items-center gap-3 transition-colors group ${isDesktopCollapsed ? 'justify-center' : ''} ${currentView === AppView.PROFILE ? 'text-arura-cyan' : 'text-gray-400 hover:text-white'}`}
                  title={labels.profile}
              >
                  {settings.userPhoto ? (
                    <div className="w-6 h-6 rounded-full overflow-hidden border border-arura-cyan/40 group-hover:border-arura-cyan transition-colors shrink-0">
                      <img src={settings.userPhoto} alt="User" className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                    </div>
                  ) : (
                    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-5 h-5 shrink-0 group-hover:text-arura-cyan transition-colors">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M17.982 18.725A7.488 7.488 0 0012 15.75a7.488 7.488 0 00-5.982 2.975m11.963 0a9 9 0 10-11.963 0m11.963 0A8.966 8.966 0 0112 21a8.966 8.966 0 01-5.982-2.275M15 9.75a3 3 0 11-6 0 3 3 0 016 0z" />
                    </svg>
                  )}
                  {!isDesktopCollapsed && (
                    <div className="min-w-0 text-left flex-1">
                      <div className="font-display text-xs tracking-widest uppercase truncate">{settings.userName || labels.profile}</div>
                      <div className="text-[10px] text-gray-500 truncate">{labels.profile}</div>
                    </div>
                  )}
              </button>

              <button 
                  onClick={() => { onOpenFeedback(); if(window.innerWidth < 768) toggleSidebar(); }}
                  className={`w-full flex items-center gap-4 text-gray-500 hover:text-white transition-colors group ${isDesktopCollapsed ? 'justify-center' : ''}`}
                  title="Feedback"
              >
                  <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-5 h-5 shrink-0 group-hover:text-arura-cyan transition-colors">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M7.5 8.25h9m-9 3H12m-9.75 1.51c0 1.6 1.123 2.994 2.707 3.227 1.129.166 2.27.293 3.423.379.35.026.67.21.865.501L12 21l2.755-4.133a1.14 1.14 0 01.865-.501 48.172 48.172 0 013.423-.379c1.584-.233 2.707-1.626 2.707-3.228V6.741c0-1.602-1.123-2.995-2.707-3.228A48.394 48.394 0 0012 3c-2.392 0-4.744.175-7.043.513C3.373 3.746 2.25 5.14 2.25 6.741v6.018z" />
                  </svg>
                  {!isDesktopCollapsed && <span className="font-display text-sm tracking-widest uppercase">{labels.feedback}</span>}
              </button>

              <button 
                  onClick={() => { onOpenSettings(); if(window.innerWidth < 768) toggleSidebar(); }}
                  className={`w-full flex items-center gap-4 text-gray-500 hover:text-white transition-colors group ${isDesktopCollapsed ? 'justify-center' : ''}`}
                  title="Settings"
              >
                  <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-5 h-5 shrink-0 group-hover:text-arura-cyan transition-colors">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M9.594 3.94c.09-.542.56-.94 1.11-.94h2.593c.55 0 1.02.398 1.11.94l.213 1.281c.063.374.313.686.645.87.074.04.147.083.22.127.324.196.72.257 1.075.124l1.217-.456a1.125 1.125 0 011.37.49l1.296 2.247a1.125 1.125 0 01-.26 1.431l-1.003.827c-.293.24-.438.613-.431.992a6.759 6.759 0 010 .255c-.007.378.138.75.43.99l1.005.828c.424.35.534.954.26 1.43l-1.298 2.247a1.125 1.125 0 01-1.369.491l-1.217-.456c-.355-.133-.75-.072-1.076.124a6.57 6.57 0 01-.22.128c-.331.183-.581.495-.644.869l-.212 1.281c-.09.543-.56.94-1.11.94h-2.594c-.55 0-1.02-.398-1.11-.94l-.213-1.281c-.062-.374-.312-.686-.644-.87a6.52 6.52 0 01-.22-.127c-.325-.196-.72-.257-1.076-.124l-1.217.456a1.125 1.125 0 01-1.369-.49l-1.297-2.247a1.125 1.125 0 01.26-1.431l1.004-.827c.292-.24.437-.613.43-.992a6.932 6.932 0 010-.255c.007-.378-.138-.75-.43-.99l-1.004-.828a1.125 1.125 0 01-.26-1.43l1.297-2.247a1.125 1.125 0 011.37-.491l1.216.456c.356.133.751.072 1.076-.124.072-.044.146-.087.22-.128.332-.183.581-.495.644-.869l.214-1.281z" />
                      <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                  </svg>
                  {!isDesktopCollapsed && <span className="font-display text-sm tracking-widest uppercase">{labels.settings}</span>}
              </button>
            </div>
        </div>
      </aside>
    </>
  );
};
