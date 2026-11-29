import React, { useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { generateText } from '../services/geminiService';

export const CodeReviewerView: React.FC = () => {
    const [code, setCode] = useState('');
    const [review, setReview] = useState('');
    const [isAnalyzing, setIsAnalyzing] = useState(false);

    const handleAnalyze = async () => {
        if (!code.trim()) return;
        setIsAnalyzing(true);
        setReview('');
        
        try {
            const prompt = `You are ARURA's Code Intelligence Module (CIM).
            
TASK: Perform an exhaustive code review.
- IDENTIFY: 1. Logic bugs, 2. Performance bottlenecks, 3. Security vulnerabilities (OWASP), 4. Readability issues.
- SUGGEST: Precise code improvements with brief explanations.
- OUTPUT: Use clean, professional Markdown with emojis and bold headers. Do not be conversational, just facts and code.

Code to Review:
\`\`\`
${code}
\`\`\``;
            const result = await generateText(prompt);
            setReview(result);
        } catch (error) {
            setReview('Failed to analyze the code. Neural Link Interrupted.');
        } finally {
            setIsAnalyzing(false);
        }
    };

    return (
        <div className="flex-1 flex flex-col h-full bg-black/40 p-4 md:p-8 overflow-y-auto custom-scrollbar">
            <div className="max-w-5xl w-full mx-auto flex flex-col h-full">
                <h2 className="text-2xl md:text-3xl font-display text-rose-400 mb-2 drop-shadow-[0_0_10px_rgba(244,63,94,0.3)]">CODE REVIEWER</h2>
                <p className="text-xs md:text-sm text-gray-400 mb-6 font-sans">ពិនិត្យកូដ និងសុវត្ថិភាព - AI Code Review, Bug Hunter, and Security Scanner.</p>
                
                <div className="flex gap-4 h-full min-h-[500px]">
                    <div className="flex-1 flex flex-col">
                        <textarea 
                            value={code}
                            onChange={(e) => setCode(e.target.value)}
                            className="flex-1 bg-[#1e1e1e] border border-white/10 rounded-lg p-4 text-sm font-mono text-gray-300 focus:border-rose-500/50 outline-none resize-none"
                            placeholder="// Paste your code here for analysis..."
                        />
                        <button 
                            onClick={handleAnalyze}
                            disabled={!code.trim() || isAnalyzing}
                            className="mt-4 py-3 bg-rose-500/20 text-rose-400 border border-rose-500/50 rounded-lg hover:bg-rose-500/30 transition-colors disabled:opacity-50 font-bold"
                        >
                            {isAnalyzing ? 'Analyzing...' : 'Run Analysis'}
                        </button>
                    </div>
                    
                    <div className="flex-1 bg-[#1e1e1e] border border-white/10 rounded-lg p-6 overflow-y-auto custom-scrollbar">
                        {review ? (
                            <div className="markdown-body prose prose-invert prose-rose max-w-none text-sm">
                                <ReactMarkdown remarkPlugins={[remarkGfm]}>
                                    {review}
                                </ReactMarkdown>
                            </div>
                        ) : (
                            <div className="h-full flex flex-col items-center justify-center text-gray-500 text-center opacity-50">
                                <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-12 h-12 mb-4">
                                    <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3Z" />
                                </svg>
                                <p>Analysis results will appear here</p>
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
};
