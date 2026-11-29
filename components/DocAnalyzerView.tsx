import React, { useState } from 'react';
import { generateText } from '../services/geminiService';

export const DocAnalyzerView: React.FC = () => {
    const [documentText, setDocumentText] = useState('');
    const [summary, setSummary] = useState('');
    const [isAnalyzing, setIsAnalyzing] = useState(false);

    const handleAnalyze = async () => {
        if (!documentText.trim()) return;
        setIsAnalyzing(true);
        setSummary('');
        
        try {
            const prompt = `You are a Document Analysis assistant. Please provide a concise summary, key points, and tone analysis for the following text. Use a structured Markdown format.\n\nText:\n${documentText}`;
            const result = await generateText(prompt);
            setSummary(result);
        } catch (error) {
            setSummary('Failed to analyze the document. Please try again.');
        } finally {
            setIsAnalyzing(false);
        }
    };

    return (
        <div className="flex-1 flex flex-col h-full bg-black/40 p-4 md:p-8 overflow-y-auto custom-scrollbar">
            <div className="max-w-5xl w-full mx-auto flex flex-col h-full">
                <h2 className="text-2xl md:text-3xl font-display text-orange-400 mb-2 drop-shadow-[0_0_10px_rgba(249,115,22,0.3)]">DOC ANALYZER</h2>
                <p className="text-xs md:text-sm text-gray-400 mb-6 font-sans">វិភាគ និងសង្ខេបឯកសារ - AI Document Analysis and Summarization hub.</p>
                
                <div className="flex gap-4 h-full min-h-[500px]">
                    <div className="flex-1 flex flex-col">
                        <textarea 
                            value={documentText}
                            onChange={(e) => setDocumentText(e.target.value)}
                            className="flex-1 bg-[#1e1e1e] border border-white/10 rounded-lg p-4 text-sm font-sans text-gray-300 focus:border-orange-500/50 outline-none resize-none"
                            placeholder="Paste your document or text here for summarization and analysis..."
                        />
                        <button 
                            onClick={handleAnalyze}
                            disabled={!documentText.trim() || isAnalyzing}
                            className="mt-4 py-3 bg-orange-500/20 text-orange-400 border border-orange-500/50 rounded-lg hover:bg-orange-500/30 transition-colors disabled:opacity-50 font-bold"
                        >
                            {isAnalyzing ? 'Analyzing...' : 'Analyze Document'}
                        </button>
                    </div>
                    
                    <div className="flex-1 bg-[#1e1e1e] border border-white/10 rounded-lg p-6 overflow-y-auto custom-scrollbar">
                        {summary ? (
                            <div className="prose prose-invert prose-orange max-w-none text-sm whitespace-pre-wrap">
                                {summary}
                            </div>
                        ) : (
                            <div className="h-full flex flex-col items-center justify-center text-gray-500 text-center opacity-50">
                                <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-12 h-12 mb-4">
                                    <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 14.25v-2.625a3.375 3.375 0 0 0-3.375-3.375h-1.5A1.125 1.125 0 0 1 13.5 7.125v-1.5a3.375 3.375 0 0 0-3.375-3.375H8.25m2.25 0H5.625c-.621 0-1.125.504-1.125 1.125v17.25c0 .621.504 1.125 1.125 1.125h12.75c.621 0 1.125-.504 1.125-1.125V11.25a9 9 0 0 0-9-9Z" />
                                </svg>
                                <p>Document insights will appear here</p>
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
};
