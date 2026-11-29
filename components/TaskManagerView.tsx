import React, { useState, useEffect } from 'react';
import { db, auth } from '../firebase';
import { collection, query, orderBy, onSnapshot, addDoc, serverTimestamp, doc, updateDoc, deleteDoc, writeBatch } from 'firebase/firestore';
import { sendMessageStream } from '../services/geminiService';

interface Task {
    id: string;
    title: string;
    description: string;
    isCompleted: boolean;
    priority: 'low' | 'medium' | 'high';
    createdAt: any;
}

export const TaskManagerView: React.FC = () => {
    const [tasks, setTasks] = useState<Task[]>([]);
    const [newTaskTitle, setNewTaskTitle] = useState('');
    const [isLoading, setIsLoading] = useState(true);
    const [isSorting, setIsSorting] = useState(false);
    const [showHelp, setShowHelp] = useState(false);

    useEffect(() => {
        if (!auth.currentUser) {
            // Use local storage
            const savedTasks = localStorage.getItem('arura_tasks');
            if (savedTasks && savedTasks !== "undefined") {
                try {
                    setTasks(JSON.parse(savedTasks));
                } catch (e) {
                    console.error("Failed to parse tasks", e);
                }
            }
            setIsLoading(false);
            return;
        }
        
        const q = query(
            collection(db, 'users', auth.currentUser.uid, 'tasks'),
            orderBy('createdAt', 'desc')
        );

        const unsubscribe = onSnapshot(q, (snapshot) => {
            const fetchedTasks = snapshot.docs.map(doc => ({
                id: doc.id,
                ...doc.data()
            })) as Task[];
            setTasks(fetchedTasks);
            setIsLoading(false);
        }, (error) => {
             console.error("Task fetch error:", error);
             setIsLoading(false);
        });

        return () => unsubscribe();
    }, [auth.currentUser]);

    const handleAddTask = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!newTaskTitle.trim()) return;

        if (!auth.currentUser) {
            const newTask: Task = {
                id: Date.now().toString(),
                title: newTaskTitle,
                description: '',
                isCompleted: false,
                priority: 'medium',
                createdAt: new Date().toISOString()
            };
            const updatedTasks = [newTask, ...tasks];
            setTasks(updatedTasks);
            localStorage.setItem('arura_tasks', JSON.stringify(updatedTasks));
            setNewTaskTitle('');
            return;
        }

        try {
            await addDoc(collection(db, 'users', auth.currentUser.uid, 'tasks'), {
                title: newTaskTitle,
                description: '',
                isCompleted: false,
                priority: 'medium',
                createdAt: serverTimestamp()
            });
            setNewTaskTitle('');
        } catch (error) {
            console.error("Error adding task: ", error);
        }
    };

    const toggleTaskStatus = async (taskId: string, currentStatus: boolean) => {
        if (!auth.currentUser) {
            const updatedTasks = tasks.map(t => 
                t.id === taskId ? { ...t, isCompleted: !currentStatus } : t
            );
            setTasks(updatedTasks);
            localStorage.setItem('arura_tasks', JSON.stringify(updatedTasks));
            return;
        }
        
        try {
            const taskRef = doc(db, 'users', auth.currentUser.uid, 'tasks', taskId);
            await updateDoc(taskRef, {
                isCompleted: !currentStatus
            });
        } catch (error) {
            console.error("Error updating task: ", error);
        }
    };

    const deleteTask = async (taskId: string) => {
        if (!auth.currentUser) {
            const updatedTasks = tasks.filter(t => t.id !== taskId);
            setTasks(updatedTasks);
            localStorage.setItem('arura_tasks', JSON.stringify(updatedTasks));
            return;
        }
        
        try {
            await deleteDoc(doc(db, 'users', auth.currentUser.uid, 'tasks', taskId));
        } catch (error) {
            console.error("Error deleting task: ", error);
        }
    }

    const sortTasksWithAI = async () => {
        if (!auth.currentUser || tasks.length < 2) return;
        setIsSorting(true);

        const currentTasksJSON = JSON.stringify(tasks.map(t => ({ id: t.id, title: t.title })));
        
        const systemPrompt = `
        You are an intelligent task manager.
        The user has provided a JSON array of their tasks.
        Your job is to read these tasks and reorder them by logical priority.
        For example: "Fix bug" is higher priority than "Read a blog post".
        Return ONLY a JSON array containing the task IDs in the newly sorted order, from most important to least important.
        Example return: ["id3", "id1", "id2"]
        Do not return any other text, markdown, or explanation.
        `;

        try {
            let resultBuffer = '';
            await sendMessageStream(
                `${systemPrompt}\n\nTasks:\n${currentTasksJSON}`,
                undefined,
                'gemini-3.5-flash',
                'English',
                (chunk) => {
                    resultBuffer += chunk;
                }
            );

            // Clean up backticks if any
            resultBuffer = resultBuffer.replace(/```json/g, '').replace(/```/g, '').trim();
            
            let sortedIds;
            if (resultBuffer && resultBuffer !== 'undefined' && resultBuffer !== 'null') {
                try {
                    sortedIds = JSON.parse(resultBuffer);
                } catch (e) {
                    console.error("Task Manager: Failed to parse AI sorted results", e, resultBuffer);
                    setIsSorting(false);
                    return;
                }
            } else {
                setIsSorting(false);
                return;
            }

            if (Array.isArray(sortedIds) && sortedIds.length === tasks.length) {
                // To visually update, we need to artificially update the created time 
                // in Firestore so the order by createdAt timestamp query picks it up.
                // An alternative architecture is adding an explicit "order" field.
                const batch = writeBatch(db);
                // Give them descending timestamps based on index
                const baseTime = Date.now();
                sortedIds.forEach((id, index) => {
                    const taskRef = doc(db, 'users', auth.currentUser!.uid, 'tasks', id);
                    batch.update(taskRef, {
                        createdAt: new Date(baseTime - (index * 1000))
                    });
                });
                await batch.commit();
            }
        } catch (error) {
            console.error("AI Sort Error:", error);
            alert("Could not automatically sort your tasks. Please try again.");
        } finally {
            setIsSorting(false);
        }
    };

    return (
        <div className="flex-1 flex flex-col h-full bg-black/40 p-4 md:p-8 lg:p-12 overflow-hidden relative">
            {showHelp && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in" onClick={() => setShowHelp(false)}>
                    <div className="bg-[#0f172a] border border-yellow-500/30 rounded-2xl p-6 max-w-lg w-full shadow-[0_0_50px_rgba(234,179,8,0.15)] relative" onClick={e => e.stopPropagation()}>
                        <button onClick={() => setShowHelp(false)} className="absolute top-4 right-4 text-gray-500 hover:text-white transition-colors bg-white/5 rounded-full p-1.5 hover:bg-red-500/20">
                            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-5 h-5"><path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" /></svg>
                        </button>
                        <h3 className="text-xl font-bold text-white mb-4 flex items-center gap-2 font-display">
                            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-5 h-5 text-yellow-400"><path strokeLinecap="round" strokeLinejoin="round" d="M11.25 11.25l.041-.02a.75.75 0 011.063.852l-.708 2.836a.75.75 0 001.063.853l.041-.021M21 12a9 9 0 11-18 0 9 9 0 0118 0zm-9-3.75h.008v.008H12V8.25z" /></svg>
                            របៀបប្រើប្រាស់មុខងារ
                        </h3>
                        <div className="space-y-4 text-sm text-gray-300 leading-relaxed font-sans">
                            <p><strong className="text-yellow-400 uppercase">TASK MANAGER</strong> ជាឧបករណ៍សម្រាប់កត់ត្រានិងគ្រប់គ្រងកិច្ចការប្រចាំថ្ងៃរបស់អ្នកឱ្យមានរបៀបរៀបរយ។</p>
                            <ul className="list-disc pl-5 space-y-2 text-gray-400">
                                <li>បញ្ចូលឈ្មោះកិច្ចការដែលអ្នកចង់ធ្វើនៅក្នុងប្រអប់ ហើយចុចប៊ូតុង <b>"Add Task"</b>។</li>
                                <li>អ្នកអាចប្រើប៊ូតុង <b>"Sort AI"</b> ដើម្បីឱ្យប្រព័ន្ធ AI ជួយរៀបចំកិច្ចការតាមលំដាប់លំដោយអាទិភាពចុះ។</li>
                                <li>អ្នកអាចចុចលើកិច្ចការដើម្បីកត់សម្គាល់ថាបានធ្វើរួចរាល់ (Mark as complete)។</li>
                                <li>មុខងារនេះមានផ្ទុកទិន្នន័យ (Cloud sync) ដែលអនុញ្ញាតឱ្យអ្នករក្សាទុកកិច្ចការទាំងនោះបានគ្រប់ពេលវេលា។</li>
                            </ul>
                        </div>
                        <div className="mt-6 flex justify-end">
                            <button onClick={() => setShowHelp(false)} className="px-5 py-2 bg-yellow-500 hover:bg-yellow-400 text-black text-sm font-bold rounded-lg transition-colors shadow-lg">
                                យល់ព្រម
                            </button>
                        </div>
                    </div>
                </div>
            )}
            <div className="max-w-3xl w-full mx-auto h-full flex flex-col">
                <div className="flex items-start sm:items-center justify-between mb-2 flex-col sm:flex-row gap-3">
                    <h2 className="text-2xl md:text-3xl font-display text-yellow-400 drop-shadow-[0_0_10px_rgba(234,179,8,0.3)] flex items-center gap-2 md:gap-3">
                        <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-6 h-6 md:w-8 md:h-8 shrink-0">
                            <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 13.5l10.5-11.25L12 10.5h8.25L9.75 21.75 12 13.5H3.75z" />
                        </svg>
                        <span className="truncate">AI TASK MANAGER</span>
                    </h2>
                    <button onClick={() => setShowHelp(true)} className="flex items-center gap-1.5 px-3 py-1.5 bg-yellow-500/10 text-yellow-400 hover:bg-yellow-500/20 hover:text-yellow-300 border border-yellow-500/30 hover:border-yellow-500/50 rounded-full text-xs font-semibold transition-all shadow-[0_0_10px_rgba(234,179,8,0.1)]">
                        <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2.5} stroke="currentColor" className="w-4 h-4"><path strokeLinecap="round" strokeLinejoin="round" d="M11.25 11.25l.041-.02a.75.75 0 011.063.852l-.708 2.836a.75.75 0 001.063.853l.041-.021M21 12a9 9 0 11-18 0 9 9 0 0118 0zm-9-3.75h.008v.008H12V8.25z" /></svg>
                        របៀបប្រើប្រាស់
                    </button>
                </div>
                <p className="text-xs md:text-sm text-gray-400 mb-6 md:mb-8 font-sans">ជំនួយការឆ្លាតវៃសម្រាប់កិច្ចការប្រចាំថ្ងៃ - Let AI help you organize your workflow.</p>
                
                <div className="relative mb-4 md:mb-6 rounded-xl overflow-hidden p-[2px] group">
                    <div className="absolute top-1/2 left-1/2 w-[200%] h-[200%] -translate-x-1/2 -translate-y-1/2 bg-[conic-gradient(white,#ff69b4,yellow,#0088ff,#00ff00,#ff0000,#800080,white)] animate-[spin_4s_linear_infinite] z-0" />
                    
                    <form onSubmit={handleAddTask} className="relative z-10 flex flex-col sm:flex-row gap-2 bg-[#050a14] p-2 rounded-[10px]">
                        <input 
                            type="text" 
                            value={newTaskTitle}
                            onChange={(e) => setNewTaskTitle(e.target.value)}
                            placeholder="Add a new task (e.g. Update UI components)..."
                            className="flex-1 bg-[#1e1e1e]/50 border border-transparent rounded-lg px-3 py-2 text-sm md:text-base text-white focus:border-yellow-500/50 outline-none transition-colors"
                        />
                        <div className="flex gap-2 w-full sm:w-auto">
                            <button 
                                type="submit"
                                disabled={!newTaskTitle.trim()}
                                className="flex-1 sm:flex-none px-4 py-2 bg-yellow-500/20 text-yellow-400 border border-yellow-500/30 text-sm font-bold rounded-lg hover:bg-yellow-500 hover:text-black transition-colors disabled:opacity-50"
                            >
                                Add Task
                            </button>
                            <button 
                                 type="button" 
                                 onClick={sortTasksWithAI}
                                 disabled={isSorting || tasks.length < 2}
                                 className="px-3 py-2 bg-purple-500/20 border border-purple-500/30 hover:bg-purple-500 hover:text-black text-purple-400 rounded-lg transition-colors flex items-center justify-center gap-2 disabled:opacity-50 text-sm shrink-0"
                                 title="Auto-organize with AI"
                            >
                            {isSorting ? (
                                <span className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin block" />
                            ) : (
                                <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" className="w-4 h-4">
                                   <path fillRule="evenodd" d="M9.315 7.584C12.195 3.883 16.695 1.5 21.5 1.5c-1.5 4.805-3.883 9.305-7.584 12.185a1.5 1.5 0 01-2.122 0l-2.48-2.479a1.5 1.5 0 010-2.122L9.315 7.584zM2.48 19.398a1.5 1.5 0 000 2.122l2.479 2.48a1.5 1.5 0 002.122 0l2.48-2.48a1.5 1.5 0 000-2.122l-2.48-2.48a1.5 1.5 0 00-2.122 0l-2.48 2.48z" clipRule="evenodd" />
                                </svg>
                            )}
                            {isSorting ? 'Sorting...' : 'Sort AI'}
                        </button>
                        </div>
                    </form>
                </div>

                <div className="flex-1 overflow-y-auto custom-scrollbar border border-white/10 rounded-xl bg-[#1e1e1e]/50 p-4">
                    {isLoading ? (
                        <div className="flex justify-center py-10">
                            <span className="w-8 h-8 border-4 border-yellow-500/20 border-t-yellow-500 rounded-full animate-spin block" />
                        </div>
                    ) : tasks.length === 0 ? (
                        <div className="flex flex-col items-center justify-center h-full text-gray-500">
                             <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-16 h-16 mb-4 opacity-50">
                               <path strokeLinecap="round" strokeLinejoin="round" d="M9 12h3.75M9 15h3.75M9 18h3.75m3 .75H18a2.25 2.25 0 002.25-2.25V6.108c0-1.135-.845-2.098-1.976-2.192a48.424 48.424 0 00-1.123-.08m-5.801 0c-.065.21-.1.433-.1.664 0 .414.336.75.75.75h4.5a.75.75 0 00.75-.75 2.25 2.25 0 00-.1-.664m-5.8 0A2.251 2.251 0 0113.5 2.25H15c1.012 0 1.867.668 2.15 1.586m-5.8 0c-.376.023-.75.05-1.124.08C9.095 4.01 8.25 4.973 8.25 6.108V8.25m0 0H4.875c-.621 0-1.125.504-1.125 1.125v11.25c0 .621.504 1.125 1.125 1.125h9.75c.621 0 1.125-.504 1.125-1.125V9.375c0-.621-.504-1.125-1.125-1.125H8.25zM6.75 12h.008v.008H6.75V12zm0 3h.008v.008H6.75V15zm0 3h.008v.008H6.75V18z" />
                             </svg>
                             <p>You have no tasks yet.</p>
                        </div>
                    ) : (
                        <div className="space-y-2">
                            {tasks.map(task => (
                                <div key={task.id} className={`flex items-center justify-between p-3 rounded-lg border ${task.isCompleted ? 'bg-black/40 border-white/5 opacity-50' : 'bg-[#2a2a2a] border-white/10 hover:border-yellow-500/50'} transition-all`}>
                                    <div className="flex items-center gap-3 flex-1 overflow-hidden">
                                        <button 
                                            onClick={() => toggleTaskStatus(task.id, task.isCompleted)}
                                            className={`flex-shrink-0 w-5 h-5 rounded border flex items-center justify-center transition-colors ${task.isCompleted ? 'bg-yellow-500 border-yellow-500 text-black' : 'border-gray-500 hover:border-yellow-500'}`}
                                        >
                                            {task.isCompleted && (
                                                <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" className="w-4 h-4">
                                                    <path fillRule="evenodd" d="M19.916 4.626a.75.75 0 01.208 1.04l-9 13.5a.75.75 0 01-1.154.114l-6-6a.75.75 0 011.06-1.06l5.353 5.353 8.493-12.739a.75.75 0 011.04-.208z" clipRule="evenodd" />
                                                </svg>
                                            )}
                                        </button>
                                        <span className={`truncate ${task.isCompleted ? 'line-through text-gray-500' : 'text-gray-200'}`}>
                                            {task.title}
                                        </span>
                                    </div>
                                    <button 
                                         onClick={() => deleteTask(task.id)}
                                         className="p-2 text-gray-500 hover:text-red-500 transition-colors"
                                    >
                                         <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-4 h-4">
                                           <path strokeLinecap="round" strokeLinejoin="round" d="M14.74 9l-.346 9m-4.788 0L9.26 9m9.968-3.21c.342.052.682.107 1.022.166m-1.022-.165L18.16 19.673a2.25 2.25 0 01-2.244 2.077H8.084a2.25 2.25 0 01-2.244-2.077L4.772 5.79m14.456 0a48.108 48.108 0 00-3.478-.397m-12 .562c.34-.059.68-.114 1.022-.165m0 0a48.11 48.11 0 013.478-.397m7.5 0v-.916c0-1.18-.91-2.164-2.09-2.201a51.964 51.964 0 00-3.32 0c-1.18.037-2.09 1.022-2.09 2.201v.916m7.5 0a48.667 48.667 0 00-7.5 0" />
                                         </svg>
                                    </button>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};
