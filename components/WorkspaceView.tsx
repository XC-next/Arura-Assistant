import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { AppSettings } from '../types';
import { db, auth } from '../firebase';
import { collection, query, orderBy, onSnapshot, addDoc, serverTimestamp, doc, deleteDoc } from 'firebase/firestore';

interface WorkspaceItem {
    id: string;
    title: string;
    content: string;
    category: 'Note' | 'Snippet' | 'Draft';
    timestamp: any;
    tags: string[];
}

interface WorkspaceViewProps {
    settings: AppSettings;
}

export const WorkspaceView: React.FC<WorkspaceViewProps> = ({ settings }) => {
    const [items, setItems] = useState<WorkspaceItem[]>([]);
    const [activeTab, setActiveTab] = useState<'All' | 'Note' | 'Snippet' | 'Draft'>('All');
    const [searchQuery, setSearchQuery] = useState('');
    const [isAdding, setIsAdding] = useState(false);
    const [newItem, setNewItem] = useState({ title: '', content: '', category: 'Note' as const });
    const [isLoading, setIsLoading] = useState(true);

    const t = {
        KH: {
            title: 'ផ្ទាំងការងារ AI',
            desc: 'គ្រប់គ្រង និងរៀបចំគំនិត កូដ និងឯកសាររបស់អ្នក។',
            search: 'ស្វែងរក items...',
            add: 'បន្ថែមថ្មី',
            all: 'ទាំងអស់',
            notes: 'កំណត់សម្គាល់',
            snippets: 'កូដខ្លីៗ',
            drafts: 'សេចក្តីព្រាង',
            save: 'រក្សាទុក',
            cancel: 'បោះបង់',
            titlePlaceholder: 'ចំណងជើង...',
            contentPlaceholder: 'បញ្ចូលខ្លឹមសារនៅទីនេះ...',
            empty: 'មិនទាន់មានអ្វីនៅទីនេះទេ។ ចាប់ផ្តើមបង្កើតអ្វីមួយ!'
        },
        EN: {
            title: 'AI WORKSPACE',
            desc: 'Organize and manage your ideas, code snippets, and drafts.',
            search: 'Search items...',
            add: 'ADD NEW',
            all: 'ALL',
            notes: 'NOTES',
            snippets: 'SNIPPETS',
            drafts: 'DRAFTS',
            save: 'SAVE',
            cancel: 'CANCEL',
            titlePlaceholder: 'Title...',
            contentPlaceholder: 'Enter content here...',
            empty: 'Nothing here yet. Start creating something amazing!'
        }
    };

    const labels = settings.language === 'Khmer' ? t.KH : t.EN;

    useEffect(() => {
        if (!auth.currentUser) {
            setIsLoading(false);
            return;
        }

        const q = query(
            collection(db, 'users', auth.currentUser.uid, 'workspace'),
            orderBy('timestamp', 'desc')
        );

        const unsubscribe = onSnapshot(q, (snapshot) => {
            const fetchedItems = snapshot.docs.map(doc => ({
                id: doc.id,
                ...doc.data()
            })) as WorkspaceItem[];
            setItems(fetchedItems);
            setIsLoading(false);
        });

        return () => unsubscribe();
    }, [auth.currentUser]);

    const handleAddItem = async () => {
        if (!newItem.title || !newItem.content || !auth.currentUser) return;
        
        try {
            await addDoc(collection(db, 'users', auth.currentUser.uid, 'workspace'), {
                title: newItem.title,
                content: newItem.content,
                category: newItem.category,
                timestamp: serverTimestamp(),
                tags: []
            });
            setNewItem({ title: '', content: '', category: 'Note' });
            setIsAdding(false);
        } catch (error) {
            console.error("Error adding workspace item:", error);
        }
    };

    const deleteItem = async (id: string) => {
        if (!auth.currentUser) return;
        try {
            await deleteDoc(doc(db, 'users', auth.currentUser.uid, 'workspace', id));
        } catch (error) {
            console.error("Error deleting item:", error);
        }
    };

    const filteredItems = items.filter(item => {
        const matchesTab = activeTab === 'All' || item.category === activeTab;
        const matchesSearch = item.title.toLowerCase().includes(searchQuery.toLowerCase()) || 
                             item.content.toLowerCase().includes(searchQuery.toLowerCase());
        return matchesTab && matchesSearch;
    });

    return (
        <div className="h-full flex flex-col p-4 md:p-8 animate-in fade-in duration-500 overflow-hidden">
            <header className="mb-8 shrink-0">
                <div className="flex items-center justify-between gap-4 mb-2">
                    <div>
                        <h1 className="text-2xl md:text-3xl font-display font-bold text-arura-cyan tracking-widest uppercase">
                            {labels.title}
                        </h1>
                        <p className="text-gray-400 text-sm font-sans font-medium mt-1 uppercase tracking-wider opacity-60">
                            {labels.desc}
                        </p>
                    </div>
                    <button 
                        onClick={() => setIsAdding(true)}
                        className="px-4 py-2 bg-arura-cyan/10 text-arura-cyan border border-arura-cyan/30 rounded-lg hover:bg-arura-cyan hover:text-black transition-all flex items-center gap-2 font-display font-bold text-xs tracking-widest shadow-[0_0_15px_rgba(0,243,255,0.1)]"
                    >
                        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4"/></svg>
                        {labels.add}
                    </button>
                </div>

                <div className="flex flex-col md:flex-row gap-4 mt-6">
                    <div className="relative flex-1">
                        <svg className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"/></svg>
                        <input 
                            type="text" 
                            placeholder={labels.search}
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            className="w-full bg-white/5 border border-white/10 rounded-xl py-2.5 pl-10 pr-4 text-sm text-gray-200 outline-none focus:border-arura-cyan/50 transition-colors font-sans"
                        />
                    </div>
                    <div className="flex gap-2 overflow-x-auto pb-2 md:pb-0 custom-scrollbar">
                        {(['All', 'Note', 'Snippet', 'Draft'] as const).map(tab => (
                            <button
                                key={tab}
                                onClick={() => setActiveTab(tab)}
                                className={`px-4 py-2 rounded-lg text-[10px] font-display font-bold tracking-widest transition-all border shrink-0
                                    ${activeTab === tab 
                                        ? 'bg-arura-cyan/20 border-arura-cyan/40 text-arura-cyan shadow-[0_0_10px_rgba(0,243,255,0.1)]' 
                                        : 'bg-white/5 border-white/10 text-gray-500 hover:text-white hover:bg-white/10'
                                    }`}
                            >
                                {tab === 'All' ? labels.all : tab === 'Note' ? labels.notes : tab === 'Snippet' ? labels.snippets : labels.drafts}
                            </button>
                        ))}
                    </div>
                </div>
            </header>

            <main className="flex-1 overflow-y-auto custom-scrollbar pr-2 -mr-2">
                {isAdding && (
                    <motion.div 
                        initial={{ opacity: 0, y: -20 }}
                        animate={{ opacity: 1, y: 0 }}
                        className="mb-6 p-6 rounded-2xl bg-white/[0.03] border border-arura-cyan/20 backdrop-blur-md"
                    >
                        <div className="grid gap-4">
                            <div className="flex gap-4">
                                <input 
                                    className="flex-1 bg-black/40 border border-white/10 rounded-xl px-4 py-2 text-white font-display font-bold tracking-wider placeholder:text-gray-600 outline-none focus:border-arura-cyan/30"
                                    placeholder={labels.titlePlaceholder}
                                    value={newItem.title}
                                    onChange={(e) => setNewItem({...newItem, title: e.target.value})}
                                />
                                <select 
                                    className="bg-black/40 border border-white/10 rounded-xl px-4 py-2 text-xs text-arura-cyan font-display font-bold outline-none"
                                    value={newItem.category}
                                    onChange={(e) => setNewItem({...newItem, category: e.target.value as any})}
                                >
                                    <option value="Note">{labels.notes}</option>
                                    <option value="Snippet">{labels.snippets}</option>
                                    <option value="Draft">{labels.drafts}</option>
                                </select>
                            </div>
                            <textarea 
                                className="w-full bg-black/40 border border-white/10 rounded-xl px-4 py-3 text-sm text-gray-300 font-sans leading-relaxed min-h-[150px] outline-none focus:border-arura-cyan/30 resize-none"
                                placeholder={labels.contentPlaceholder}
                                value={newItem.content}
                                onChange={(e) => setNewItem({...newItem, content: e.target.value})}
                            />
                            <div className="flex justify-end gap-3">
                                <button 
                                    onClick={() => setIsAdding(false)}
                                    className="px-6 py-2 text-[10px] font-display font-bold tracking-widest text-gray-500 hover:text-white transition-colors"
                                >
                                    {labels.cancel}
                                </button>
                                <button 
                                    onClick={handleAddItem}
                                    className="px-6 py-2 bg-arura-cyan text-black rounded-lg text-[10px] font-display font-bold tracking-widest hover:scale-105 transition-transform shadow-[0_0_15px_rgba(0,243,255,0.3)]"
                                >
                                    {labels.save}
                                </button>
                            </div>
                        </div>
                    </motion.div>
                )}

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    <AnimatePresence>
                        {filteredItems.length > 0 ? filteredItems.map(item => (
                            <motion.div 
                                key={item.id}
                                layout
                                initial={{ opacity: 0, scale: 0.9 }}
                                animate={{ opacity: 1, scale: 1 }}
                                exit={{ opacity: 0, scale: 0.9 }}
                                className="group relative p-6 rounded-2xl bg-white/[0.02] border border-white/5 hover:border-arura-cyan/30 transition-all hover:bg-white/[0.04] flex flex-col h-[280px]"
                            >
                                <div className="flex justify-between items-start mb-4">
                                    <div className={`px-2 py-0.5 rounded text-[8px] font-display font-bold tracking-[0.2em] uppercase 
                                        ${item.category === 'Note' ? 'bg-blue-500/10 text-blue-400' : item.category === 'Snippet' ? 'bg-purple-500/10 text-purple-400' : 'bg-orange-500/10 text-orange-400'}`}>
                                        {item.category === 'Note' ? labels.notes : item.category === 'Snippet' ? labels.snippets : labels.drafts}
                                    </div>
                                    <button 
                                        onClick={() => deleteItem(item.id)}
                                        className="text-gray-600 hover:text-red-400 transition-colors opacity-0 group-hover:opacity-100"
                                    >
                                        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"/></svg>
                                    </button>
                                </div>
                                <h3 className="text-base font-display font-bold text-white mb-2 line-clamp-1 group-hover:text-arura-cyan transition-colors">
                                    {item.title}
                                </h3>
                                <div className="flex-1 text-xs text-gray-400 font-sans leading-relaxed overflow-hidden">
                                    <p className="line-clamp-6">{item.content}</p>
                                </div>
                                <div className="mt-4 pt-4 border-t border-white/5 flex justify-between items-center shrink-0">
                                    <span className="text-[8px] text-gray-600 font-mono uppercase">
                                        {item.timestamp?.seconds ? new Date(item.timestamp.seconds * 1000).toLocaleDateString() : (item.timestamp instanceof Date ? item.timestamp.toLocaleDateString() : 'Recent')}
                                    </span>
                                    <button className="text-[9px] font-display font-bold text-arura-cyan tracking-widest uppercase opacity-0 group-hover:opacity-100 transition-all hover:tracking-[0.2em]">
                                        Open
                                    </button>
                                </div>
                            </motion.div>
                        )) : (
                            <div className="col-span-full py-20 flex flex-col items-center text-center opacity-40">
                                <svg className="w-16 h-16 mb-4 text-gray-600" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10"/></svg>
                                <p className="text-sm font-display tracking-widest">{labels.empty}</p>
                            </div>
                        )}
                    </AnimatePresence>
                </div>
            </main>
        </div>
    );
};
