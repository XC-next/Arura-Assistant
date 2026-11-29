import React, { useState, useEffect, useRef } from 'react';
import { generateText } from '../services/geminiService';
import mermaid from 'mermaid';

export const FlowBuilderView: React.FC = () => {
    const [description, setDescription] = useState('');
    const [mermaidCode, setMermaidCode] = useState('');
    const [isGenerating, setIsGenerating] = useState(false);
    const mermaidRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        mermaid.initialize({ startOnLoad: false, theme: 'dark' });
    }, []);

    useEffect(() => {
        if (mermaidCode && mermaidRef.current) {
            mermaidRef.current.removeAttribute('data-processed');
            mermaid.run({
                nodes: [mermaidRef.current],
            }).catch(console.error);
        }
    }, [mermaidCode]);

    const handleGenerate = async () => {
        if (!description.trim()) return;
        setIsGenerating(true);
        setMermaidCode('');
        
        try {
            const prompt = `You are an expert at creating Mermaid.js diagrams. Generate ONLY valid Mermaid.js code for a flowchart based on the following description. 
IMPORTANT: 
- Do NOT use quotes (") or parentheses () inside node labels, as they cause parse errors. 
- Do NOT use Markdown blocks (no \`\`\`mermaid). Output JUST the raw diagram code. 
- Ensure there are no syntax errors.

Description: ${description}`;
            let result = await generateText(prompt);
            result = result.replace(/```mermaid/g, '').replace(/```/g, '').trim();
            setMermaidCode(result);
        } catch (error) {
            console.error(error);
        } finally {
            setIsGenerating(false);
        }
    };

    return (
        <div className="flex-1 flex flex-col h-full bg-black/40 p-4 md:p-8 overflow-y-auto custom-scrollbar">
            <div className="max-w-6xl w-full mx-auto flex flex-col h-full">
                <h2 className="text-2xl md:text-3xl font-display text-blue-400 mb-2 drop-shadow-[0_0_10px_rgba(59,130,246,0.3)]">AI FLOW BUILDER</h2>
                <p className="text-xs md:text-sm text-gray-400 mb-6 font-sans">បង្កើតដ្យាក្រាម និង លំហូរការងារ - Generate Flowcharts and Mindmaps using AI.</p>
                
                <div className="flex flex-col lg:flex-row gap-4 h-full min-h-[600px]">
                    <div className="w-full lg:w-1/3 flex flex-col">
                        <textarea 
                            value={description}
                            onChange={(e) => setDescription(e.target.value)}
                            className="flex-1 bg-[#1e1e1e] border border-white/10 rounded-lg p-4 text-sm font-sans text-gray-300 focus:border-blue-500/50 outline-none resize-none"
                            placeholder="Describe your process, application flow, or timeline..."
                        />
                        <button 
                            onClick={handleGenerate}
                            disabled={!description.trim() || isGenerating}
                            className="mt-4 py-3 bg-blue-500/20 text-blue-400 border border-blue-500/50 rounded-lg hover:bg-blue-500/30 transition-colors disabled:opacity-50 font-bold"
                        >
                            {isGenerating ? 'Generating...' : 'Generate Flowchart'}
                        </button>

                        {mermaidCode && (
                            <div className="mt-4 p-4 bg-[#1e1e1e] border border-white/10 rounded-lg overflow-y-auto max-h-64">
                                <p className="text-xs text-gray-500 mb-2">Mermaid Code:</p>
                                <pre className="text-xs text-gray-400 overflow-x-auto">{mermaidCode}</pre>
                            </div>
                        )}
                    </div>
                    
                    <div className="flex-1 bg-[#1e1e1e] border border-white/10 rounded-lg p-6 flex flex-col overflow-auto min-h-[400px]">
                        {mermaidCode ? (
                            <div className="flex-1 flex items-center justify-center bg-white/5 rounded-lg p-4">
                                <div ref={mermaidRef} className="mermaid">
                                    {mermaidCode}
                                </div>
                            </div>
                        ) : (
                            <div className="h-full flex flex-col items-center justify-center text-gray-500 text-center opacity-50">
                                <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-12 h-12 mb-4">
                                    <path strokeLinecap="round" strokeLinejoin="round" d="M10.5 6a7.5 7.5 0 1 1-3 0M3.75 6H7.5m3 12h9.75m-9.75 0a1.5 1.5 0 0 1-3 0m3 0a1.5 1.5 0 0 0-3 0m-3.75 0H7.5m9-6h3.75m-3.75 0a1.5 1.5 0 0 1-3 0m3 0a1.5 1.5 0 0 0-3 0m-9.75 0h9.75" />
                                </svg>
                                <p>Your flowchart will appear here</p>
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
};
