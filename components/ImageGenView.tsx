
import React, { useState, useEffect } from 'react';
import { generateImage } from '../services/geminiService';
import { AruraOrb } from './AruraOrb';
import { AruraState } from '../types';
import { collection, addDoc, serverTimestamp, query, orderBy, onSnapshot, deleteDoc, doc } from 'firebase/firestore';
import { db, auth } from '../firebase';
import { onAuthStateChanged } from 'firebase/auth';

interface ImageGenViewProps {
  onPreviewImage?: (imageUrl: string) => void;
  onBack: () => void;
}

interface GeneratedImage {
    id: string;
    url: string;
    prompt: string;
    style: string;
    timestamp: number;
    aspectRatio?: string;
}

export const ImageGenView: React.FC<ImageGenViewProps> = ({ onPreviewImage, onBack }) => {
  const [prompt, setPrompt] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [resultImage, setResultImage] = useState<string | null>(null);
  const [isImageLoading, setIsImageLoading] = useState(false);
  const [selectedStyle, setSelectedStyle] = useState('Realistic');
  const [aspectRatio, setAspectRatio] = useState('1:1');
  const [showHelp, setShowHelp] = useState(false);
  const [userId, setUserId] = useState<string | null>(null);
  
  // History State
  const [history, setHistory] = useState<GeneratedImage[]>([]);

  useEffect(() => {
    const unsubscribeAuth = onAuthStateChanged(auth, (user) => {
      setUserId(user ? user.uid : null);
    });
    return () => unsubscribeAuth();
  }, []);

  useEffect(() => {
    if (!userId) {
      try {
        const localImgs = JSON.parse(localStorage.getItem('arura_generated_images') || '[]');
        if (Array.isArray(localImgs)) setHistory(localImgs);
      } catch {
        setHistory([]);
      }
      return;
    }

    const q = query(
      collection(db, `users/${userId}/generated_images`),
      orderBy('createdAt', 'desc')
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const items: GeneratedImage[] = [];
      snapshot.forEach((docSnap) => {
        const data = docSnap.data();
        items.push({
          id: docSnap.id,
          url: data.url,
          prompt: data.prompt,
          style: data.model, // We store style in model
          timestamp: data.createdAt?.toMillis() || Date.now(),
          aspectRatio: data.aspectRatio,
        });
      });
      setHistory(items);
    }, (error) => {
      console.error("Firestore Error:", error);
    });

    return () => unsubscribe();
  }, [userId]);

  const styles = [
    'Realistic', 'Cyberpunk', 'Anime', 'Oil Painting', '3D Render', 'Logo Design', 'Sketch'
  ];

  const aspectRatios = [
    '1:1', '16:9', '9:16', '4:3', '3:4'
  ];

  const examplePrompts = [
    "Futuristic city with neon lights and flying cars, cyberpunk aesthetic",
    "Serene mountain landscape at sunset with a crystal clear lake, oil painting",
    "Cute robot gardening in a high-tech greenhouse, 3D render, soft lighting",
    "Portrait of an ancient warrior in intricate golden armor, hyper-realistic",
    "Magical library with floating books and glowing runes, fantasy art",
    "Isometric view of a cozy coffee shop in the rain, lo-fi aesthetic",
    "Cybernetic tiger prowling in a digital jungle, synthwave style",
    "Abstract geometric shapes floating in zero gravity, vibrant colors"
  ];

  const handleGenerate = async () => {
    if (!prompt.trim() || isGenerating) return;

    setIsGenerating(true);
    setResultImage(null);

    // Enhance prompt with style
    const fullPrompt = `${selectedStyle} style: ${prompt}`;
    
    const imageUrl = await generateImage(fullPrompt, aspectRatio);
    
    if (imageUrl) {
      setResultImage(imageUrl);
      setIsImageLoading(true); // Start loading skeleton
      
      // Add to firestore history
      if (userId) {
        try {
          await addDoc(collection(db, `users/${userId}/generated_images`), {
            prompt: prompt.slice(0, 1000), // Enforce size limit from rules
            url: imageUrl.slice(0, 2000), // Enforce size limit
            aspectRatio: aspectRatio,
            model: selectedStyle.slice(0, 100),
            createdAt: serverTimestamp()
          });
          await addDoc(collection(db, 'generation_logs'), {
            userId,
            type: 'image',
            model: selectedStyle.slice(0, 100),
            promptPreview: prompt.slice(0, 160),
            status: 'success',
            createdAt: serverTimestamp(),
          });
        } catch (error) {
          console.error("Failed to save generated image to history:", error);
        }
      } else {
        const localItem: GeneratedImage = {
          id: Date.now().toString(),
          url: imageUrl,
          prompt,
          style: selectedStyle,
          timestamp: Date.now(),
          aspectRatio,
        };
        const updated = [localItem, ...history];
        setHistory(updated);
        try {
          localStorage.setItem('arura_generated_images', JSON.stringify(updated));
        } catch {}
      }
    } else {
      alert("Failed to generate image. Please try again.");
    }
    
    setIsGenerating(false);
  };

  const handleRandomPrompt = () => {
    const random = examplePrompts[Math.floor(Math.random() * examplePrompts.length)];
    setPrompt(random);
  };

  const handleDownload = (e: React.MouseEvent, url: string) => {
    e.stopPropagation();
    if (url) {
      const link = document.createElement('a');
      link.href = url;
      link.download = `arura-gen-${Date.now()}.jpg`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    }
  };

  const handleDeleteHistoryItem = async (e: React.MouseEvent, id: string) => {
      e.stopPropagation();
      
      if (userId) {
        try {
          await deleteDoc(doc(db, `users/${userId}/generated_images`, id));
        } catch (error) {
          console.error("Failed to delete history item:", error);
        }
      } else {
        setHistory(prev => {
          const updated = prev.filter(item => item.id !== id);
          try {
            localStorage.setItem('arura_generated_images', JSON.stringify(updated));
          } catch {}
          return updated;
        });
      }

      // If the deleted image was currently displayed, clear it
      const deletedItem = history.find(item => item.id === id);
      if (deletedItem && deletedItem.url === resultImage) {
          setResultImage(null);
      }
  };

  const handleSelectHistory = (item: GeneratedImage) => {
      setResultImage(item.url);
      setIsImageLoading(true); // Show loader momentarily for history click too
  };

    return (
    <div className="flex-1 flex flex-col h-full overflow-y-auto p-4 md:p-8 animate-in fade-in relative">
        {showHelp && (
            <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in" onClick={() => setShowHelp(false)}>
                <div className="bg-[#0f172a] border border-arura-cyan/30 rounded-2xl p-6 max-w-lg w-full shadow-[0_0_50px_rgba(0,243,255,0.15)] relative" onClick={e => e.stopPropagation()}>
                    <button onClick={() => setShowHelp(false)} className="absolute top-4 right-4 text-gray-500 hover:text-white transition-colors bg-white/5 rounded-full p-1.5 hover:bg-red-500/20">
                        <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-5 h-5"><path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" /></svg>
                    </button>
                    <h3 className="text-xl font-bold text-white mb-4 flex items-center gap-2 font-display">
                        <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-5 h-5 text-arura-cyan"><path strokeLinecap="round" strokeLinejoin="round" d="M11.25 11.25l.041-.02a.75.75 0 011.063.852l-.708 2.836a.75.75 0 001.063.853l.041-.021M21 12a9 9 0 11-18 0 9 9 0 0118 0zm-9-3.75h.008v.008H12V8.25z" /></svg>
                        របៀបប្រើប្រាស់មុខងារ
                    </h3>
                    <div className="space-y-4 text-sm text-gray-300 leading-relaxed font-sans">
                        <p><strong className="text-arura-cyan uppercase">VISUAL ENGINE</strong> ជាមុខងារសម្រាប់បង្កើតរូបភាពដ៏ស្រស់ស្អាតនិងច្នៃប្រឌិតដោយប្រើប្រាស់បច្ចេកវិទ្យា AI ។</p>
                        <ul className="list-disc pl-5 space-y-2 text-gray-400">
                            <li>ជ្រើសរើស <b>កម្រិតសមាមាត្ររូបភាព</b> (Ratio) និង <b>ស្តាយ៍សិល្បៈ</b> (Style)។</li>
                            <li>សរសេរពិពណ៌នារូបភាពដែលអ្នកចង់បានក្នុងប្រអប់អត្ថបទ (Prompt) ឧទាហរណ៍ដូចជា រូបភាពអនាគត ឬ រូបភាពគំនូរជាដើម។</li>
                            <li>ចុចប៊ូតុង <b>"GENERATE"</b> រួចរង់ចាំបន្តិចដើម្បីឱ្យប្រព័ន្ធ AI ធ្វើការបង្កើតរូបភាព។</li>
                            <li>អ្នកអាចទាញយករូបភាពបានភ្លាមៗ និងប្រើប្រាស់រូបភាពទាំងនេះក្នុងគម្រោងរបស់អ្នក។</li>
                        </ul>
                    </div>
                    <div className="mt-6 flex justify-end">
                        <button onClick={() => setShowHelp(false)} className="px-5 py-2 bg-arura-cyan hover:bg-arura-cyan/80 text-black text-sm font-bold rounded-lg transition-colors shadow-[0_0_15px_rgba(0,243,255,0.3)]">
                            យល់ព្រម
                        </button>
                    </div>
                </div>
            </div>
        )}
      <div className="max-w-5xl mx-auto w-full flex flex-col items-center">
        
        {/* Header with Back Button */}
        <div className="w-full flex items-center justify-between mb-8 relative">
            <button 
                onClick={onBack}
                className="flex items-center gap-2 text-gray-500 hover:text-arura-cyan transition-colors font-display tracking-widest text-sm group"
            >
                <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-4 h-4 group-hover:-translate-x-1 transition-transform">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M10.5 19.5L3 12m0 0l7.5-7.5M3 12h18" />
                </svg>
                BACK
            </button>
            
            <div className="text-center absolute left-1/2 -translate-x-1/2 hidden md:block">
               <h2 className="text-xl md:text-3xl font-display font-bold text-arura-cyan tracking-widest mb-1 shadow-arura-cyan/20 drop-shadow-md">VISUAL ENGINE</h2>
               <div className="flex items-center justify-center gap-2">
                 <p className="text-gray-400 font-sans text-xs uppercase tracking-wider">Neural Image Synthesis Module</p>
                 <button onClick={() => setShowHelp(true)} className="ml-2 flex items-center gap-1.5 px-2 py-0.5 bg-arura-cyan/10 text-arura-cyan hover:bg-arura-cyan/20 border border-arura-cyan/30 rounded-full text-[10px] font-semibold transition-all">
                    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2.5} stroke="currentColor" className="w-3 h-3"><path strokeLinecap="round" strokeLinejoin="round" d="M11.25 11.25l.041-.02a.75.75 0 011.063.852l-.708 2.836a.75.75 0 001.063.853l.041-.021M21 12a9 9 0 11-18 0 9 9 0 0118 0zm-9-3.75h.008v.008H12V8.25z" /></svg>
                    របៀបប្រើប្រាស់
                 </button>
               </div>
            </div>
            
            <div className="w-16"></div> {/* Spacer for alignment */}
        </div>
        
        {/* Mobile Header (Visible only on small screens) */}
        <div className="text-center mb-8 md:hidden">
            <h2 className="text-2xl font-display font-bold text-arura-cyan tracking-widest mb-1 shadow-arura-cyan/20 drop-shadow-md">VISUAL ENGINE</h2>
            <div className="flex items-center justify-center gap-2 flex-wrap">
                <p className="text-gray-400 font-sans text-xs uppercase tracking-wider">Neural Image Synthesis Module</p>
                <button onClick={() => setShowHelp(true)} className="flex items-center gap-1.5 px-2 py-0.5 bg-arura-cyan/10 text-arura-cyan hover:bg-arura-cyan/20 border border-arura-cyan/30 rounded-full text-[10px] font-semibold transition-all">
                    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2.5} stroke="currentColor" className="w-3 h-3"><path strokeLinecap="round" strokeLinejoin="round" d="M11.25 11.25l.041-.02a.75.75 0 011.063.852l-.708 2.836a.75.75 0 001.063.853l.041-.021M21 12a9 9 0 11-18 0 9 9 0 0118 0zm-9-3.75h.008v.008H12V8.25z" /></svg>
                    របៀបប្រើប្រាស់
                </button>
            </div>
        </div>

        {/* Input Controls */}
        <div className="w-full max-w-3xl bg-arura-panel border border-arura-cyan/20 rounded-xl p-6 mb-8 shadow-[0_0_30px_rgba(0,0,0,0.3)]">
           <div className="mb-6">
              <div className="flex justify-between items-end mb-2">
                  <label className="text-xs text-arura-cyan uppercase tracking-widest block">Prompt Directive</label>
                  <button 
                      onClick={handleRandomPrompt}
                      className="text-[10px] flex items-center gap-1 text-arura-cyan hover:text-white transition-colors uppercase tracking-wider border border-arura-cyan/20 px-2 py-1 rounded hover:bg-arura-cyan/10"
                      title="Generate random prompt"
                  >
                      <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-3 h-3">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M16.023 9.348h4.992v-.001M2.985 19.644v-4.992m0 0h4.992m-4.993 0l3.181 3.183a8.25 8.25 0 0013.803-3.7M4.031 9.865a8.25 8.25 0 0113.803-3.7l3.181 3.182m0-4.991v4.99" />
                      </svg>
                      RANDOMIZE
                  </button>
              </div>
              <div className="relative">
                <textarea 
                  value={prompt}
                  onChange={(e) => setPrompt(e.target.value)}
                  placeholder="Describe the image you want to generate..."
                  className="w-full bg-black/40 border border-arura-cyan/30 rounded-lg p-4 text-white placeholder-gray-500 focus:border-arura-cyan focus:shadow-[0_0_15px_rgba(0,243,255,0.2)] outline-none resize-none h-32 font-sans"
                />
                <div className="absolute bottom-3 right-3 text-xs text-gray-500">
                   {prompt.length} chars
                </div>
              </div>

              {/* Quick Examples */}
              <div className="mt-3">
                  <span className="text-[10px] text-gray-500 uppercase tracking-wider mr-2">Try these:</span>
                  <div className="flex flex-wrap gap-2 mt-1">
                      {examplePrompts.slice(0, 4).map((ex, i) => (
                          <button 
                            key={i} 
                            onClick={() => setPrompt(ex)} 
                            className="text-[10px] px-2 py-1 rounded border border-white/10 text-gray-400 hover:border-arura-cyan/40 hover:text-arura-cyan hover:bg-white/5 transition-colors truncate max-w-[200px]"
                            title={ex}
                          >
                              {ex}
                          </button>
                      ))}
                  </div>
              </div>
           </div>

           <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
              <div>
                 <label className="text-xs text-gray-400 uppercase tracking-widest mb-3 block">Visual Style</label>
                 <div className="flex flex-wrap gap-2">
                    {styles.map(style => (
                      <button
                        key={style}
                        onClick={() => setSelectedStyle(style)}
                        className={`px-3 py-1.5 rounded text-xs uppercase tracking-wider transition-all border ${
                          selectedStyle === style 
                            ? 'bg-arura-cyan/20 border-arura-cyan text-arura-cyan shadow-[0_0_10px_rgba(0,243,255,0.2)]' 
                            : 'bg-black/20 border-gray-700 text-gray-400 hover:border-gray-500'
                        }`}
                      >
                        {style}
                      </button>
                    ))}
                 </div>
              </div>

              <div>
                 <label className="text-xs text-gray-400 uppercase tracking-widest mb-3 block">Aspect Ratio</label>
                 <div className="flex flex-wrap gap-2">
                    {aspectRatios.map(ratio => (
                      <button
                        key={ratio}
                        onClick={() => setAspectRatio(ratio)}
                        className={`px-3 py-1.5 rounded text-xs uppercase tracking-wider transition-all border ${
                          aspectRatio === ratio 
                            ? 'bg-arura-cyan/20 border-arura-cyan text-arura-cyan shadow-[0_0_10px_rgba(0,243,255,0.2)]' 
                            : 'bg-black/20 border-gray-700 text-gray-400 hover:border-gray-500'
                        }`}
                      >
                        {ratio}
                      </button>
                    ))}
                 </div>
              </div>
           </div>

           <button 
             onClick={handleGenerate}
             disabled={isGenerating || !prompt.trim()}
             className={`w-full py-4 rounded-lg font-display tracking-widest uppercase text-lg transition-all flex items-center justify-center gap-3
               ${isGenerating 
                 ? 'bg-gray-800 text-gray-500 cursor-not-allowed' 
                 : 'bg-arura-cyan/10 border border-arura-cyan text-arura-cyan hover:bg-arura-cyan hover:text-black shadow-[0_0_20px_rgba(0,243,255,0.15)] hover:shadow-[0_0_30px_rgba(0,243,255,0.4)]'
               }`}
           >
              {isGenerating ? (
                <>
                  <span className="w-5 h-5 border-2 border-current border-t-transparent rounded-full animate-spin"/>
                  Processing...
                </>
              ) : (
                <>
                  <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-6 h-6">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M9.813 15.904L9 18.75l-.813-2.846a4.5 4.5 0 00-3.09-3.09L2.25 12l2.846-.813a4.5 4.5 0 003.09-3.09L9 5.25l.813 2.846a4.5 4.5 0 003.09 3.09L15.75 12l-2.846.813a4.5 4.5 0 00-3.09 3.09zM18.259 8.715L18 9.75l-.259-1.035a3.375 3.375 0 00-2.455-2.456L14.25 6l1.036-.259a3.375 3.375 0 002.455-2.456L18 2.25l.259 1.035a3.375 3.375 0 002.456 2.456L21.75 6l-1.035.259a3.375 3.375 0 00-2.456 2.456zM16.894 20.567L16.5 21.75l-.394-1.183a2.25 2.25 0 00-1.423-1.423L13.5 18.75l1.183-.394a2.25 2.25 0 001.423-1.423l.394-1.183.394 1.183a2.25 2.25 0 001.423 1.423l1.183.394-1.183.394a2.25 2.25 0 00-1.423 1.423z" />
                  </svg>
                  Generate Asset
                </>
              )}
           </button>
        </div>

        {/* Display Area */}
        <div className="w-full flex justify-center mb-12">
           {isGenerating ? (
             <div className="flex flex-col items-center justify-center animate-pulse">
                <div className="scale-150 mb-8">
                   <AruraOrb state={AruraState.THINKING} />
                </div>
                <div className="text-arura-cyan font-mono text-sm">SYNTHESIZING PIXELS...</div>
             </div>
           ) : resultImage ? (
             <div 
               className="relative group animate-in zoom-in-95 duration-500 cursor-pointer w-full max-w-4xl flex justify-center"
               onClick={() => onPreviewImage && onPreviewImage(resultImage)}
             >
                <div className="absolute -inset-1 bg-gradient-to-r from-arura-cyan to-purple-600 rounded-xl blur opacity-25 group-hover:opacity-75 transition duration-1000 group-hover:duration-200" />
                <div className="relative bg-black rounded-xl overflow-hidden border border-arura-cyan/30 shadow-2xl w-full min-h-[300px] flex items-center justify-center">
                   
                   {/* Image Skeleton / Loading Placeholder */}
                   {isImageLoading && (
                       <div className="absolute inset-0 bg-gray-900 animate-pulse flex flex-col items-center justify-center z-10">
                           <div className="w-16 h-16 border-4 border-arura-cyan border-t-transparent rounded-full animate-spin mb-4"></div>
                           <span className="text-xs font-mono text-arura-cyan">RENDERING ASSET...</span>
                       </div>
                   )}

                   <img 
                      src={resultImage} 
                      alt="Generated" 
                      className={`max-w-full max-h-[600px] object-contain transition-opacity duration-500 ${isImageLoading ? 'opacity-0' : 'opacity-100'}`} 
                      onLoad={() => setIsImageLoading(false)}
                   />
                   
                   <div className={`absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-4 ${isImageLoading ? 'hidden' : ''}`}>
                      {/* Zoom Icon */}
                      <div className="p-3 bg-white/10 text-white rounded-full backdrop-blur-sm border border-white/20">
                          <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-6 h-6">
                            <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-5.197-5.197m0 0A7.5 7.5 0 105.196 5.196a7.5 7.5 0 0010.607 10.607zM10.5 7.5v6m3-3h-6" />
                          </svg>
                      </div>

                      <button 
                        onClick={(e) => handleDownload(e, resultImage)}
                        className="p-3 bg-arura-cyan text-black rounded-full hover:scale-110 transition-transform shadow-[0_0_20px_rgba(0,243,255,0.5)]"
                        title="Download"
                      >
                         <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-6 h-6">
                           <path strokeLinecap="round" strokeLinejoin="round" d="M3 16.5v2.25A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75V16.5M12 12.75l-7.5-7.5 7.5-7.5M12 21V3" />
                         </svg>
                      </button>
                   </div>
                </div>
             </div>
           ) : (
             <div className="flex flex-col items-center justify-center text-gray-600 border-2 border-dashed border-gray-800 rounded-xl w-full max-w-lg h-64">
                <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1} stroke="currentColor" className="w-16 h-16 mb-4 opacity-50">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M2.25 15.75l5.159-5.159a2.25 2.25 0 013.182 0l5.159 5.159m-1.5-1.5l1.409-1.409a2.25 2.25 0 013.182 0l2.909 2.909m-18 3.75h16.5a1.5 1.5 0 001.5-1.5V6a1.5 1.5 0 00-1.5-1.5H3.75A1.5 1.5 0 002.25 6v12a1.5 1.5 0 001.5 1.5zm10.5-11.25h.008v.008h-.008V8.25zm.375 0a.375.375 0 11-.75 0 .375.375 0 01.75 0z" />
                </svg>
                <p>Output Display</p>
             </div>
           )}
        </div>

        {/* Session Gallery */}
        {history.length > 0 && (
            <div className="w-full max-w-5xl mt-8">
                <div className="flex items-center justify-between mb-4 border-b border-white/10 pb-2">
                    <h3 className="text-sm font-display text-arura-cyan tracking-widest uppercase">Session Gallery</h3>
                    <span className="text-[10px] text-gray-500">{history.length} ASSETS</span>
                </div>
                
                <div className="flex gap-4 overflow-x-auto pb-4 custom-scrollbar">
                    {history.map((item) => (
                        <div 
                            key={item.id} 
                            className={`relative flex-shrink-0 w-32 h-32 rounded-lg overflow-hidden border cursor-pointer transition-all group ${resultImage === item.url ? 'border-arura-cyan ring-1 ring-arura-cyan' : 'border-gray-800 hover:border-gray-600'}`}
                            onClick={() => handleSelectHistory(item)}
                        >
                            <img src={item.url} alt="Thumbnail" className="w-full h-full object-cover" />
                            <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center flex-col gap-2">
                                <span className="text-[9px] text-white bg-black/70 px-1 rounded uppercase tracking-wider mb-1">{item.style}</span>
                                
                                <button
                                    onClick={(e) => handleDeleteHistoryItem(e, item.id)}
                                    className="p-1.5 bg-red-500/80 text-white rounded-full hover:bg-red-600 transition-colors shadow-lg"
                                    title="Delete Image"
                                >
                                    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-3 h-3">
                                        <path strokeLinecap="round" strokeLinejoin="round" d="M14.74 9l-.346 9m-4.788 0L9.26 9m9.968-3.21c.342.052.682.107 1.022.166m-1.022-.165L18.16 19.673a2.25 2.25 0 01-2.244 2.077H8.084a2.25 2.25 0 01-2.244-2.077L4.772 5.79m14.456 0a48.108 48.108 0 00-3.478-.397m-12 .562c.34-.059.68-.114 1.022-.165m0 0a48.11 48.11 0 013.478-.397m7.5 0v-.916c0-1.18-.91-2.164-2.09-2.201a51.964 51.964 0 00-3.32 0c-1.18.037-2.09 1.022-2.09 2.201v.916m7.5 0a48.667 48.667 0 00-7.5 0" />
                                    </svg>
                                </button>
                            </div>
                        </div>
                    ))}
                </div>
            </div>
        )}
      </div>
    </div>
  );
};
