import React, { useState, useEffect } from 'react';
import { db } from '../firebase';
import { collection, query, orderBy, limit, onSnapshot, addDoc, serverTimestamp } from 'firebase/firestore';

interface ProjectInfo {
    id: string;
    title: string;
    description: string;
    authorName: string;
    files: any[];
    createdAt: number;
    likes: number;
}

export const CommunityView: React.FC = () => {
    const [projects, setProjects] = useState<ProjectInfo[]>([]);
    const [isLoading, setIsLoading] = useState(true);

    useEffect(() => {
        const fetchProjects = async () => {
             try {
                const q = query(
                    collection(db, 'published_projects'),
                    orderBy('createdAt', 'desc'),
                    limit(20)
                );
                
                const unsubscribe = onSnapshot(q, (snapshot) => {
                    const fetchedProjects = snapshot.docs.map(doc => ({
                        id: doc.id,
                        ...doc.data()
                    })) as ProjectInfo[];
                    
                    if (fetchedProjects.length === 0) {
                        // Fallback if no projects exist yet
                        setProjects([
                            {
                                id: '1',
                                title: 'Neon Calculator',
                                description: 'A cyberpunk-themed calculator with glassmorphism.',
                                authorName: 'CyberDev',
                                files: [],
                                createdAt: Date.now() - 86400000,
                                likes: 124
                            },
                        ]);
                    } else {
                        setProjects(fetchedProjects);
                    }
                    setIsLoading(false);
                }, (error) => {
                     console.error("Error fetching projects: ", error);
                     setIsLoading(false);
                });

                return () => unsubscribe();
             } catch (error) {
                 console.error("Setup error: ", error);
                 setIsLoading(false);
             }
        };
        fetchProjects();
    }, []);

    return (
        <div className="flex-1 flex flex-col h-full bg-black/40 p-4 md:p-8 lg:p-12 overflow-y-auto custom-scrollbar">
            <h2 className="text-2xl md:text-3xl font-display text-green-400 mb-2 drop-shadow-[0_0_10px_rgba(34,197,94,0.3)]">COMMUNITY SHOWCASE</h2>
            <p className="text-xs md:text-sm text-gray-400 mb-6 md:mb-8 font-sans">កន្លែងតាំងបង្ហាញស្នាដៃ - Explore, fork, and learn from open-source projects built with ARURA.</p>
            
            {isLoading ? (
                <div className="flex items-center justify-center flex-1">
                    <div className="w-10 h-10 border-4 border-green-500/20 border-t-green-500 rounded-full animate-spin" />
                </div>
            ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 md:gap-6">
                    {projects.map(project => (
                        <div key={project.id} className="bg-[#1e1e1e] border border-white/10 rounded-xl p-4 md:p-5 hover:border-green-500/50 transition-colors group flex flex-col">
                            <div className="flex justify-between items-start mb-3 md:mb-4">
                                <h3 className="text-base md:text-lg font-bold text-white group-hover:text-green-400 transition-colors">{project.title}</h3>
                                <div className="flex items-center gap-1 text-xs text-green-500 bg-green-500/10 px-2 py-1 rounded-full">
                                    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" className="w-3 h-3">
                                        <path d="M11.645 20.91l-.007-.003-.022-.012a15.247 15.247 0 01-.383-.218 25.18 25.18 0 01-4.244-3.17C4.688 15.36 2.25 12.174 2.25 8.25 2.25 5.322 4.714 3 7.688 3A5.5 5.5 0 0112 5.052 5.5 5.5 0 0116.313 3c2.973 0 5.437 2.322 5.437 5.25 0 3.925-2.438 7.111-4.739 9.256a25.175 25.175 0 01-4.244 3.17 15.247 15.247 0 01-.383.219l-.022.012-.007.004-.003.001a.752.752 0 01-.704 0l-.003-.001z" />
                                    </svg>
                                    {project.likes}
                                </div>
                            </div>
                            <p className="text-sm text-gray-400 flex-1 mb-4">{project.description}</p>
                            <div className="flex items-center justify-between border-t border-white/10 pt-4 mt-auto">
                                <span className="text-xs text-gray-500 font-mono">By @{project.authorName}</span>
                                <button className="px-3 py-1.5 bg-green-500/20 text-green-400 rounded text-xs font-semibold hover:bg-green-500 hover:text-black transition-colors">
                                    Fork Project
                                </button>
                            </div>
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
};
