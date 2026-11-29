import React, { useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { generateText } from '../services/geminiService';

export const SeoOptimizerView: React.FC = () => {
    const [keyword, setKeyword] = useState('');
    const [content, setContent] = useState('');
    const [ seoResult, setSeoResult ] = useState('');
    const [isAnalyzing, setIsAnalyzing] = useState(false);

    const handleOptimize = async () => {
        if (!content.trim()) return;
        setIsAnalyzing(true);
        setSeoResult('');
        
        try {
            const prompt = `You are ARURA's SEO Strategy Engine (SSE).
            
TASK: Analyze the provided content for search engine dominance.
- KEYWORD: ${keyword || 'Contextual Analysis'}
- ANALYZE: 1. Headline strength, 2. Content density, 3. Metadata opportunities, 4. Readability score.
- SCORE: Provide a 0-100 SEO Performance Index.
- OUTPUT: Use clean, professional Markdown with emojis and bold headers.

Content to Analyze:
${content}`;
            const result = await generateText(prompt);
            setSeoResult(result);
        } catch (error) {
            setSeoResult('Failed to analyze SEO. Connection Lost.');
        } finally {
            setIsAnalyzing(false);
        }
    };

    return (
        <div className="flex-1 flex flex-col h-full bg-black/40 p-4 md:p-8 overflow-y-auto custom-scrollbar">
            <div className="max-w-5xl w-full mx-auto flex flex-col h-full">
                <h2 className="text-2xl md:text-3xl font-display text-emerald-400 mb-2 drop-shadow-[0_0_10px_rgba(52,211,153,0.3)]">SEO OPTIMIZER</h2>
                <p className="text-xs md:text-sm text-gray-400 mb-6 font-sans">បង្កើនប្រសិទ្ធភាពមាតិកា - AI SEO and Content Optimization Toolkit.</p>
                
                <div className="flex gap-4 h-full min-h-[500px]">
                    <div className="flex-1 flex flex-col gap-4">
                        <input 
                            type="text" 
                            value={keyword}
                            onChange={(e) => setKeyword(e.target.value)}
                            placeholder="Target Keyword (optional)"
                            className="bg-[#1e1e1e] border border-white/10 rounded-lg px-4 py-3 text-sm text-white focus:border-emerald-500/50 outline-none"
                        />
                        <textarea 
                            value={content}
                            onChange={(e) => setContent(e.target.value)}
                            className="flex-1 bg-[#1e1e1e] border border-white/10 rounded-lg p-4 text-sm font-sans text-gray-300 focus:border-emerald-500/50 outline-none resize-none"
                            placeholder="Paste your website content, meta tags, or blog post here for SEO analysis..."
                        />
                        <button 
                            onClick={handleOptimize}
                            disabled={!content.trim() || isAnalyzing}
                            className="py-3 bg-emerald-500/20 text-emerald-400 border border-emerald-500/50 rounded-lg hover:bg-emerald-500/30 transition-colors disabled:opacity-50 font-bold"
                        >
                            {isAnalyzing ? 'Analyzing SEO...' : 'Analyze Content'}
                        </button>
                    </div>
                    
                    <div className="flex-1 bg-[#1e1e1e] border border-white/10 rounded-lg p-6 overflow-y-auto custom-scrollbar">
                        {seoResult ? (
                            <div className="markdown-body prose prose-invert prose-emerald max-w-none text-sm">
                                <ReactMarkdown remarkPlugins={[remarkGfm]}>
                                    {seoResult}
                                </ReactMarkdown>
                            </div>
                        ) : (
                            <div className="h-full flex flex-col items-center justify-center text-gray-500 text-center opacity-50">
                                <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-12 h-12 mb-4">
                                    <path strokeLinecap="round" strokeLinejoin="round" d="M2.25 18 9 11.25l4.306 4.306a11.95 11.95 0 0 1 5.814-5.518l2.74-1.22m0 0-5.94-2.281m5.94 2.28-2.28 5.941" />
                                </svg>
                                <p>SEO Analysis will appear here</p>
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
};
