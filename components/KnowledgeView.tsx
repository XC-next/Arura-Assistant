import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { AppSettings } from '../types';
import { db, auth } from '../firebase';
import { collection, query, orderBy, onSnapshot, addDoc, serverTimestamp, doc, deleteDoc } from 'firebase/firestore';

interface KnowledgeFile {
    id: string;
    name: string;
    size: string;
    type: string;
    date: any;
    category: 'System' | 'External' | 'Personal';
    status: 'Indexed' | 'Ready' | 'Processing';
}

interface KnowledgeViewProps {
    settings: AppSettings;
}

export const KnowledgeView: React.FC<KnowledgeViewProps> = ({ settings }) => {
    const [files, setFiles] = useState<KnowledgeFile[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const fileInputRef = useRef<HTMLInputElement>(null);

    const t = {
        KH: {
            title: 'មូលដ្ឋានចំណេះដឹង',
            desc: 'ទិន្នន័យដែល AI ប្រើប្រាស់ដើម្បីយល់ពីបរិបទរបស់អ្នក។',
            upload: 'បញ្ចូលទិន្នន័យថ្មី',
            fileName: 'ឈ្មោះឯកសារ',
            type: 'ប្រភេទ',
            size: 'ទំហំ',
            status: 'ស្ថានភាព',
            category: 'ចំណាត់ថ្នាក់',
            all: 'ទាំងអស់',
            personal: 'ផ្ទាល់ខ្លួន',
            system: 'ប្រព័ន្ធ',
            empty: 'មិនមានឯកសារនៅឡើយទេ។',
            indexNow: 'រៀបចំលិបិក្រម'
        },
        EN: {
            title: 'KNOWLEDGE BASE',
            desc: 'Data used by AI to understand your specific context.',
            upload: 'UPLOAD NEW DATA',
            fileName: 'FILE NAME',
            type: 'TYPE',
            size: 'SIZE',
            status: 'STATUS',
            category: 'CATEGORY',
            all: 'ALL',
            personal: 'PERSONAL',
            system: 'SYSTEM',
            empty: 'No knowledge files found.',
            indexNow: 'INDEX NOW'
        }
    };

    const labels = settings.language === 'Khmer' ? t.KH : t.EN;

    useEffect(() => {
        if (!auth.currentUser) {
            setIsLoading(false);
            return;
        }

        const q = query(
            collection(db, 'users', auth.currentUser.uid, 'knowledge'),
            orderBy('date', 'desc')
        );

        const unsubscribe = onSnapshot(q, (snapshot) => {
            const fetchedFiles = snapshot.docs.map(doc => ({
                id: doc.id,
                ...doc.data()
            })) as KnowledgeFile[];
            setFiles(fetchedFiles);
            setIsLoading(false);
        });

        return () => unsubscribe();
    }, [auth.currentUser]);

    const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file || !auth.currentUser) return;

        const fileSize = (file.size / (1024 * 1024)).toFixed(1) + ' MB';
        const fileType = file.name.split('.').pop()?.toUpperCase() || 'FILE';

        try {
            await addDoc(collection(db, 'users', auth.currentUser.uid, 'knowledge'), {
                name: file.name,
                size: fileSize,
                type: fileType,
                date: serverTimestamp(),
                category: 'Personal',
                status: 'Processing'
            });
            // In a real app, you'd trigger a background job to index the file
        } catch (error) {
            console.error("Upload error:", error);
        }
    };

    const deleteFile = async (id: string) => {
        if (!auth.currentUser) return;
        try {
            await deleteDoc(doc(db, 'users', auth.currentUser.uid, 'knowledge', id));
        } catch (error) {
            console.error("Delete error:", error);
        }
    };

    return (
        <div className="h-full flex flex-col p-4 md:p-8 animate-in slide-in-from-right-4 duration-500 overflow-hidden">
            <header className="mb-10 shrink-0">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
                    <div>
                        <h1 className="text-2xl md:text-3xl font-display font-bold text-arura-cyan tracking-[0.2em] uppercase">
                            {labels.title}
                        </h1>
                        <p className="text-gray-400 text-sm font-sans font-medium mt-1 uppercase tracking-wider opacity-60">
                            {labels.desc}
                        </p>
                    </div>
                    <div className="flex gap-4">
                        <input 
                            type="file" 
                            ref={fileInputRef}
                            onChange={handleUpload}
                            className="hidden"
                        />
                        <button 
                            onClick={() => fileInputRef.current?.click()}
                            className="px-6 py-3 bg-white/5 text-white border border-white/10 rounded-xl hover:border-arura-cyan hover:text-arura-cyan transition-all flex items-center gap-3 font-display font-bold text-xs tracking-widest shadow-xl group"
                        >
                            <svg className="w-4 h-4 group-hover:scale-110 transition-transform" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a2 2 0 002 2h12a2 2 0 002-2v-1m-4-8l-4-4m0 0L8 8m4-4v12"/></svg>
                            {labels.upload}
                        </button>
                    </div>
                </div>
            </header>

            <main className="flex-1 overflow-hidden flex flex-col bg-white/[0.02] border border-white/5 rounded-2xl">
                {isLoading ? (
                    <div className="flex-1 flex items-center justify-center">
                         <div className="w-10 h-10 border-2 border-arura-cyan/20 border-t-arura-cyan rounded-full animate-spin" />
                    </div>
                ) : (
                    <div className="overflow-x-auto custom-scrollbar">
                        <table className="w-full text-left border-collapse min-w-[700px]">
                            <thead>
                                <tr className="border-b border-white/5 bg-white/[0.02]">
                                    <th className="px-6 py-4 text-[10px] font-display font-bold text-gray-500 tracking-widest uppercase">{labels.fileName}</th>
                                    <th className="px-6 py-4 text-[10px] font-display font-bold text-gray-500 tracking-widest uppercase">{labels.type}</th>
                                    <th className="px-6 py-4 text-[10px] font-display font-bold text-gray-500 tracking-widest uppercase">{labels.size}</th>
                                    <th className="px-6 py-4 text-[10px] font-display font-bold text-gray-500 tracking-widest uppercase">{labels.category}</th>
                                    <th className="px-6 py-4 text-[10px] font-display font-bold text-gray-500 tracking-widest uppercase">{labels.status}</th>
                                    <th className="px-6 py-4 text-[10px] font-display font-bold text-gray-500 tracking-widest uppercase text-right">ACTION</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-white/5">
                                {files.map(file => (
                                    <tr key={file.id} className="group hover:bg-white/[0.02] transition-colors">
                                        <td className="px-6 py-5">
                                            <div className="flex items-center gap-3">
                                                <div className="w-8 h-8 rounded bg-arura-cyan/10 flex items-center justify-center text-arura-cyan">
                                                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"/></svg>
                                                </div>
                                                <span className="text-sm text-gray-200 font-sans font-medium group-hover:text-arura-cyan transition-colors">{file.name}</span>
                                            </div>
                                        </td>
                                        <td className="px-6 py-5 shrink-0">
                                            <span className="px-2 py-1 bg-white/5 rounded text-[9px] font-mono font-bold text-gray-400">{file.type}</span>
                                        </td>
                                        <td className="px-6 py-5 text-sm text-gray-500 font-mono">{file.size}</td>
                                        <td className="px-6 py-5">
                                            <span className={`text-[10px] font-display font-bold tracking-wider ${file.category === 'System' ? 'text-purple-400' : 'text-blue-400'}`}>
                                                {file.category === 'System' ? labels.system : labels.personal}
                                            </span>
                                        </td>
                                        <td className="px-6 py-5">
                                            <div className="flex items-center gap-2">
                                                <div className={`w-1.5 h-1.5 rounded-full ${file.status === 'Indexed' ? 'bg-green-500 shadow-[0_0_8px_#22c55e]' : 'bg-yellow-500 shadow-[0_0_8px_#eab308]'}`} />
                                                <span className="text-xs text-gray-400">{file.status}</span>
                                            </div>
                                        </td>
                                        <td className="px-6 py-5 text-right">
                                            <button 
                                                onClick={() => deleteFile(file.id)}
                                                className="text-gray-600 hover:text-red-400 transition-colors p-2"
                                            >
                                                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"/></svg>
                                            </button>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
                {files.length === 0 && (
                    <div className="flex-1 flex flex-col items-center justify-center p-12 text-center opacity-30">
                        <svg className="w-20 h-20 mb-4 text-gray-600" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M20 13V6a2 2 0 00-2-2H6a2 2 0 00-2 2v7m16 0v5a2 2 0 01-2 2H6a2 2 0 01-2-2v-5m16 0h-2.586a1 1 0 00-.707.293l-2.414 2.414a1 1 0 01-.707.293h-3.172a1 1 0 01-.707-.293l-2.414-2.414A1 1 0 006.586 13H4"/></svg>
                        <p className="text-base font-display tracking-widest uppercase">{labels.empty}</p>
                    </div>
                )}
            </main>
            
            <footer className="mt-6 p-6 rounded-2xl bg-arura-cyan/5 border border-arura-cyan/20 flex flex-col md:flex-row items-center justify-between gap-4">
                 <div className="flex items-center gap-3">
                     <div className="w-10 h-10 rounded-full bg-arura-cyan/20 flex items-center justify-center animate-pulse">
                         <svg className="w-5 h-5 text-arura-cyan" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z"/></svg>
                     </div>
                     <div>
                         <div className="text-xs font-display font-bold text-white tracking-wider uppercase">Auto-sync Active</div>
                         <div className="text-[10px] text-gray-500 font-sans">AI context re-evaluation in progress...</div>
                     </div>
                 </div>
                 <button className="w-full md:w-auto px-6 py-2 bg-arura-cyan/30 text-arura-cyan border border-arura-cyan/30 rounded-lg hover:bg-arura-cyan hover:text-black transition-all font-display font-bold text-[10px] tracking-widest uppercase">
                     {labels.indexNow}
                 </button>
            </footer>
        </div>
    );
};
