import React, { useState, useEffect } from 'react';
import { AppSettings, AppView } from '../types';
import { db, auth } from '../firebase';
import { collection, query, orderBy, onSnapshot, addDoc, serverTimestamp, doc, deleteDoc } from 'firebase/firestore';

export interface PromptItem {
    id: string;
    title: string;
    description: string;
    content: string;
    category: 'System' | 'Coding' | 'Writing' | 'Other';
    timestamp: any;
}

interface PromptLibraryViewProps {
    settings: AppSettings;
    onUsePrompt: (promptText: string) => void;
}

export const PromptLibraryView: React.FC<PromptLibraryViewProps> = ({ settings, onUsePrompt }) => {
    const [prompts, setPrompts] = useState<PromptItem[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [isAdding, setIsAdding] = useState(false);
    const [newItem, setNewItem] = useState<{title: string, description: string, content: string, category: 'System' | 'Coding' | 'Writing' | 'Other'}>({ 
        title: '', 
        description: '', 
        content: '', 
        category: 'Coding' 
    });
    const [searchQuery, setSearchQuery] = useState('');

    const t = {
        KH: {
            title: 'បណ្ណាល័យប្រំម',
            desc: 'បង្កើត និងរក្សាទុកពាក្យបញ្ជាសម្រាប់ AI ។',
            addBtn: 'បន្ថែមប្រំមថ្មី',
            search: 'ស្វែងរកប្រំម...',
            use: 'ប្រើប្រាស់',
            delete: 'លុប',
            titleLabel: 'ចំណងជើង',
            descLabel: 'ការពិពណ៌នា',
            contentLabel: 'ខ្លឹមសារប្រំម',
            categoryLabel: 'ប្រភេទ',
            cancel: 'បោះបង់',
            save: 'រក្សាទុក'
        },
        EN: {
            title: 'PROMPT HUB',
            desc: 'Manage and reuse your favorite AI prompts.',
            addBtn: 'NEW PROMPT',
            search: 'Search prompts...',
            use: 'USE',
            delete: 'DELETE',
            titleLabel: 'Title',
            descLabel: 'Description',
            contentLabel: 'Prompt Content',
            categoryLabel: 'Category',
            cancel: 'CANCEL',
            save: 'SAVE'
        }
    };

    const labels = settings.language === 'Khmer' ? t.KH : t.EN;

    useEffect(() => {
        if (!auth.currentUser) {
            setIsLoading(false);
            return;
        }

        const q = query(
            collection(db, 'users', auth.currentUser.uid, 'prompts'),
            orderBy('timestamp', 'desc')
        );

        const unsubscribe = onSnapshot(q, (snapshot) => {
            const fetchedItems = snapshot.docs.map(doc => ({
                id: doc.id,
                ...doc.data()
            })) as PromptItem[];
            setPrompts(fetchedItems);
            setIsLoading(false);
        });

        return () => unsubscribe();
    }, [auth.currentUser]);

    const handleAddItem = async () => {
        if (!newItem.title || !newItem.content || !auth.currentUser) return;
        
        try {
            await addDoc(collection(db, 'users', auth.currentUser.uid, 'prompts'), {
                title: newItem.title,
                description: newItem.description,
                content: newItem.content,
                category: newItem.category,
                timestamp: serverTimestamp()
            });
            setNewItem({ title: '', description: '', content: '', category: 'Coding' });
            setIsAdding(false);
        } catch (error) {
            console.error("Error adding prompt:", error);
        }
    };

    const deleteItem = async (id: string) => {
        if (!auth.currentUser) return;
        try {
            await deleteDoc(doc(db, 'users', auth.currentUser.uid, 'prompts', id));
        } catch (error) {
            console.error("Error deleting prompt:", error);
        }
    };

    const filteredPrompts = prompts.filter(p => 
        p.title.toLowerCase().includes(searchQuery.toLowerCase()) || 
        p.content.toLowerCase().includes(searchQuery.toLowerCase())
    );

    return (
        <div className="h-full flex flex-col p-4 md:p-8 animate-in slide-in-from-bottom-4 duration-500 overflow-hidden text-white">
            <header className="mb-8 flex flex-col md:flex-row md:items-end justify-between gap-4 shrink-0">
                <div>
                    <h1 className="text-2xl md:text-3xl font-display font-bold text-arura-cyan tracking-[0.2em] uppercase mb-2">
                        {labels.title}
                    </h1>
                    <p className="text-sm text-gray-400 font-sans max-w-xl">
                        {labels.desc}
                    </p>
                </div>
                <button 
                    onClick={() => setIsAdding(true)}
                    className="px-6 py-3 bg-arura-cyan/10 text-arura-cyan border border-arura-cyan/20 rounded-xl hover:bg-arura-cyan hover:text-black transition-all flex items-center justify-center gap-2 font-display font-bold text-xs tracking-widest shadow-xl group shrink-0"
                >
                    <svg className="w-4 h-4 group-hover:rotate-90 transition-transform" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4"/></svg>
                    {labels.addBtn}
                </button>
            </header>

            <div className="flex-1 overflow-hidden flex flex-col">
                <div className="mb-6 relative shrink-0">
                    <svg className="w-5 h-5 absolute left-4 top-1/2 -translate-y-1/2 text-gray-500" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"/></svg>
                    <input 
                        type="text"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder={labels.search}
                        className="w-full bg-[#1e1e1e] text-white border border-white/10 rounded-xl py-3 pl-12 pr-4 focus:outline-none focus:border-arura-cyan focus:ring-1 focus:ring-arura-cyan transition-all font-sans text-sm"
                    />
                </div>

                {isAdding && (
                    <div className="mb-6 p-6 bg-white/5 border border-white/10 rounded-xl shrink-0">
                        <div className="flex flex-col gap-4">
                            <input 
                                type="text"
                                value={newItem.title}
                                onChange={(e) => setNewItem({...newItem, title: e.target.value})}
                                placeholder={labels.titleLabel}
                                className="bg-black/50 text-white border border-white/10 rounded-lg px-4 py-2 focus:outline-none focus:border-arura-cyan text-sm"
                            />
                            <input 
                                type="text"
                                value={newItem.description}
                                onChange={(e) => setNewItem({...newItem, description: e.target.value})}
                                placeholder={labels.descLabel}
                                className="bg-black/50 text-white border border-white/10 rounded-lg px-4 py-2 focus:outline-none focus:border-arura-cyan text-sm"
                            />
                            <div className="flex gap-4">
                                {(["System", "Coding", "Writing", "Other"] as const).map(cat => (
                                    <button 
                                        key={cat}
                                        onClick={() => setNewItem({...newItem, category: cat})}
                                        className={`px-3 py-1.5 rounded-lg text-xs font-mono transition-all ${newItem.category === cat ? 'bg-arura-cyan/20 text-arura-cyan border border-arura-cyan/50' : 'bg-black/50 text-gray-500 border border-transparent hover:text-gray-300'}`}
                                    >
                                        {cat}
                                    </button>
                                ))}
                            </div>
                            <textarea 
                                value={newItem.content}
                                onChange={(e) => setNewItem({...newItem, content: e.target.value})}
                                placeholder={labels.contentLabel}
                                rows={4}
                                className="bg-black/50 text-white border border-white/10 rounded-lg px-4 py-2 focus:outline-none focus:border-arura-cyan text-sm custom-scrollbar"
                            />
                            <div className="flex justify-end gap-3 mt-2">
                                <button 
                                    onClick={() => setIsAdding(false)}
                                    className="px-4 py-2 text-xs font-display font-bold tracking-widest text-gray-400 hover:text-white transition-colors"
                                >
                                    {labels.cancel}
                                </button>
                                <button 
                                    onClick={handleAddItem}
                                    disabled={!newItem.title || !newItem.content}
                                    className="px-6 py-2 bg-arura-cyan text-black rounded-lg text-xs font-display font-bold tracking-widest hover:bg-[#00d0e0] transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                                >
                                    {labels.save}
                                </button>
                            </div>
                        </div>
                    </div>
                )}

                <div className="flex-1 overflow-y-auto custom-scrollbar pr-2 mb-6">
                    {isLoading ? (
                         <div className="h-full flex items-center justify-center">
                              <div className="w-10 h-10 border-2 border-arura-cyan/20 border-t-arura-cyan rounded-full animate-spin" />
                         </div>
                    ) : (
                        <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-4">
                            {filteredPrompts.map(prompt => (
                                <div key={prompt.id} className="group bg-[#1e1e1e] border border-white/5 rounded-xl p-5 hover:border-arura-cyan/30 hover:shadow-[0_4px_20px_rgba(0,243,255,0.05)] transition-all flex flex-col justify-between">
                                    <div>
                                        <div className="flex justify-between items-start mb-2">
                                            <h3 className="font-sans font-bold text-gray-200 text-sm">{prompt.title}</h3>
                                            <span className="px-2 py-1 bg-white/5 rounded text-[10px] font-mono text-arura-cyan uppercase">{prompt.category}</span>
                                        </div>
                                        <p className="text-xs text-gray-500 mb-4 line-clamp-2 leading-relaxed">{prompt.description}</p>
                                        <div className="bg-black/50 rounded-lg p-3 text-xs text-gray-400 font-mono line-clamp-3 mb-4 border border-white/5">
                                            {prompt.content}
                                        </div>
                                    </div>
                                    <div className="flex justify-between items-center pt-3 border-t border-white/5">
                                        <button 
                                            onClick={() => deleteItem(prompt.id)}
                                            className="p-1.5 text-gray-600 hover:text-red-500 transition-colors opacity-0 group-hover:opacity-100"
                                            title={labels.delete}
                                        >
                                            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"/></svg>
                                        </button>
                                        <button 
                                            onClick={() => onUsePrompt(prompt.content)}
                                            className="flex items-center gap-2 px-3 py-1.5 bg-arura-cyan/10 text-arura-cyan rounded text-[10px] font-display font-bold tracking-widest hover:bg-arura-cyan hover:text-black transition-all"
                                        >
                                            <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14 5l7 7m0 0l-7 7m7-7H3"/></svg>
                                            {labels.use}
                                        </button>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};
