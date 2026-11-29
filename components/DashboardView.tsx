
import React, { useState, useEffect } from 'react';
import { db, auth } from '../firebase';
import { collection, onSnapshot } from 'firebase/firestore';

export const DashboardView: React.FC = () => {
  const [messagesCount, setMessagesCount] = useState(0);
  const [uptime, setUptime] = useState('00:00:00');
  const [memoryUsage, setMemoryUsage] = useState('0 MB');
  const [neuralLoad, setNeuralLoad] = useState<number[]>(Array(20).fill(10));
  const [assetCounts, setAssetCounts] = useState({ projects: 0, tasks: 0, workspace: 0 });

  useEffect(() => {
    // 1. Calculate Messages Processed from localStorage
    const savedSessions = localStorage.getItem('arura_sessions');
    if (savedSessions && savedSessions !== 'undefined' && savedSessions !== 'null') {
      try {
        const sessions = JSON.parse(savedSessions);
        let count = 0;
        sessions.forEach((session: any) => {
          if (session && session.messages) count += session.messages.length;
        });
        setMessagesCount(count);
      } catch (e) {
        console.error("Dashboard: Error parsing sessions", e);
      }
    }

    // 2. Fetch Assets from Firestore
    if (auth.currentUser) {
      const uid = auth.currentUser.uid;
      
      const unsubProjects = onSnapshot(collection(db, 'users', uid, 'projects'), (snap) => {
        setAssetCounts(prev => ({ ...prev, projects: snap.size }));
      }, (err) => console.error("Dashboard: Projects snapshot error", err));
      
      const unsubTasks = onSnapshot(collection(db, 'users', uid, 'tasks'), (snap) => {
        setAssetCounts(prev => ({ ...prev, tasks: snap.size }));
      }, (err) => console.error("Dashboard: Tasks snapshot error", err));
      
      const unsubWorkspace = onSnapshot(collection(db, 'users', uid, 'workspace'), (snap) => {
        setAssetCounts(prev => ({ ...prev, workspace: snap.size }));
      }, (err) => console.error("Dashboard: Workspace snapshot error", err));

      return () => {
        unsubProjects();
        unsubTasks();
        unsubWorkspace();
      };
    }
  }, [auth.currentUser]);

  useEffect(() => {
    // 3. Track System Uptime since page load
    const startTime = Date.now();
    const uptimeInterval = setInterval(() => {
      const diff = Date.now() - startTime;
      const h = Math.floor(diff / (1000 * 60 * 60)).toString().padStart(2, '0');
      const m = Math.floor((diff / (1000 * 60)) % 60).toString().padStart(2, '0');
      const s = Math.floor((diff / 1000) % 60).toString().padStart(2, '0');
      setUptime(`${h}:${m}:${s}`);
    }, 1000);

    // 3. Track Core Memory and Neural Load (FPS based)
    let lastTime = performance.now();
    let frameCount = 0;
    let fps = 60;
    
    let loadArray = Array(20).fill(10);

    const checkPerformance = () => {
      // Memory
      const memory = (performance as any).memory;
      if (memory) {
        const usedMB = (memory.usedJSHeapSize / (1024 * 1024)).toFixed(1);
        setMemoryUsage(`${usedMB} MB`);
      } else {
        // Fallback if APIs aren't supported
        setMemoryUsage('N/A');
      }
    };

    const updateNeuralGraph = () => {
       const loadValue = Math.max(10, Math.min(100, 100 - (fps / 60) * 100 + Math.random() * 20));
       loadArray = [...loadArray.slice(1), loadValue];
       setNeuralLoad(loadArray);
    };

    const countFrames = () => {
      frameCount++;
      const now = performance.now();
      if (now - lastTime >= 1000) {
        fps = frameCount;
        frameCount = 0;
        lastTime = now;
        checkPerformance();
        updateNeuralGraph();
      }
      requestAnimationFrame(countFrames);
    };
    
    let animId = requestAnimationFrame(countFrames);

    return () => {
      clearInterval(uptimeInterval);
      cancelAnimationFrame(animId);
    };
  }, []);

  return (
    <div className="flex-1 p-4 md:p-8 overflow-y-auto animate-in fade-in slide-in-from-bottom-4 duration-500 custom-scrollbar">
      <h2 className="text-xl md:text-3xl font-display text-arura-cyan mb-6 md:mb-8 tracking-widest border-b border-arura-cyan/20 pb-2 md:pb-4">
        SYSTEM DASHBOARD
      </h2>

      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4 md:gap-6 mb-8">
        {/* Metric Cards */}
        <div className="bg-arura-panel border border-arura-cyan/20 p-4 md:p-6 rounded-xl relative overflow-hidden transition-all duration-300 hover:scale-[1.02] hover:shadow-[0_0_20px_rgba(0,243,255,0.15)] hover:border-arura-cyan/40">
          <div className="absolute top-0 right-0 p-3 md:p-4 opacity-20">
             <svg className="w-12 h-12 md:w-16 md:h-16 text-arura-cyan" fill="currentColor" viewBox="0 0 24 24"><path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm1 15h-2v-6h2v6zm0-8h-2V7h2v2z"/></svg>
          </div>
          <h3 className="text-xs md:text-sm font-display text-gray-400 uppercase">Cloud Assets</h3>
          <div className="text-2xl md:text-4xl font-mono text-white mt-1 md:mt-2">{(assetCounts.projects + assetCounts.tasks + assetCounts.workspace).toString().padStart(2, '0')}</div>
          <div className="text-[10px] md:text-xs text-arura-cyan mt-2 flex items-center gap-1">
             <span className="w-2 h-2 rounded-full bg-arura-cyan animate-pulse"/> Syncing with Neural DB
          </div>
        </div>

        <div className="bg-arura-panel border border-arura-cyan/20 p-4 md:p-6 rounded-xl relative overflow-hidden transition-all duration-300 hover:scale-[1.02] hover:shadow-[0_0_20px_rgba(168,85,247,0.15)] hover:border-purple-500/40">
           <div className="absolute top-0 right-0 p-3 md:p-4 opacity-20">
             <svg className="w-12 h-12 md:w-16 md:h-16 text-purple-500" fill="currentColor" viewBox="0 0 24 24"><path d="M19 3H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2zm-5 14H7v-2h7v2zm3-4H7v-2h10v2zm0-4H7V7h10v2z"/></svg>
          </div>
          <h3 className="text-xs md:text-sm font-display text-gray-400 uppercase">Messages Processed</h3>
          <div className="text-2xl md:text-4xl font-mono text-white mt-1 md:mt-2">{messagesCount}</div>
          <div className="text-[10px] md:text-xs text-arura-cyan mt-2">Saved active interactions</div>
        </div>

        <div className="bg-arura-panel border border-arura-cyan/20 p-4 md:p-6 rounded-xl relative overflow-hidden transition-all duration-300 hover:scale-[1.02] hover:shadow-[0_0_20px_rgba(239,68,68,0.15)] hover:border-red-500/40">
           <div className="absolute top-0 right-0 p-3 md:p-4 opacity-20">
             <svg className="w-12 h-12 md:w-16 md:h-16 text-red-500" fill="currentColor" viewBox="0 0 24 24"><path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-1 17.93c-3.95-.49-7-3.85-7-7.93 0-.62.08-1.21.21-1.79L9 15v1c0 1.1.9 2 2 2v1.93zm6.9-2.54c-.26-.81-1-1.39-1.9-1.39h-1v-3c0-.55-.45-1-1-1H8v-2h2c.55 0 1-.45 1-1V7h2c1.1 0 2-.9 2-2v-.41c2.93 1.19 5 4.06 5 7.41 0 2.08-.8 3.97-2.1 5.39z"/></svg>
          </div>
          <h3 className="text-xs md:text-sm font-display text-gray-400 uppercase">Memory Allocation</h3>
          <div className="text-2xl md:text-4xl font-mono text-white mt-1 md:mt-2">{memoryUsage}</div>
          <div className="text-[10px] md:text-xs text-blue-400 mt-2">Browser JS Heap Size</div>
        </div>
      </div>

      <div className="bg-arura-panel border border-arura-cyan/20 rounded-xl p-4 md:p-6 h-48 md:h-64 relative flex items-end justify-between gap-1 md:gap-2 overflow-hidden hover:shadow-[0_0_30px_rgba(0,243,255,0.05)] transition-shadow">
         <h3 className="absolute top-4 left-4 text-sm font-display text-gray-400 uppercase leading-tight">
            Neural Load <br/>
            <span className="text-[10px] text-gray-500">Live Client Performance</span>
         </h3>
         {neuralLoad.map((val, i) => (
             <div 
                key={i} 
                className="bg-arura-cyan/40 w-full rounded-t hover:bg-arura-cyan transition-all duration-300 hover:shadow-[0_0_15px_#00f3ff]"
                style={{ height: `${val}%` }}
             />
         ))}
      </div>
    </div>
  );
};
