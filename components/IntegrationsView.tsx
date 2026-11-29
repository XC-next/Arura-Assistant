import React, { useState, useEffect } from 'react';
import { AppSettings, TelegramUser } from '../types';
import { db, auth } from '../firebase';
import { collection, doc, onSnapshot, setDoc, serverTimestamp } from 'firebase/firestore';
import { isTelegramMiniApp, TELEGRAM_BOT_URL } from '../services/telegramService';

interface Integration {
    id: string;
    name: string;
    description: string;
    icon: string;
    connected: boolean;
    type: 'Social' | 'Cloud' | 'Dev';
}

interface IntegrationsViewProps {
    settings: AppSettings;
    telegramVerified?: boolean;
    telegramUser?: TelegramUser | null;
}

interface TelegramConfigState {
    configured: boolean;
    botConnected: boolean;
    botUsername: string | null;
    botUrl: string;
}

export const IntegrationsView: React.FC<IntegrationsViewProps> = ({
    settings,
    telegramVerified = false,
    telegramUser = null,
}) => {
    const [integrations, setIntegrations] = useState<Integration[]>([
        { id: 'github', name: 'GitHub', description: 'Push code and manage repositories directly.', icon: 'github', connected: false, type: 'Dev' },
        { id: 'telegram', name: 'Telegram', description: 'Connect your Arura instance to a Telegram bot.', icon: 'send', connected: false, type: 'Social' },
        { id: 'gdrive', name: 'Google Drive', description: 'Backup your workspace and data to the cloud.', icon: 'cloud', connected: false, type: 'Cloud' },
        { id: 'discord', name: 'Discord', description: 'AI responses in your Discord server channels.', icon: 'message-square', connected: false, type: 'Social' },
        { id: 'slack', name: 'Slack', description: 'Enterprise workspace automation with AI.', icon: 'slack', connected: false, type: 'Social' }
    ]);
    const [isLoading, setIsLoading] = useState(true);
    const [telegramConfig, setTelegramConfig] = useState<TelegramConfigState>({
        configured: false,
        botConnected: false,
        botUsername: 'arura_bot',
        botUrl: TELEGRAM_BOT_URL,
    });
    const [showTelegramGuide, setShowTelegramGuide] = useState(false);

    useEffect(() => {
        fetch('/api/telegram/config')
            .then((res) => res.json())
            .then((data: TelegramConfigState) => {
                setTelegramConfig({
                    configured: Boolean(data.configured),
                    botConnected: Boolean(data.botConnected),
                    botUsername: data.botUsername || 'arura_bot',
                    botUrl: data.botUrl || TELEGRAM_BOT_URL,
                });
            })
            .catch(() => {});
    }, []);

    useEffect(() => {
        if (!auth.currentUser) {
            setIsLoading(false);
            return;
        }

        const unsubscribe = onSnapshot(collection(db, 'users', auth.currentUser.uid, 'integrations'), (snapshot) => {
            const connectionsMap = snapshot.docs.reduce((acc, doc) => {
                acc[doc.id] = doc.data().connected;
                return acc;
            }, {} as Record<string, boolean>);

            setIntegrations(prev => prev.map(item => ({
                ...item,
                connected: item.id === 'telegram'
                    ? Boolean(connectionsMap[item.id] || telegramVerified || telegramConfig.botConnected)
                    : (connectionsMap[item.id] || false)
            })));
            setIsLoading(false);
        });

        return () => unsubscribe();
    }, [auth.currentUser, telegramVerified, telegramConfig.botConnected]);

    const t = {
        KH: {
            title: 'ការតភ្ជាប់ប្រព័ន្ធ',
            desc: 'ភ្ជាប់ Arura ទៅកាន់សេវាកម្មដែលអ្នកចូលចិត្ត។',
            social: 'បណ្តាញសង្គម',
            cloud: 'ខ្លោដ (Cloud)',
            dev: 'ឧបករណ៍អភិវឌ្ឍន៍',
            connect: 'ភ្ជាប់',
            disconnect: 'ផ្តាច់ការភ្ជាប់',
            configure: 'រៀបចំ',
            status: 'ស្ថានភាព'
        },
        EN: {
            title: 'SYSTEM INTEGRATIONS',
            desc: 'Connect Arura to your favorite third-party services.',
            social: 'SOCIAL',
            cloud: 'CLOUD STORAGE',
            dev: 'DEVELOPER TOOLS',
            connect: 'CONNECT',
            disconnect: 'DISCONNECT',
            configure: 'CONFIGURE',
            status: 'STATUS'
        }
    };

    const labels = settings.language === 'Khmer' ? t.KH : t.EN;

    const toggleConnect = async (id: string, currentStatus: boolean) => {
        if (!auth.currentUser) return;

        try {
            await setDoc(doc(db, 'users', auth.currentUser.uid, 'integrations', id), {
                connected: !currentStatus,
                updatedAt: serverTimestamp()
            }, { merge: true });
        } catch (error) {
            console.error("Integration toggle error:", error);
        }
    };

    return (
        <div className="h-full flex flex-col p-4 md:p-8 animate-in slide-in-from-bottom-4 duration-500 overflow-hidden text-white">
            <header className="mb-10 shrink-0">
                <h1 className="text-2xl md:text-3xl font-display font-bold text-arura-cyan tracking-[0.2em] uppercase">
                    {labels.title}
                </h1>
                <p className="text-gray-400 text-sm font-sans font-medium mt-1 uppercase tracking-wider opacity-60">
                    {labels.desc}
                </p>
            </header>

            <main className="flex-1 overflow-y-auto custom-scrollbar pr-2 -mr-2">
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {integrations.map(item => (
                        <div 
                            key={item.id} 
                            className={`p-6 rounded-2xl border transition-all duration-300 flex flex-col bg-white/[0.02] 
                                ${item.connected ? 'border-arura-cyan/40 shadow-[0_0_20px_rgba(0,243,255,0.1)]' : 'border-white/5 hover:border-white/20'}`}
                        >
                            <div className="flex items-center justify-between mb-4">
                                <div className={`w-12 h-12 rounded-xl flex items-center justify-center 
                                    ${item.connected ? 'bg-arura-cyan/10 text-arura-cyan' : 'bg-white/5 text-gray-500'}`}>
                                     {/* Simple Icon Placeholder */}
                                     {item.id === 'github' && <svg className="w-6 h-6" fill="currentColor" viewBox="0 0 24 24"><path d="M12 0C5.374 0 0 5.373 0 12c0 5.302 3.438 9.8 8.207 11.387.6.113.793-.26.793-.577v-2.234c-3.338.726-4.042-1.416-4.042-1.416-.546-1.387-1.333-1.756-1.333-1.756-1.089-.745.083-.729.083-.729 1.205.084 1.839 1.237 1.839 1.237 1.07 1.834 2.807 1.304 3.492.997.107-.775.418-1.305.762-1.604-2.665-.305-5.467-1.334-5.467-5.931 0-1.311.469-2.381 1.236-3.221-.124-.303-.535-1.524.117-3.176 0 0 1.008-.322 3.301 1.23.957-.266 1.983-.399 3.003-.404 1.02.005 2.047.138 3.006.404 2.291-1.552 3.297-1.23 3.297-1.23.653 1.653.242 2.874.118 3.176.77.84 1.235 1.911 1.235 3.221 0 4.609-2.807 5.624-5.479 5.921.43.372.823 1.102.823 2.222v3.293c0 .319.192.694.801.576C20.566 21.797 24 17.3 24 12c0-6.627-5.373-12-12-12z"/></svg>}
                                     {item.id === 'telegram' && <svg className="w-6 h-6" fill="currentColor" viewBox="0 0 24 24"><path d="M12 0C5.373 0 0 5.373 0 12s5.373 12 12 12 12-5.373 12-12S18.627 0 12 0zm5.894 8.221l-1.97 9.28c-.145.658-.537.818-1.084.508l-3-2.21-1.446 1.394c-.16.16-.294.294-.602.294l.215-3.05 5.554-5.012c.241-.214-.053-.333-.374-.12L8.334 14.19l-2.957-.923c-.643-.201-.655-.643.134-.951l11.564-4.456c.534-.194 1.002.124.819.96z"/></svg>}
                                     {item.id === 'gdrive' && <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 15a4 4 0 004 4h9a5 5 0 10-.1-9.999 5.002 5.002 0 10-9.78 2.096A4.001 4.001 0 003 15z"/></svg>}
                                     {item.id === 'discord' && <svg className="w-6 h-6" fill="currentColor" viewBox="0 0 24 24"><path d="M20.317 4.37a19.791 19.791 0 0 0-4.885-1.515.074.074 0 0 0-.079.037c-.21.375-.444.864-.608 1.25a18.27 18.27 0 0 0-5.487 0 12.64 12.64 0 0 0-.617-1.25.077.077 0 0 0-.079-.037A19.736 19.736 0 0 0 3.677 4.37a.07.07 0 0 0-.032.027C.533 9.046-.32 13.58.099 18.057a.082.082 0 0 0 .031.057 19.9 19.9 0 0 0 5.993 3.03.078.078 0 0 0 .084-.028c.462-.63.862-1.32 1.193-2.04a.076.076 0 0 0-.041-.106 13.107 13.107 0 0 1-1.872-.892.077.077 0 0 1-.008-.128c.125-.094.249-.192.37-.293a.074.074 0 0 1 .077-.01c3.928 1.793 8.18 1.793 12.062 0a.074.074 0 0 1 .078.01c.12.101.246.199.37.293a.077.077 0 0 1-.006.127 12.988 12.988 0 0 1-1.873.893.077.077 0 0 0-.041.107c.33.72.73 1.41 1.192 2.04a.078.078 0 0 0 .084.028 19.83 19.83 0 0 0 6.002-3.03.077.077 0 0 0 .032-.054c.5-5.177-.838-9.674-3.549-13.66a.061.061 0 0 0-.031-.03zM8.02 15.33c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.955-2.419 2.156-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.956 2.419-2.157 2.419zm7.975 0c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.955-2.419 2.155-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.946 2.419-2.157 2.419z"/></svg>}
                                     {item.id === 'slack' && <svg className="w-6 h-6" fill="currentColor" viewBox="0 0 24 24"><path d="M5.042 15.165a2.528 2.528 0 0 1-2.52 2.523A2.528 2.528 0 0 1 0 15.165a2.527 2.527 0 0 1 2.522-2.52h2.52v2.52zM6.313 15.165a2.527 2.527 0 0 1 2.521-2.52h6.313a2.528 2.528 0 0 1 0 5.043H8.834a2.528 2.528 0 0 1-2.521-2.523zM8.834 5.042a2.528 2.528 0 0 1-2.521-2.52A2.528 2.528 0 0 1 8.834 0a2.528 2.528 0 0 1 2.521 2.522v2.52H8.834zM8.834 6.313a2.528 2.528 0 0 1 2.521 2.521v6.313a2.528 2.528 0 0 1-5.042 0V8.834a2.528 2.528 0 0 1 2.521-2.521zM18.958 8.834a2.528 2.528 0 0 1 2.522-2.521A2.528 2.528 0 0 1 24 8.834a2.528 2.528 0 0 1-2.52 2.521h-2.522V8.834zM17.687 8.834a2.527 2.527 0 0 1-2.521 2.521H8.853a2.528 2.528 0 0 1 0-5.042h6.313a2.527 2.527 0 0 1 2.521 2.521zM15.165 18.958a2.528 2.528 0 0 1 2.521 2.522A2.528 2.528 0 0 1 15.165 24a2.528 2.528 0 0 1-2.522-2.52v-2.522h2.522zM15.165 17.687a2.528 2.528 0 0 1-2.522-2.521V8.853a2.528 2.528 0 0 1 5.043 0v6.313a2.528 2.528 0 0 1-2.521 2.521z"/></svg>}
                                </div>
                                <div className={`px-2 py-0.5 rounded text-[8px] font-display font-bold tracking-widest uppercase 
                                    ${item.type === 'Social' ? 'bg-blue-500/10 text-blue-400' : item.type === 'Cloud' ? 'bg-orange-500/10 text-orange-400' : 'bg-purple-500/10 text-purple-400'}`}>
                                    {item.type === 'Social' ? labels.social : item.type === 'Cloud' ? labels.cloud : labels.dev}
                                </div>
                            </div>
                            
                            <h3 className="text-base font-display font-bold text-white mb-1 uppercase tracking-wider">{item.name}</h3>
                            <p className="text-xs text-gray-500 font-sans leading-relaxed mb-4 flex-1">
                                {item.id === 'telegram' && telegramVerified && telegramUser
                                    ? `Mini App Verified: ${telegramUser.first_name}${telegramUser.username ? ` (@${telegramUser.username})` : ''}`
                                    : item.id === 'telegram' && telegramConfig.configured
                                        ? `Bot @${telegramConfig.botUsername} ${telegramConfig.botConnected ? 'online' : 'token set'}`
                                        : item.description}
                            </p>
                            {item.id === 'telegram' && (
                                <div className="mb-4 text-[10px] font-sans space-y-1 bg-black/30 rounded-lg p-2.5 border border-white/5">
                                    <div className="flex justify-between">
                                        <span className="text-gray-400">Server Token:</span>
                                        <span className={telegramConfig.configured ? 'text-green-400' : 'text-amber-400'}>
                                            {telegramConfig.configured ? 'Configured' : 'Missing TELEGRAM_BOT_TOKEN'}
                                        </span>
                                    </div>
                                    <div className="flex justify-between">
                                        <span className="text-gray-400">Mini App Context:</span>
                                        <span className={isTelegramMiniApp() ? 'text-green-400' : 'text-gray-400'}>
                                            {isTelegramMiniApp() ? (telegramVerified ? 'Verified in Telegram' : 'Inside Telegram') : 'Web Browser'}
                                        </span>
                                    </div>
                                </div>
                            )}
                            
                            <div className="flex items-center justify-between pt-4 border-t border-white/5">
                                <div className="flex items-center gap-2">
                                     <div className={`w-1.5 h-1.5 rounded-full ${item.connected ? 'bg-green-500' : 'bg-gray-700'}`} />
                                     <span className="text-[10px] font-display font-bold text-gray-500 uppercase tracking-widest">{labels.status}: {item.connected ? 'CONNECTED' : 'DISCONNECTED'}</span>
                                </div>
                                
                                <div className="flex gap-2">
                                    {(item.connected || item.id === 'telegram') && (
                                        <button
                                            onClick={() => {
                                                if (item.id === 'telegram') {
                                                    setShowTelegramGuide((prev) => !prev);
                                                }
                                            }}
                                            className="p-2 text-gray-500 hover:text-white transition-colors"
                                            title={labels.configure}
                                        >
                                            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z"/><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"/></svg>
                                        </button>
                                    )}
                                    <button 
                                        onClick={() => {
                                            if (item.id === 'telegram' && !telegramConfig.configured) {
                                                setShowTelegramGuide(true);
                                            }
                                            toggleConnect(item.id, item.connected);
                                        }}
                                        className={`px-4 py-2 rounded-lg text-[10px] font-display font-bold tracking-widest transition-all
                                            ${item.connected 
                                                ? 'bg-red-500/10 text-red-500 border border-red-500/20 hover:bg-red-500 hover:text-white' 
                                                : 'bg-arura-cyan/10 text-arura-cyan border border-arura-cyan/20 hover:bg-arura-cyan hover:text-black'
                                            }`}
                                    >
                                        {item.connected ? labels.disconnect : labels.connect}
                                    </button>
                                </div>
                            </div>
                        </div>
                    ))}
                </div>

                {showTelegramGuide && (
                    <div className="mt-6 p-6 rounded-2xl bg-arura-cyan/5 border border-arura-cyan/30 space-y-3">
                        <div className="flex items-center justify-between">
                            <h4 className="text-sm font-display font-bold text-arura-cyan uppercase tracking-wider">
                                Telegram Mini App Setup (@{telegramConfig.botUsername})
                            </h4>
                            <button
                                onClick={() => setShowTelegramGuide(false)}
                                className="text-xs text-gray-400 hover:text-white"
                            >
                                Close
                            </button>
                        </div>
                        <ol className="text-xs text-gray-300 font-sans space-y-1.5 list-decimal list-inside leading-relaxed">
                            <li>ដាក់ <code className="text-arura-cyan">TELEGRAM_BOT_TOKEN</code> ក្នុង AI Studio Settings → Secrets (រួច Restart server)។</li>
                            <li>ចូល <code className="text-arura-cyan">@BotFather</code> ប្រើ <code className="text-arura-cyan">/setmenubutton</code> ឬ <code className="text-arura-cyan">/newapp</code> ដោយដាក់ Web App URL ជា <code className="text-arura-cyan break-all">{window.location.origin}</code> (ឬ Shared App URL)។</li>
                            <li>បើកតាម Telegram៖ <a href={telegramConfig.botUrl} target="_blank" rel="noopener noreferrer" className="text-arura-cyan underline">{telegramConfig.botUrl}</a>។</li>
                        </ol>
                    </div>
                )}
            </main>

            <div className="mt-8 p-6 rounded-2xl bg-white/[0.02] border border-white/5 flex items-start gap-4">
                 <div className="w-10 h-10 rounded-full bg-yellow-500/10 flex items-center justify-center text-yellow-500 shrink-0">
                     <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"/></svg>
                 </div>
                 <div>
                     <h4 className="text-xs font-display font-bold text-white uppercase tracking-widest mb-1">Security Note</h4>
                     <p className="text-xs text-gray-500 font-sans leading-relaxed">External integrations store API keys locally in your encrypted sessions. Arura never transmits your secrets to third-party endpoints unless explicitly authorized during a task.</p>
                 </div>
            </div>
        </div>
    );
};
