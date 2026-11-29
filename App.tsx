import React, { useState, useEffect, useRef } from 'react';
import { AruraOrb } from './components/AruraOrb';
import { ChatMessage } from './components/ChatMessage';
import { Modal } from './components/Modal';
import { Sidebar } from './components/Sidebar';
import { HomeView } from './components/HomeView';
import { DashboardView } from './components/DashboardView';
import { SettingsModal } from './components/SettingsModal';
import { FeedbackModal } from './components/FeedbackModal';
import { Message, AruraState, AppView, ChatSession, AppSettings, APP_THEMES, isLightTheme, TelegramUser } from './types';
import { initializeGemini, sendMessageStream, startNewSession, regenerateSession, translateText } from './services/geminiService';
import {
  getTelegramWebApp,
  initTelegramMiniApp,
  isTelegramMiniApp,
  verifyTelegramSession,
} from './services/telegramService';
import { ImageGenView } from './components/ImageGenView';
import { ImagePreviewModal } from './components/ImagePreviewModal';
import { LiveChatView } from './components/LiveChatView';
import { ProfileView } from './components/ProfileView';
import { CommunityView } from './components/CommunityView';
import { TaskManagerView } from './components/TaskManagerView';
import { AuthView } from './components/AuthView';
import { FlowBuilderView } from './components/FlowBuilderView';
import { DocAnalyzerView } from './components/DocAnalyzerView';
import { CodeReviewerView } from './components/CodeReviewerView';
import { SeoOptimizerView } from './components/SeoOptimizerView';
import { ApiTesterView } from './components/ApiTesterView';
import { WorkspaceView } from './components/WorkspaceView';
import { KnowledgeView } from './components/KnowledgeView';
import { IntegrationsView } from './components/IntegrationsView';
import { PromptLibraryView } from './components/PromptLibraryView';
import { AdminPanelView } from './components/AdminPanelView';
import {
  auth,
  db,
  BOOTSTRAPPED_ADMIN_EMAIL,
  handleFirestoreError,
  OperationType,
} from './firebase';
import { onAuthStateChanged, User, signOut } from 'firebase/auth';
import { doc, getDoc, setDoc, onSnapshot as onSnapshotDoc, collection, query, orderBy, onSnapshot, addDoc, serverTimestamp, deleteDoc } from 'firebase/firestore';
import TextareaAutosize from 'react-textarea-autosize';


// Type definition for Web Speech API
interface IWindow extends Window {
  webkitSpeechRecognition: any;
  SpeechRecognition: any;
}

// Enhanced Attachment Interface
interface AttachmentData {
  type: 'media' | 'text'; // media (image/pdf) handled by inlineData, text (code/folder) handled by prompt append
  data: string;
  mimeType: string;
  name: string;
  previewUrl?: string; // For images
}

const App: React.FC = () => {
  // --- STATE ---
  const [user, setUser] = useState<User | null>(null);
  const [isAuthLoading, setIsAuthLoading] = useState(true);
  const [isAdmin, setIsAdmin] = useState(false);
  const [telegramUser, setTelegramUser] = useState<TelegramUser | null>(null);
  const [telegramVerified, setTelegramVerified] = useState(false);
  const [telegramSessionToken, setTelegramSessionToken] = useState<string | null>(null);
  const [telegramSessionActive, setTelegramSessionActive] = useState(false);
  const [currentView, setCurrentView] = useState<AppView>(AppView.HOME);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false); // Desktop toggle
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isFeedbackOpen, setIsFeedbackOpen] = useState(false);
  const [settings, setSettings] = useState<AppSettings>(() => {
    const saved = localStorage.getItem('arura_settings');
    const defaultSettings: AppSettings = {
      model: 'gemini-3.5-flash', 
      theme: 'cyber-ocean', 
      language: 'Khmer', 
      avatarId: 'orb-default',
      userName: 'Arura User',
      userBio: 'AI Enthusiast & Web Developer',
      userPhoto: null,
      deviceMode: 'computer',
      isVoiceEnabled: false
    };
    if (saved && saved !== 'undefined' && saved !== 'null') {
      try {
        return { ...defaultSettings, ...JSON.parse(saved) };
      } catch (e) {
        return defaultSettings;
      }
    }
    return defaultSettings;
  });
  
  // Chat State
  const [sessions, setSessions] = useState<ChatSession[]>([]);
  const [currentSessionId, setCurrentSessionId] = useState<string>('');
  const [inputValue, setInputValue] = useState('');
  // Attachment state for image or document
  const [attachment, setAttachment] = useState<AttachmentData | null>(null);
  const [aruraState, setAruraState] = useState<AruraState>(AruraState.IDLE);
  const [inputError, setInputError] = useState(false);
  const [showScrollButton, setShowScrollButton] = useState(false);
  
  // Translation State
  const [showTranslateMenu, setShowTranslateMenu] = useState(false);
  const [isTranslating, setIsTranslating] = useState(false);
  
  // Modal States
  const [isClearModalOpen, setIsClearModalOpen] = useState(false); // Clear current chat
  const [isDeleteAllModalOpen, setIsDeleteAllModalOpen] = useState(false); // Delete all history
  const [sessionToDeleteId, setSessionToDeleteId] = useState<string | null>(null); // Delete specific session

  // Image Preview Modal State
  const [previewImageUrl, setPreviewImageUrl] = useState<string | null>(null);

  const [showUploadMenu, setShowUploadMenu] = useState(false);
  const [isEditMode, setIsEditMode] = useState(false);

  const t = {
    KH: {
        placeholder: 'បញ្ចូលពាក្យបញ្ជា ឬសំណួររបស់អ្នក...',
        listening: 'កំពុងស្តាប់...',
        voiceTitle: 'បញ្ជាដោយសំឡេង',
        imageFile: 'រូបភាព / ឯកសារ',
        uploadFolder: 'បញ្ចូលថតឯកសារ',
        magicEdit: 'កែសម្រួលវេទមន្ត',
        translateTitle: 'បកប្រែការបញ្ចូល',
        translateTo: 'បកប្រែទៅជា'
    },
    EN: {
        placeholder: 'Enter system command or query...',
        listening: 'Listening...',
        voiceTitle: 'Voice Command',
        imageFile: 'Image / File',
        uploadFolder: 'Upload Folder',
        magicEdit: 'Magic Edit',
        translateTitle: 'Translate Input',
        translateTo: 'Translate To'
    }
  };

  const labels = settings.language === 'Khmer' ? t.KH : t.EN;

  // --- REFS ---
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const chatContainerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const docInputRef = useRef<HTMLInputElement>(null); // For non-image files
  const folderInputRef = useRef<HTMLInputElement>(null); // For folder upload
  const recognitionRef = useRef<any>(null);

  // --- PERSISTENCE & INIT ---
  useEffect(() => {
    let unsubSettings: (() => void) | undefined;

    // Sync Sessions from Firestore
    let unsubSessions: (() => void) | undefined;
    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      setUser(currentUser);
      setIsAuthLoading(false);
      
      if (currentUser) {
        // Sync Sessions
        const sessionsQ = query(
            collection(db, 'users', currentUser.uid, 'sessions'),
            orderBy('date', 'desc')
        );
        
        unsubSessions = onSnapshot(sessionsQ, (snapshot) => {
            const fetchedSessions = snapshot.docs.map(doc => ({
                id: doc.id,
                ...doc.data()
            })) as ChatSession[];
            setSessions(fetchedSessions);
            
            if (fetchedSessions.length > 0 && !currentSessionId) {
                setCurrentSessionId(fetchedSessions[0].id);
            } else if (fetchedSessions.length === 0) {
                // Wait for a tick to avoid infinite creation if deletion is in progress
                setTimeout(() => {
                    if (fetchedSessions.length === 0 && !isAuthLoading) {
                        createNewSession(false);
                    }
                }, 1000);
            }
        });

        // Sync Settings from Firestore
        const settingsRef = doc(db, 'users', currentUser.uid, 'settings', 'config');
        unsubSettings = onSnapshotDoc(settingsRef, (docSnap) => {
          if (docSnap.exists()) {
            const remoteSettings = docSnap.data() as AppSettings;
            setSettings(prev => ({ ...prev, ...remoteSettings }));
            initializeGemini(remoteSettings.model, remoteSettings.language);
          } else {
            // Initial save for new user
            setDoc(settingsRef, settings, { merge: true });
          }
        });

        setSettings(prev => ({
          ...prev,
          userName: currentUser.displayName || prev.userName,
          userPhoto: currentUser.photoURL || prev.userPhoto
        }));

        // Check Admin privileges safely
        const isBootstrapped =
          currentUser.email?.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL &&
          currentUser.emailVerified === true;
        if (isBootstrapped) {
          setIsAdmin(true);
        } else {
          try {
            const adminSnap = await getDoc(doc(db, 'admins', currentUser.uid));
            setIsAdmin(adminSnap.exists());
          } catch {
            setIsAdmin(false);
          }
        }

        // Sync User Account Directory Record (non-privileged fields only on update)
        const accountRef = doc(db, 'user_accounts', currentUser.uid);
        try {
          const accountSnap = await getDoc(accountRef);
          if (!accountSnap.exists()) {
            await setDoc(accountRef, {
              uid: currentUser.uid,
              email: (currentUser.email || '').slice(0, 254),
              displayName: (currentUser.displayName || 'Arura User').slice(0, 100),
              photoUrl: currentUser.photoURL ? currentUser.photoURL.slice(0, 2000) : null,
              role: 'user',
              status: 'active',
              planId: 'free',
              telegramId: null,
              telegramUsername: null,
              telegramVerified: false,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          } else {
            await setDoc(
              accountRef,
              {
                displayName: (currentUser.displayName || accountSnap.data().displayName || 'Arura User').slice(0, 100),
                email: (currentUser.email || accountSnap.data().email || '').slice(0, 254),
                photoUrl: currentUser.photoURL ? currentUser.photoURL.slice(0, 2000) : (accountSnap.data().photoUrl ?? null),
                updatedAt: serverTimestamp(),
              },
              { merge: true }
            );
          }
        } catch (err) {
          handleFirestoreError(err, OperationType.WRITE, `user_accounts/${currentUser.uid}`);
        }
      } else {
        setIsAdmin(false);
      }
    });

    // Cleanup Logic
    return () => {
        unsubscribe();
        if (unsubSettings) unsubSettings();
        if (unsubSessions) unsubSessions();
    };
  }, []);

  // Telegram Mini App SDK Init & Server initData Verification
  useEffect(() => {
    const cleanupViewport = initTelegramMiniApp();

    if (isTelegramMiniApp()) {
      verifyTelegramSession().then((res) => {
        if (res.valid && res.user) {
          setTelegramVerified(true);
          setTelegramUser(res.user);
          setTelegramSessionToken(res.sessionToken ?? null);

          const fullName = [res.user.first_name, res.user.last_name].filter(Boolean).join(' ');
          setSettings((prev) => ({
            ...prev,
            userName: prev.userName === 'Arura User' && fullName ? fullName : prev.userName,
            userPhoto: !prev.userPhoto && res.user?.photo_url ? res.user.photo_url : prev.userPhoto,
          }));
        }
      });
    }

    return () => {
      cleanupViewport();
    };
  }, []);

  // Bind verified Telegram user to signed-in Firebase account if both exist
  useEffect(() => {
    if (!user || !telegramVerified || !telegramUser) return;
    const accountRef = doc(db, 'user_accounts', user.uid);
    setDoc(
      accountRef,
      {
        telegramId: telegramUser.id,
        telegramUsername: telegramUser.username || null,
        telegramVerified: true,
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    ).catch((err) => handleFirestoreError(err, OperationType.UPDATE, `user_accounts/${user.uid}`));
  }, [user, telegramVerified, telegramUser]);

  // Initialize local sessions when entering via verified Telegram-only session
  useEffect(() => {
    if (user || !telegramSessionActive) return;
    try {
      const saved = JSON.parse(localStorage.getItem('arura_sessions') || '[]');
      if (Array.isArray(saved) && saved.length > 0) {
        setSessions(saved);
        if (!currentSessionId) {
          setCurrentSessionId(saved[0].id);
        }
        return;
      }
    } catch {}

    const initMsg: Message = {
      id: 'init',
      role: 'model',
      content: "ប្រព័ន្ធបើកដំណើរការ។ ខ្ញុំគឺ ARURA។ តើខ្ញុំអាចជួយលោកអ្នកយ៉ាងដូចម្តេចនៅថ្ងៃនេះ?",
      timestamp: Date.now()
    };
    const defaultSession: ChatSession = {
      id: `tg_${Date.now()}`,
      title: 'New Session',
      date: Date.now(),
      messages: [initMsg],
      lastMessage: '',
    };
    setSessions([defaultSession]);
    setCurrentSessionId(defaultSession.id);
    try {
      localStorage.setItem('arura_sessions', JSON.stringify([defaultSession]));
    } catch {}
  }, [user, telegramSessionActive]);

  // Sync Telegram BackButton with currentView
  useEffect(() => {
    const tg = getTelegramWebApp();
    if (!tg || !isTelegramMiniApp()) return;

    const handleBack = () => {
      setCurrentView(AppView.HOME);
    };

    if (currentView !== AppView.HOME) {
      tg.BackButton.show();
      tg.BackButton.onClick(handleBack);
    } else {
      tg.BackButton.hide();
    }

    return () => {
      tg.BackButton.offClick(handleBack);
    };
  }, [currentView]);

  // Restore Speech API
  useEffect(() => {
    const { webkitSpeechRecognition, SpeechRecognition } = window as unknown as IWindow;
    const SpeechAPI = SpeechRecognition || webkitSpeechRecognition;
    if (SpeechAPI) {
      const recognition = new SpeechAPI();
      recognition.continuous = false;
      recognition.interimResults = false;
      recognition.lang = 'en-US';
      recognition.onstart = () => setAruraState(AruraState.LISTENING);
      recognition.onend = () => setAruraState(prev => prev === AruraState.LISTENING ? AruraState.IDLE : prev);
      recognition.onresult = (event: any) => {
        const transcript = event.results[0][0].transcript;
        setInputValue(transcript);
      };
      recognitionRef.current = recognition;
    }
  }, []);

  // Sync Messages for current session
  const [currentMessages, setCurrentMessages] = useState<Message[]>([]);
  useEffect(() => {
      if (!currentSessionId) {
          setCurrentMessages([]);
          return;
      }

      if (!user) {
          if (telegramSessionActive) {
              const found = sessions.find(s => s.id === currentSessionId);
              setCurrentMessages(found?.messages || []);
          } else {
              setCurrentMessages([]);
          }
          return;
      }

      const q = query(
          collection(db, 'users', user.uid, 'sessions', currentSessionId, 'messages'),
          orderBy('timestamp', 'asc')
      );

      const unsubscribe = onSnapshot(q, (snapshot) => {
          const fetchedMessages = snapshot.docs.map(doc => ({
              id: doc.id,
              ...doc.data()
          })) as Message[];
          setCurrentMessages(fetchedMessages);
      }, (err) => handleFirestoreError(err, OperationType.LIST, `users/${user.uid}/sessions/${currentSessionId}/messages`));

      return () => unsubscribe();
  }, [user, currentSessionId, telegramSessionActive, sessions]);

  const applyTheme = (themeId: string) => {
    const selectedTheme = APP_THEMES.find(t => t.id === themeId) || APP_THEMES[0];
    const root = document.documentElement;
    root.style.setProperty('--arura-cyan', selectedTheme.cyan);
    root.style.setProperty('--arura-accent', selectedTheme.accent);
    root.style.setProperty('--arura-dark', selectedTheme.dark);
    root.style.setProperty('--arura-panel', selectedTheme.panel);
    
    if (selectedTheme.isLight) {
      root.classList.remove('dark');
      root.style.setProperty('--bg-primary', '#f3f4f6');
    } else {
      root.classList.add('dark');
      root.style.setProperty('--bg-primary', '#000000');
    }
  };

  // Auto apply theme when state changes
  useEffect(() => {
    applyTheme(settings.theme);
  }, [settings.theme]);

  // Handle Settings Update (Language/Model/Theme)
  const handleUpdateSettings = async (newSettings: AppSettings) => {
    setSettings(newSettings);
    localStorage.setItem('arura_settings', JSON.stringify(newSettings));
    
    // Sync to Firestore if logged in
    if (user) {
         try {
             const settingsRef = doc(db, 'users', user.uid, 'settings', 'config');
             await setDoc(settingsRef, newSettings, { merge: true });
         } catch (error) {
             console.error("Firestore settings sync error:", error);
         }
     }

    // Apply Theme
    applyTheme(newSettings.theme);

    // Apply Language/Model to Gemini Service
    // If active session exists, regenerate context to apply new language immediately
    if (currentSessionId && sessions.length > 0) {
        const currentSession = sessions.find(s => s.id === currentSessionId);
        if (currentSession) {
             // We use the current session history to rebuild the backend state with new language
             await regenerateSession(currentSession.messages, newSettings.model, newSettings.language);
        } else {
             initializeGemini(newSettings.model, newSettings.language);
        }
    } else {
        initializeGemini(newSettings.model, newSettings.language);
    }
  };

  // --- SESSION MANAGEMENT ---
  const persistLocalSessions = (nextSessions: ChatSession[]) => {
    setSessions(nextSessions);
    try {
      localStorage.setItem('arura_sessions', JSON.stringify(nextSessions));
    } catch {}
  };

  const createNewSession = async (switchToChat: boolean = true) => {
    const initMsg: Message = {
        id: 'init',
        role: 'model',
        content: "ប្រព័ន្ធបើកដំណើរការ។ ខ្ញុំគឺ ARURA។ តើខ្ញុំអាចជួយលោកអ្នកយ៉ាងដូចម្តេចនៅថ្ងៃនេះ?",
        timestamp: Date.now()
    };

    if (!user) {
      if (!telegramSessionActive) return;
      const newLocal: ChatSession = {
        id: `tg_${Date.now()}`,
        title: 'New Session',
        date: Date.now(),
        messages: [initMsg],
        lastMessage: ''
      };
      persistLocalSessions([newLocal, ...sessions]);
      setCurrentSessionId(newLocal.id);
      startNewSession(settings.model, settings.language);
      if (switchToChat) {
        setCurrentView(AppView.CHAT);
        setAruraState(AruraState.IDLE);
      }
      return;
    }

    try {
        const sessionRef = await addDoc(collection(db, 'users', user.uid, 'sessions'), {
            title: 'New Session',
            date: serverTimestamp(),
            lastMessage: ''
        });

        await setDoc(doc(db, 'users', user.uid, 'sessions', sessionRef.id, 'messages', 'init'), initMsg);
        
        setCurrentSessionId(sessionRef.id);
        startNewSession(settings.model, settings.language);
        
        if (switchToChat) {
          setCurrentView(AppView.CHAT);
          setAruraState(AruraState.IDLE);
        }
    } catch (err) {
        console.error("Session creation error:", err);
    }
  };

  const handleDeleteSession = (sessionId: string) => {
    setSessionToDeleteId(sessionId);
  };

  const confirmDeleteSession = async () => {
    if (!sessionToDeleteId) return;

    if (!user) {
      const updated = sessions.filter(s => s.id !== sessionToDeleteId);
      persistLocalSessions(updated);
      if (currentSessionId === sessionToDeleteId) {
        setCurrentSessionId(updated[0]?.id || '');
      }
      setSessionToDeleteId(null);
      return;
    }

    try {
        await deleteDoc(doc(db, 'users', user.uid, 'sessions', sessionToDeleteId));
        
        if (currentSessionId === sessionToDeleteId) {
            setCurrentSessionId('');
        }
    } catch (err) {
        console.error("Session delete error:", err);
    }
    setSessionToDeleteId(null);
  };

  const handleLogout = async () => {
    try {
      if (auth.currentUser) {
        await signOut(auth);
      }
      setTelegramSessionActive(false);
      setIsAdmin(false);
      setCurrentView(AppView.HOME);
    } catch (error) {
      console.error("Logout error:", error);
    }
  };

  const handleDeleteAllSessions = () => {
    setIsDeleteAllModalOpen(true);
  };

  const confirmDeleteAllSessions = async () => {
    const uid = auth.currentUser?.uid;
    if (uid && sessions.length > 0) {
      try {
        await Promise.all(
          sessions.map((s) => deleteDoc(doc(db, 'users', uid, 'sessions', s.id)))
        );
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `users/${uid}/sessions`);
      }
    }
    setSessions([]);
    setCurrentSessionId('');
    localStorage.removeItem('arura_sessions');
    if (uid) {
      await createNewSession(false);
    } else if (telegramSessionActive) {
      const initMsg: Message = {
        id: 'init',
        role: 'model',
        content: "ប្រព័ន្ធបើកដំណើរការ។ ខ្ញុំគឺ ARURA។ តើខ្ញុំអាចជួយលោកអ្នកយ៉ាងដូចម្តេចនៅថ្ងៃនេះ?",
        timestamp: Date.now()
      };
      const freshSession: ChatSession = {
        id: `tg_${Date.now()}`,
        title: 'New Session',
        date: Date.now(),
        messages: [initMsg],
        lastMessage: ''
      };
      persistLocalSessions([freshSession]);
      setCurrentSessionId(freshSession.id);
    }
    setCurrentView(AppView.HOME);
    setAruraState(AruraState.IDLE);
    setIsDeleteAllModalOpen(false);
  };

  const updateCurrentSessionMessages = async (newMessages: Message[]) => {
    if (!currentSessionId) return;

    if (!user) {
      if (!telegramSessionActive) return;
      const updated = sessions.map(s =>
        s.id === currentSessionId ? { ...s, messages: newMessages } : s
      );
      persistLocalSessions(updated);
      return;
    }

    try {
        // Since we are dealing with a list of messages, we usually only add one at a time or delete.
        // If this is used for full replacement, we might need to be careful.
        // For simplicity, we'll see where it's used.
        // Mostly used for optimistic title updates or clear chat.
    } catch (err) {
        console.error("Message update error:", err);
    }
  };

  const confirmClearChat = async () => {
    if (!currentSessionId) return;
    const initMsg: Message = {
        id: Date.now().toString(),
        role: 'model',
        content: "ការចងចាំត្រូវបានលុប។ បណ្ដោះអាសន្នទទេរ។ កំពុងរង់ចាំការណែនាំថ្មី។",
        timestamp: Date.now()
    };

    if (!user) {
      const updated = sessions.map(s =>
        s.id === currentSessionId ? { ...s, messages: [initMsg], lastMessage: initMsg.content } : s
      );
      persistLocalSessions(updated);
      setAruraState(AruraState.IDLE);
      setIsClearModalOpen(false);
      return;
    }

    try {
        await addDoc(collection(db, 'users', user.uid, 'sessions', currentSessionId, 'messages'), initMsg);

    } catch (err) {
        console.error("Clear chat error:", err);
    }
    setAruraState(AruraState.IDLE);
    setIsClearModalOpen(false);
  };

  // --- SCROLLING ---
  const handleScroll = () => {
    if (chatContainerRef.current) {
      const { scrollTop, scrollHeight, clientHeight } = chatContainerRef.current;
      const isDistanceFromBottom = scrollHeight - scrollTop - clientHeight > 100;
      setShowScrollButton(isDistanceFromBottom);
    }
  };

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    if (currentView === AppView.CHAT) {
      const lastMsg = currentMessages[currentMessages.length - 1];
      const isUserMsg = lastMsg?.role === 'user';
      if (!showScrollButton || isUserMsg) {
        scrollToBottom();
      }
    }
  }, [currentMessages, aruraState, currentView]);

  // --- ACTIONS ---
  const handleClearRequest = () => setIsClearModalOpen(true);

  // --- TRANSLATION LOGIC ---
  const handleTranslateInput = async (targetLang: string) => {
      if (!inputValue.trim() || isTranslating) return;
      
      setIsTranslating(true);
      setShowTranslateMenu(false);
      
      const translated = await translateText(inputValue, targetLang);
      setInputValue(translated);
      setIsTranslating(false);
      inputRef.current?.focus();
  };

  const handleTranslateMessage = async (messageId: string, targetLang: string) => {
     // Find the message
     const msg = currentMessages.find(m => m.id === messageId);
     if (!msg) return;

     // Optimistic update to show loading or keep UI responsive could go here
     // For now, we'll just wait for the result
     
     // Store original if not already stored
     const original = msg.originalContent || msg.content;
     
     const translatedText = await translateText(original, targetLang);

     const updatedMessages = currentMessages.map(m => {
        if (m.id === messageId) {
            return {
                ...m,
                content: translatedText,
                originalContent: original
            };
        }
        return m;
     });

     updateCurrentSessionMessages(updatedMessages);
  };

  const handleRevertTranslation = (messageId: string) => {
      const updatedMessages = currentMessages.map(m => {
          if (m.id === messageId && m.originalContent) {
              return {
                  ...m,
                  content: m.originalContent,
                  originalContent: undefined // Clear original since we are back to it
              };
          }
          return m;
      });
      updateCurrentSessionMessages(updatedMessages);
  };

  const handleEditMessage = async (messageId: string, newContent: string) => {
    if (aruraState === AruraState.THINKING) return;

    // 1. Find message index
    const msgIndex = currentMessages.findIndex(m => m.id === messageId);
    if (msgIndex === -1) return;

    // 2. Slice history: Keep messages BEFORE this one.
    const historyToKeep = currentMessages.slice(0, msgIndex);
    
    setAruraState(AruraState.THINKING);

    // 3. Reconstruct session with modified message
    // Create the updated user message
    const updatedUserMsg: Message = {
      ...currentMessages[msgIndex],
      content: newContent,
      timestamp: Date.now()
    };

    // Prepare AI Placeholder
    const aiMsgId = (Date.now() + 1).toString();
    const newAiMsg: Message = {
      id: aiMsgId,
      role: 'model',
      content: '',
      timestamp: Date.now(),
      isStreaming: true
    };

    // Update UI State immediately with truncated history + new message + loading AI
    const newMessagesState = [...historyToKeep, updatedUserMsg, newAiMsg];
    updateCurrentSessionMessages(newMessagesState);

    // 4. Reset backend session context using the historyToKeep
    await regenerateSession(historyToKeep, settings.model, settings.language);

    // 5. Send the new content as if it's a fresh prompt
    let fullResponse = '';
    
    // Check if original message had an attachment we need to preserve/resend
    const originalAttachment = updatedUserMsg.image 
        ? { data: updatedUserMsg.image, mimeType: 'image/png' } 
        : undefined; 
    
    await sendMessageStream(
        newContent, 
        originalAttachment, // Resend attachment if it existed
        settings.model,
        settings.language,
        (chunk) => {
            setAruraState(AruraState.SPEAKING);
            fullResponse += chunk;
            
            setSessions(prev => prev.map(s => {
                if (s.id === currentSessionId) {
                    const msgs = (s.messages || []).map(msg => 
                        msg.id === aiMsgId ? { ...msg, content: fullResponse } : msg
                    );
                    return { ...s, messages: msgs };
                }
                return s;
            }));
        }
    );

    setSessions(prev => prev.map(s => {
        if (s.id === currentSessionId) {
            const msgs = (s.messages || []).map(msg => 
                msg.id === aiMsgId ? { ...msg, isStreaming: false } : msg
            );
            return { ...s, messages: msgs };
        }
        return s;
    }));
    
    setAruraState(AruraState.IDLE);

    // TTS logic
    if (settings.isVoiceEnabled && fullResponse) {
        const speech = new SpeechSynthesisUtterance(fullResponse);
        speech.lang = settings.language === 'Khmer' ? 'km-KH' : 'en-US';
        speech.rate = 1.0;
        speech.pitch = 1.0;
        speech.onstart = () => setAruraState(AruraState.SPEAKING);
        speech.onend = () => setAruraState(AruraState.IDLE);
        window.speechSynthesis.cancel(); // Stop current speech
        window.speechSynthesis.speak(speech);
    }
  };

  const handleSendMessage = async (overrideText?: string) => {
    let textToSend = overrideText || inputValue;
    const attachmentToSend = attachment;
    
    if (!textToSend.trim() && !attachmentToSend) {
      if (!overrideText) {
        setInputError(true);
        setTimeout(() => setInputError(false), 500);
      }
      return;
    }
    
    if (aruraState === AruraState.THINKING && !overrideText) return;
    if ((!user && !telegramSessionActive) || !currentSessionId) return;

    setInputValue('');
    setAttachment(null);
    setAruraState(AruraState.THINKING);
    setIsEditMode(false);

    let finalPayloadAttachment = undefined;

    if (attachmentToSend) {
        if (attachmentToSend.type === 'text') {
            textToSend = attachmentToSend.data + "\n\n" + textToSend;
        } else {
            finalPayloadAttachment = { data: attachmentToSend.data, mimeType: attachmentToSend.mimeType };
        }
    }

    const newUserMsg: Message = {
      id: Date.now().toString(),
      role: 'user',
      content: textToSend,
      timestamp: Date.now()
    };

    if (attachmentToSend?.type === 'media' && attachmentToSend.mimeType.startsWith('image/')) {
        newUserMsg.image = attachmentToSend.data;
    }
    
    if (attachmentToSend && (attachmentToSend.type === 'text' || !attachmentToSend.mimeType.startsWith('image/'))) {
        newUserMsg.file = { 
            name: attachmentToSend.name, 
            type: attachmentToSend.mimeType, 
            data: attachmentToSend.type === 'text' ? 'Text Content' : attachmentToSend.data 
        };
    }

    if (!user) {
      const updatedWithUser = sessions.map(s => {
        if (s.id === currentSessionId) {
          const title = s.title === 'New Session'
            ? textToSend.slice(0, 30) + (textToSend.length > 30 ? '...' : '')
            : s.title;
          return {
            ...s,
            title,
            lastMessage: textToSend.slice(0, 100),
            messages: [...(s.messages || []), newUserMsg],
          };
        }
        return s;
      });
      persistLocalSessions(updatedWithUser);

      let localFullResponse = '';
      await sendMessageStream(
        textToSend,
        finalPayloadAttachment,
        settings.model,
        settings.language,
        async (chunk) => {
          setAruraState(AruraState.SPEAKING);
          localFullResponse += chunk;
        }
      );

      const aiMsg: Message = {
        id: (Date.now() + 1).toString(),
        role: 'model',
        content: localFullResponse,
        timestamp: Date.now()
      };
      const updatedWithAi = updatedWithUser.map(s =>
        s.id === currentSessionId
          ? { ...s, lastMessage: localFullResponse.slice(0, 100), messages: [...(s.messages || []), aiMsg] }
          : s
      );
      persistLocalSessions(updatedWithAi);
      setAruraState(AruraState.IDLE);
      setTimeout(() => inputRef.current?.focus(), 100);
      return;
    }

    try {
        await setDoc(doc(db, 'users', user.uid, 'sessions', currentSessionId, 'messages', newUserMsg.id), newUserMsg);
        
        // Update Session Title if it was the first message
        const currentSession = sessions.find(s => s.id === currentSessionId);
        if (currentSession && currentSession.title === 'New Session') {
            const title = textToSend.slice(0, 30) + (textToSend.length > 30 ? '...' : '');
            await setDoc(doc(db, 'users', user.uid, 'sessions', currentSessionId), { 
                title, 
                lastMessage: textToSend.slice(0, 100) 
            }, { merge: true });
        }
    } catch (err) {
        console.error("Message send error:", err);
    }

    // AI Placeholder
    const aiMsgId = (Date.now() + 1).toString();
    const aiDocRef = doc(db, 'users', user.uid, 'sessions', currentSessionId, 'messages', aiMsgId);
    
    let fullResponse = '';

    await sendMessageStream(
      textToSend, 
      finalPayloadAttachment,
      settings.model,
      settings.language,
      async (chunk) => {
        setAruraState(AruraState.SPEAKING);
        fullResponse += chunk;
      }
    );

    // Save final AI response
    await setDoc(aiDocRef, {
        id: aiMsgId,
        role: 'model',
        content: fullResponse,
        timestamp: Date.now()
    });

    try {
      await addDoc(collection(db, 'generation_logs'), {
        userId: user.uid,
        type: 'chat',
        model: settings.model.slice(0, 100),
        promptPreview: textToSend.slice(0, 160),
        status: fullResponse ? 'success' : 'error',
        createdAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'generation_logs');
    }
    
    setAruraState(AruraState.IDLE);
    setTimeout(() => inputRef.current?.focus(), 100);

    // TTS logic
    if (settings.isVoiceEnabled && fullResponse) {
        const speech = new SpeechSynthesisUtterance(fullResponse);
        speech.lang = settings.language === 'Khmer' ? 'km-KH' : 'en-US';
        speech.rate = 1.0;
        speech.pitch = 1.0;
        speech.onstart = () => setAruraState(AruraState.SPEAKING);
        speech.onend = () => setAruraState(AruraState.IDLE);
        window.speechSynthesis.cancel();
        window.speechSynthesis.speak(speech);
    }
  };

  // --- FILE UPLOAD HANDLERS ---
  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        const isImage = file.type.startsWith('image/');
        const isPdf = file.type === 'application/pdf';
        
        const type = (isImage || isPdf) ? 'media' : 'text';
        
        let content = reader.result as string;
        
        // For text files, we want the raw text content
        if (type === 'text') {
             if (file.type.match(/text.*/) || file.name.match(/\.(js|ts|tsx|py|html|css|json|md)$/)) {
                 const textReader = new FileReader();
                 textReader.onloadend = () => {
                     setAttachment({
                         type: 'text',
                         data: `--- File: ${file.name} ---\n${textReader.result as string}`,
                         mimeType: file.type || 'text/plain',
                         name: file.name
                     });
                 };
                 textReader.readAsText(file);
                 return;
             }
        }

        setAttachment({
          type: type,
          data: content,
          mimeType: file.type,
          name: file.name,
          previewUrl: isImage ? content : undefined
        });
        
        if (isEditMode && isImage) {
            setInputValue("Describe the changes you want to make to this image...");
        }

        setShowUploadMenu(false);
      };

      if (file.type.match(/text.*/) || file.name.match(/\.(js|ts|tsx|py|html|css|json|md)$/)) {
          reader.readAsText(file); // Corrected: read as text first to detect encoding if needed, but handled by textReader above
      } else {
          reader.readAsDataURL(file);
      }
    }
  };

  const handleFolderUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
      const files = e.target.files;
      if (!files || files.length === 0) return;

      let folderContent = "";
      let processedCount = 0;
      const maxFiles = 50; // Limit for performance

      for (let i = 0; i < Math.min(files.length, maxFiles); i++) {
          const file = files[i];
          // Only process text based files for this context
          if (file.type.match(/text.*/) || file.name.match(/\.(js|ts|tsx|py|html|css|json|md|txt)$/)) {
               try {
                   const text = await file.text();
                   folderContent += `--- File: ${file.name} ---\n${text.slice(0, 5000)}\n\n`; // Truncate very large individual files
                   processedCount++;
               } catch (err) {
                   console.error("Error reading file:", file.name, err);
               }
          }
      }

      if (processedCount > 0) {
          setAttachment({
              type: 'text',
              data: `--- FOLDER UPLOAD (${processedCount} files) ---\n${folderContent}`,
              mimeType: 'text/plain',
              name: `Folder Upload (${processedCount} files)`
          });
      } else {
          alert("No readable text files found in selection.");
      }
      setShowUploadMenu(false);
  };

  const triggerEditMode = () => {
      setIsEditMode(true);
      fileInputRef.current?.click();
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        handleSendMessage();
    }
  };

  if (isAuthLoading) {
    return (
      <div className="h-screen bg-black flex items-center justify-center">
        <div className="relative">
          <div className="w-16 h-16 border-4 border-arura-cyan/20 border-t-arura-cyan rounded-full animate-spin"></div>
          <div className="absolute inset-0 flex items-center justify-center">
            <div className="w-8 h-8 bg-arura-cyan rounded-full animate-pulse"></div>
          </div>
        </div>
      </div>
    );
  }

  if (!user && !telegramSessionActive) {
    return (
      <AuthView
        onAuthSuccess={() => {}}
        telegramUser={telegramUser}
        telegramVerified={telegramVerified}
        onTelegramContinue={() => {
          if (telegramVerified && telegramUser && telegramSessionToken) {
            setTelegramSessionActive(true);
          }
        }}
      />
    );
  }

  return (
    <div className={`h-[100dvh] overflow-hidden flex relative ${isLightTheme(settings.theme) ? 'bg-gray-100 text-gray-900' : 'bg-black text-white'}`}>
      
      {/* --- BACKGROUND LAYER --- */}
      {/* 1. Static Cohesive Gradient */}
      <div 
        className="absolute inset-0 z-0 opacity-10 blur-3xl pointer-events-none"
        style={{
           backgroundImage: 'radial-gradient(circle at 50% 50%, rgba(0, 243, 255, 0.15), rgba(112, 0, 255, 0.1), transparent 60%)'
        }}
      />
      
      {/* 2. Dark Overlay to ensure text readability */}
      {!isLightTheme(settings.theme) && (
         <div className="absolute inset-0 z-0 pointer-events-none bg-black/80" />
      )}

      {/* 3. Grid Lines Overlay */}
      <div className={`absolute inset-0 z-0 pointer-events-none ${isLightTheme(settings.theme) ? 'opacity-10' : 'opacity-20'}`} 
           style={{ 
             backgroundImage: 'linear-gradient(rgba(0, 243, 255, 0.3) 1px, transparent 1px), linear-gradient(90deg, rgba(0, 243, 255, 0.3) 1px, transparent 1px)',
             backgroundSize: '40px 40px'
           }}
      />
      
      {/* 4. Radial Vignette for Depth */}
      {!isLightTheme(settings.theme) && (
        <div className="absolute inset-0 z-0 pointer-events-none bg-[radial-gradient(circle_at_center,transparent_0%,#000000_100%)] opacity-80" />
      )}


      {/* Modals */}
      <Modal 
        isOpen={isClearModalOpen}
        onClose={() => setIsClearModalOpen(false)}
        onConfirm={confirmClearChat}
        title="Confirm Purge"
        message="Are you sure you want to clear the chat history? This action cannot be undone."
      />

      <Modal 
        isOpen={!!sessionToDeleteId}
        onClose={() => setSessionToDeleteId(null)}
        onConfirm={confirmDeleteSession}
        title="Delete Session"
        message="Are you sure you want to permanently delete this session?"
      />

      <Modal 
        isOpen={isDeleteAllModalOpen}
        onClose={() => setIsDeleteAllModalOpen(false)}
        onConfirm={confirmDeleteAllSessions}
        title="Format All Memory"
        message="WARNING: This will permanently delete ALL chat history and sessions. This action is irreversible."
      />
      
      <ImagePreviewModal 
        isOpen={!!previewImageUrl}
        imageUrl={previewImageUrl}
        onClose={() => setPreviewImageUrl(null)}
      />

      <SettingsModal 
        isOpen={isSettingsOpen}
        onClose={() => setIsSettingsOpen(false)}
        settings={settings}
        onUpdateSettings={handleUpdateSettings}
      />
      
      <FeedbackModal
        isOpen={isFeedbackOpen}
        onClose={() => setIsFeedbackOpen(false)}
      />

      {/* Sidebar */}
      {settings.deviceMode !== 'fullscreen' && (
        <Sidebar 
          currentView={currentView}
          onChangeView={setCurrentView}
          sessions={sessions}
          currentSessionId={currentSessionId}
          onSelectSession={(id) => { setCurrentSessionId(id); setCurrentView(AppView.CHAT); }}
          onNewChat={() => createNewSession(true)}
          onDeleteSession={handleDeleteSession}
          onDeleteAllSessions={handleDeleteAllSessions}
          isOpen={isSidebarOpen}
          toggleSidebar={() => setIsSidebarOpen(!isSidebarOpen)}
          onOpenSettings={() => setIsSettingsOpen(true)}
          onOpenFeedback={() => setIsFeedbackOpen(true)}
          settings={settings}
          onUpdateSettings={handleUpdateSettings}
          isDesktopCollapsed={isSidebarCollapsed}
          onToggleDesktop={() => setIsSidebarCollapsed(!isSidebarCollapsed)}
          isAdmin={isAdmin}
        />
      )}

      {/* Main Content Area */}
      <div className={`flex-1 flex flex-col relative z-10 h-full overflow-hidden transition-all duration-300 
        ${settings.deviceMode === 'phone' 
          ? 'max-w-[420px] mx-auto border-[12px] border-gray-900 dark:border-arura-dark/90 rounded-[3.5rem] my-8 shadow-2xl relative before:absolute before:top-0 before:left-1/2 before:-translate-x-1/2 before:w-32 before:h-6 before:bg-gray-900 before:dark:bg-arura-dark/90 before:rounded-b-2xl before:z-50' 
          : settings.deviceMode === 'fullscreen'
            ? 'w-full h-full max-w-none'
            : ''}`}
      >
        
        {/* Mobile Header Toggle / Fullscreen Settings Toggle */}
        <div className={`${settings.deviceMode === 'fullscreen' ? 'block' : 'md:hidden'} absolute top-4 left-4 z-50`}>
           <button 
             onClick={() => settings.deviceMode === 'fullscreen' ? setIsSettingsOpen(true) : setIsSidebarOpen(true)} 
             className="p-2 bg-white/80 dark:bg-arura-dark/80 backdrop-blur rounded-lg border border-gray-200 dark:border-arura-cyan/20 text-arura-cyan hover:shadow-[0_0_15px_rgba(0,243,255,0.3)] transition-all"
           >
              {settings.deviceMode === 'fullscreen' ? (
                <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-6 h-6">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M10.5 6h9.75M10.5 6a1.5 1.5 0 11-3 0m3 0a1.5 1.5 0 10-3 0M3.75 6H7.5m3 12h9.75m-9.75 0a1.5 1.5 0 11-3 0m3 0a1.5 1.5 0 10-3 0m-3.75 0H7.5m9-6h3.75m-3.75 0a1.5 1.5 0 11-3 0m3 0a1.5 1.5 0 10-3 0M3.75 12h11.25" />
                </svg>
              ) : (
                <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-6 h-6">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 6.75h16.5M3.75 12h16.5m-16.5 5.25h16.5" />
                </svg>
              )}
           </button>
        </div>

        {/* View Routing */}
        {currentView === AppView.HOME && (
          <HomeView 
            onStartChat={() => setCurrentView(AppView.CHAT)}
            onViewDashboard={() => setCurrentView(AppView.DASHBOARD)}
            onViewCommunity={() => setCurrentView(AppView.COMMUNITY)}
            onViewTaskManager={() => setCurrentView(AppView.TASK_MANAGER)}
          />
        )}
        
        {currentView === AppView.IMAGE_GEN && (
           <ImageGenView 
              onPreviewImage={(url) => setPreviewImageUrl(url)}
              onBack={() => setCurrentView(AppView.HOME)}
           />
        )}

        {currentView === AppView.LIVE && (
           <LiveChatView 
             onClose={() => setCurrentView(AppView.HOME)}
           />
        )}

        {currentView === AppView.PROFILE && (
           <ProfileView 
             userEmail={user?.email || (telegramUser?.username ? `@${telegramUser.username}` : 'Telegram User')}
             settings={settings}
             onUpdateSettings={handleUpdateSettings}
             onLogout={handleLogout}
             onBack={() => setCurrentView(AppView.HOME)}
             onOpenSettings={() => setIsSettingsOpen(true)}
             sessions={sessions}
             onSelectSession={(id) => { setCurrentSessionId(id); setCurrentView(AppView.CHAT); }}
             onDeleteSession={handleDeleteSession}
             onDeleteAllSessions={handleDeleteAllSessions}
             telegramUser={telegramUser}
             telegramVerified={telegramVerified}
             isAdmin={isAdmin}
             onOpenAdminPanel={() => setCurrentView(AppView.ADMIN_PANEL)}
           />
        )}

        {currentView === AppView.ADMIN_PANEL && isAdmin && (
          <AdminPanelView
            settings={settings}
            onBack={() => setCurrentView(AppView.HOME)}
          />
        )}

        {currentView === AppView.COMMUNITY && (
           <div className="flex flex-col h-full">
            <header className="p-4 flex items-center justify-between border-b border-gray-200 dark:border-arura-cyan/10 bg-white/50 dark:bg-black/20 backdrop-blur-md z-20 shrink-0">
              <button 
                onClick={() => setCurrentView(AppView.HOME)}
                className="flex items-center gap-2 text-gray-500 hover:text-green-400 transition-colors font-display"
              >
                 <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-5 h-5">
                   <path strokeLinecap="round" strokeLinejoin="round" d="M10.5 19.5L3 12m0 0l7.5-7.5M3 12h18" />
                 </svg>
                 BACK TO HOME
              </button>
            </header>
            <CommunityView />
           </div>
        )}

        {currentView === AppView.TASK_MANAGER && (
           <div className="flex flex-col h-full">
            <header className="p-4 flex items-center justify-between border-b border-gray-200 dark:border-arura-cyan/10 bg-white/50 dark:bg-black/20 backdrop-blur-md z-20 shrink-0">
              <button 
                onClick={() => setCurrentView(AppView.HOME)}
                className="flex items-center gap-2 text-gray-500 hover:text-yellow-400 transition-colors font-display"
              >
                 <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-5 h-5">
                   <path strokeLinecap="round" strokeLinejoin="round" d="M10.5 19.5L3 12m0 0l7.5-7.5M3 12h18" />
                 </svg>
                 BACK TO HOME
              </button>
            </header>
            <TaskManagerView />
           </div>
        )}

        {currentView === AppView.FLOW_BUILDER && (
           <div className="flex flex-col h-full">
            <header className="p-4 flex items-center justify-between border-b border-gray-200 dark:border-arura-cyan/10 bg-white/50 dark:bg-black/20 backdrop-blur-md z-20 shrink-0">
              <button 
                onClick={() => setCurrentView(AppView.HOME)}
                className="flex items-center gap-2 text-gray-500 hover:text-blue-400 transition-colors font-display"
              >
                 <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-5 h-5">
                   <path strokeLinecap="round" strokeLinejoin="round" d="M10.5 19.5L3 12m0 0l7.5-7.5M3 12h18" />
                 </svg>
                 BACK TO HOME
              </button>
            </header>
            <FlowBuilderView />
           </div>
        )}

        {currentView === AppView.DOC_ANALYZER && (
           <div className="flex flex-col h-full">
            <header className="p-4 flex items-center justify-between border-b border-gray-200 dark:border-arura-cyan/10 bg-white/50 dark:bg-black/20 backdrop-blur-md z-20 shrink-0">
              <button 
                onClick={() => setCurrentView(AppView.HOME)}
                className="flex items-center gap-2 text-gray-500 hover:text-orange-400 transition-colors font-display"
              >
                 <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-5 h-5">
                   <path strokeLinecap="round" strokeLinejoin="round" d="M10.5 19.5L3 12m0 0l7.5-7.5M3 12h18" />
                 </svg>
                 BACK TO HOME
              </button>
            </header>
            <DocAnalyzerView />
           </div>
        )}

        {currentView === AppView.CODE_REVIEWER && (
           <div className="flex flex-col h-full">
            <header className="p-4 flex items-center justify-between border-b border-gray-200 dark:border-arura-cyan/10 bg-white/50 dark:bg-black/20 backdrop-blur-md z-20 shrink-0">
              <button 
                onClick={() => setCurrentView(AppView.HOME)}
                className="flex items-center gap-2 text-gray-500 hover:text-rose-400 transition-colors font-display"
              >
                 <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-5 h-5">
                   <path strokeLinecap="round" strokeLinejoin="round" d="M10.5 19.5L3 12m0 0l7.5-7.5M3 12h18" />
                 </svg>
                 BACK TO HOME
              </button>
            </header>
            <CodeReviewerView />
           </div>
        )}

        {currentView === AppView.SEO_OPTIMIZER && (
           <div className="flex flex-col h-full">
            <header className="p-4 flex items-center justify-between border-b border-gray-200 dark:border-arura-cyan/10 bg-white/50 dark:bg-black/20 backdrop-blur-md z-20 shrink-0">
              <button 
                onClick={() => setCurrentView(AppView.HOME)}
                className="flex items-center gap-2 text-gray-500 hover:text-emerald-400 transition-colors font-display"
              >
                 <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-5 h-5">
                   <path strokeLinecap="round" strokeLinejoin="round" d="M10.5 19.5L3 12m0 0l7.5-7.5M3 12h18" />
                 </svg>
                 BACK TO HOME
              </button>
            </header>
            <SeoOptimizerView />
           </div>
        )}

        {currentView === AppView.API_TESTER && (
           <div className="flex flex-col h-full">
            <header className="p-4 flex items-center justify-between border-b border-gray-200 dark:border-arura-cyan/10 bg-white/50 dark:bg-black/20 backdrop-blur-md z-20 shrink-0">
              <button 
                onClick={() => setCurrentView(AppView.HOME)}
                className="flex items-center gap-2 text-gray-500 hover:text-indigo-400 transition-colors font-display"
              >
                 <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-5 h-5">
                   <path strokeLinecap="round" strokeLinejoin="round" d="M10.5 19.5L3 12m0 0l7.5-7.5M3 12h18" />
                 </svg>
                 BACK TO HOME
              </button>
            </header>
            <ApiTesterView />
           </div>
        )}

        {currentView === AppView.WORKSPACE && (
           <div className="flex flex-col h-full">
            <header className="p-4 flex items-center justify-between border-b border-gray-200 dark:border-arura-cyan/10 bg-white/50 dark:bg-black/20 backdrop-blur-md z-20 shrink-0">
              <button 
                onClick={() => setCurrentView(AppView.HOME)}
                className="flex items-center gap-2 text-gray-400 hover:text-arura-cyan transition-colors font-display"
              >
                 <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-5 h-5">
                   <path strokeLinecap="round" strokeLinejoin="round" d="M10.5 19.5L3 12m0 0l7.5-7.5M3 12h18" />
                 </svg>
                 BACK TO HOME
              </button>
            </header>
            <WorkspaceView settings={settings} />
           </div>
        )}

        {currentView === AppView.KNOWLEDGE && (
           <div className="flex flex-col h-full">
            <header className="p-4 flex items-center justify-between border-b border-gray-200 dark:border-arura-cyan/10 bg-white/50 dark:bg-black/20 backdrop-blur-md z-20 shrink-0">
              <button 
                onClick={() => setCurrentView(AppView.HOME)}
                className="flex items-center gap-2 text-gray-400 hover:text-arura-cyan transition-colors font-display"
              >
                 <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-5 h-5">
                   <path strokeLinecap="round" strokeLinejoin="round" d="M10.5 19.5L3 12m0 0l7.5-7.5M3 12h18" />
                 </svg>
                 BACK TO HOME
              </button>
            </header>
            <KnowledgeView settings={settings} />
           </div>
        )}

        {currentView === AppView.INTEGRATIONS && (
           <div className="flex flex-col h-full">
            <header className="p-4 flex items-center justify-between border-b border-gray-200 dark:border-arura-cyan/10 bg-white/50 dark:bg-black/20 backdrop-blur-md z-20 shrink-0">
              <button 
                onClick={() => setCurrentView(AppView.HOME)}
                className="flex items-center gap-2 text-gray-400 hover:text-arura-cyan transition-colors font-display"
              >
                 <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-5 h-5">
                   <path strokeLinecap="round" strokeLinejoin="round" d="M10.5 19.5L3 12m0 0l7.5-7.5M3 12h18" />
                 </svg>
                 BACK TO HOME
              </button>
            </header>
            <IntegrationsView
              settings={settings}
              telegramVerified={telegramVerified}
              telegramUser={telegramUser}
            />
           </div>
        )}

        {currentView === AppView.PROMPT_LIBRARY && (
           <div className="flex flex-col h-full">
            <header className="p-4 flex items-center justify-between border-b border-gray-200 dark:border-arura-cyan/10 bg-white/50 dark:bg-black/20 backdrop-blur-md z-20 shrink-0 md:hidden">
              <button 
                onClick={() => setCurrentView(AppView.HOME)}
                className="flex items-center gap-2 text-gray-400 hover:text-arura-cyan transition-colors font-display text-sm tracking-widest font-bold uppercase"
              >
                 <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-5 h-5">
                   <path strokeLinecap="round" strokeLinejoin="round" d="M10.5 19.5L3 12m0 0l7.5-7.5M3 12h18" />
                 </svg>
                 BACK TO HOME
              </button>
            </header>
            <PromptLibraryView 
              settings={settings} 
              onUsePrompt={(promptText) => {
                setInputValue(promptText);
                setCurrentView(AppView.CHAT);
                const inputEl = document.querySelector('textarea') || document.querySelector('input[type="text"]');
                if (inputEl) {
                  setTimeout(() => (inputEl as HTMLElement).focus(), 100);
                }
              }}
            />
           </div>
        )}

        {currentView === AppView.DASHBOARD && (
          <div className="flex flex-col h-full">
            <header className="p-4 flex items-center justify-between border-b border-gray-200 dark:border-arura-cyan/10 bg-white/50 dark:bg-black/20 backdrop-blur-md z-20">
              <button 
                onClick={() => setCurrentView(AppView.HOME)}
                className="flex items-center gap-2 text-gray-500 dark:text-arura-cyan hover:opacity-80 transition-opacity font-display"
              >
                 <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-5 h-5">
                   <path strokeLinecap="round" strokeLinejoin="round" d="M10.5 19.5L3 12m0 0l7.5-7.5M3 12h18" />
                 </svg>
                 BACK TO HOME
              </button>
            </header>
            <DashboardView />
          </div>
        )}

        {currentView === AppView.CHAT && (
          <div className="flex flex-col h-full">
            {/* Chat Header */}
            <header className="flex flex-col items-center justify-center pt-4 pb-1 shrink-0 relative">
              <div className="absolute top-3 left-16 md:left-4 z-20">
                 <button 
                    onClick={() => setCurrentView(AppView.HOME)}
                    className="p-1.5 text-gray-400 dark:text-arura-cyan/50 hover:text-arura-cyan transition-colors"
                    title="Back to Home"
                 >
                    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-5 h-5">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M10.5 19.5L3 12m0 0l7.5-7.5M3 12h18" />
                    </svg>
                 </button>
              </div>

              <div className="absolute top-3 right-4 z-20">
                <button 
                    onClick={handleClearRequest}
                    className="text-[10px] font-display font-bold uppercase tracking-widest text-arura-cyan hover:text-red-400 transition-colors border border-arura-cyan/30 px-3 py-1 rounded hover:border-red-400/50 backdrop-blur-md bg-black/40 shadow-sm"
                >
                  Clear Memory
                </button>
              </div>

              <div className="scale-75 origin-center">
                 <AruraOrb state={aruraState} avatarId={settings.avatarId} />
              </div>
              
              <div className="flex items-center gap-1.5 mt-[-15px] mb-1">
                  <div className={`w-1 h-1 rounded-full ${aruraState === AruraState.LISTENING ? 'bg-red-500' : 'bg-green-500'} animate-pulse`} />
                  <span className="text-[10px] text-arura-cyan font-bold font-display tracking-widest uppercase">
                    System State: {aruraState}
                  </span>
              </div>
            </header>

            {/* Scrolling Chat Box */}
            <main 
              ref={chatContainerRef}
              onScroll={handleScroll}
              className={`flex-1 w-full max-w-6xl mx-auto md:border-x ${isLightTheme(settings.theme) ? 'md:border-gray-200 bg-white shadow-xl' : 'md:border-arura-cyan/5 bg-arura-dark/30 shadow-[0_0_30px_rgba(0,0,0,0.5)]'} overflow-y-auto px-4 md:px-6 scroll-smooth pb-2 relative transition-colors`}
            >
              <div className="py-2">
                {currentMessages.map((msg) => (
                  <ChatMessage 
                    key={msg.id} 
                    message={msg} 
                    onEdit={handleEditMessage} 
                    onPreviewImage={(url) => setPreviewImageUrl(url)}
                    onTranslate={handleTranslateMessage}
                    onRevertTranslation={handleRevertTranslation}
                  />
                ))}
                
                {aruraState === AruraState.THINKING && (
                  <div className="flex justify-start w-full mb-6">
                    <div className="bg-arura-panel border border-white/10 p-4 rounded-2xl rounded-tl-none flex items-center gap-1 opacity-70">
                        <div className="w-2 h-2 bg-arura-cyan rounded-full animate-pulse" style={{ animationDelay: '0s' }} />
                        <div className="w-2 h-2 bg-arura-cyan rounded-full animate-pulse" style={{ animationDelay: '0.1s' }} />
                        <div className="w-2 h-2 bg-arura-cyan rounded-full animate-pulse" style={{ animationDelay: '0.2s' }} />
                    </div>
                  </div>
                )}
                
                <div ref={messagesEndRef} />
              </div>
            </main>

            {/* Floating Scroll Button */}
            {showScrollButton && (
              <button
                onClick={scrollToBottom}
                className="absolute bottom-24 right-[10%] lg:right-[calc(50%-20rem)] z-30 p-3 rounded-full bg-arura-cyan/20 border border-arura-cyan text-arura-cyan backdrop-blur-md hover:bg-arura-cyan hover:text-black transition-all shadow-[0_0_15px_rgba(0,243,255,0.2)]"
              >
                <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-5 h-5">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 13.5L12 21m0 0l-7.5-7.5M12 21V3" />
                </svg>
              </button>
            )}

            {/* Input Area */}
            <footer className={`p-4 md:p-6 z-20 shrink-0 ${isLightTheme(settings.theme) ? 'bg-white border-t border-gray-200' : 'bg-gradient-to-t from-black via-black/95 to-transparent'}`}>
              <div className="max-w-7xl mx-auto relative flex gap-3 items-end">
                
                {/* Voice Input */}
                <button
                  onClick={() => aruraState === AruraState.LISTENING ? recognitionRef.current?.stop() : recognitionRef.current?.start()}
                  className={`flex-shrink-0 w-12 h-12 rounded-full border border-arura-cyan/30 flex items-center justify-center transition-all duration-300 ${
                    aruraState === AruraState.LISTENING 
                    ? 'bg-red-500/20 text-red-500 border-red-500 animate-pulse shadow-[0_0_20px_rgba(239,68,68,0.4)]' 
                    : 'bg-arura-cyan/10 text-arura-cyan hover:bg-arura-cyan/20 hover:shadow-[0_0_15px_rgba(0,243,255,0.3)]'
                  }`}
                  title={labels.voiceTitle}
                >
                   {aruraState === AruraState.LISTENING ? (
                     <div className="w-4 h-4 rounded-sm bg-current animate-spin" />
                   ) : (
                     <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-6 h-6">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M12 18.75a6 6 0 006-6v-1.5m-6 7.5a6 6 0 01-6-6v-1.5m6 7.5v3.75m-3.75 0h7.5M12 15.75a3 3 0 01-3-3V4.5a3 3 0 116 0v8.25a3 3 0 01-3 3z" />
                     </svg>
                   )}
                </button>

                {/* Attachment Menu Button */}
                <div className="relative">
                  <button 
                    onClick={() => setShowUploadMenu(!showUploadMenu)}
                    className="flex-shrink-0 w-12 h-12 rounded-full border border-gray-700 bg-black/40 text-gray-400 flex items-center justify-center hover:text-white hover:border-gray-500 transition-all"
                  >
                     <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-6 h-6 rotate-45">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M18.375 12.739l-7.693 7.693a4.5 4.5 0 01-6.364-6.364l10.94-10.94A3 3 0 1119.5 7.372L8.552 18.32m.009-.01l-.01.01m5.699-9.941l-7.81 7.81a1.5 1.5 0 002.112 2.13" />
                     </svg>
                  </button>

                  {/* Upload Menu Dropdown */}
                  {showUploadMenu && (
                    <div className="absolute bottom-16 left-0 w-48 bg-black border border-arura-cyan/30 rounded-xl shadow-[0_0_30px_rgba(0,0,0,0.5)] flex flex-col z-50 animate-in slide-in-from-bottom-2 fade-in max-h-60 overflow-y-auto custom-scrollbar">
                       <button onClick={() => { fileInputRef.current?.click(); }} className="p-3 text-left hover:bg-arura-cyan/10 text-gray-300 hover:text-white text-sm flex items-center gap-3">
                          <svg className="w-4 h-4 text-purple-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z"/></svg>
                          {labels.imageFile}
                       </button>
                       <button onClick={() => { folderInputRef.current?.click(); }} className="p-3 text-left hover:bg-arura-cyan/10 text-gray-300 hover:text-white text-sm flex items-center gap-3 border-t border-white/10">
                          <svg className="w-4 h-4 text-yellow-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M3 7v10a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-6l-2-2H5a2 2 0 00-2 2z"/></svg>
                          {labels.uploadFolder}
                       </button>
                       <button onClick={triggerEditMode} className="p-3 text-left hover:bg-arura-cyan/10 text-gray-300 hover:text-white text-sm flex items-center gap-3 border-t border-white/10">
                          <svg className="w-4 h-4 text-arura-cyan" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M19.428 15.428a2 2 0 00-1.022-.547l-2.387-.477a6 6 0 00-3.86.517l-.318.158a6 6 0 01-3.86.517L6.05 15.21a2 2 0 00-1.806.547M8 4h8l-1 1v5.172a2 2 0 00.586 1.414l5 5c1.26 1.26.367 3.414-1.415 3.414H4.828c-1.782 0-2.674-2.154-1.414-3.414l5-5A2 2 0 009 10.172V5L8 4z"/></svg>
                          {labels.magicEdit}
                       </button>
                    </div>
                  )}
                </div>

                {/* Hidden Inputs */}
                <input type="file" ref={fileInputRef} onChange={handleFileUpload} className="hidden" accept="image/*,.pdf,.txt,.md,.js,.ts,.tsx,.py,.html,.css,.json" />
                <input 
                  type="file" 
                  ref={folderInputRef} 
                  onChange={handleFolderUpload} 
                  className="hidden" 
                  {...({ webkitdirectory: "", directory: "" } as any)} 
                />

                {/* Main Input Field */}
                <div className="flex-1 relative">
                  <div className={`relative w-full rounded-2xl transition-all duration-300 border ${isLightTheme(settings.theme) ? 'bg-white border-gray-300' : 'bg-arura-dark/95 border-white/10'} ${inputError ? 'animate-shake border-red-500' : 'focus-within:border-arura-cyan focus-within:ring-1 focus-within:ring-arura-cyan'}`}>
                    
                    <div className="relative z-10 flex flex-col">
                      {/* Enhanced Attachment Preview */}
                      {attachment && (
                        <div className="bg-black/40 border-b border-white/10 p-2 flex items-center justify-between">
                         <div className="flex items-center gap-3 overflow-hidden">
                            {attachment.type === 'media' && attachment.mimeType.startsWith('image/') ? (
                               <img src={attachment.previewUrl} alt="Preview" className="w-10 h-10 object-cover rounded border border-white/20" />
                            ) : (
                               <div className="w-10 h-10 flex items-center justify-center bg-white/5 rounded border border-white/10">
                                  {attachment.name.includes('Folder') ? (
                                      <svg className="w-6 h-6 text-yellow-500" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 7v10a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-6l-2-2H5a2 2 0 00-2 2z"/></svg>
                                  ) : (
                                      <svg className="w-6 h-6 text-blue-400" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"/></svg>
                                  )}
                               </div>
                            )}
                            <div className="flex flex-col">
                               <span className="text-xs text-white font-medium truncate max-w-[150px]">{attachment.name}</span>
                               <span className="text-[9px] text-gray-400 uppercase">{attachment.mimeType}</span>
                            </div>
                         </div>
                         <button 
                           onClick={() => setAttachment(null)} 
                           className="p-1.5 hover:bg-red-500/20 text-gray-400 hover:text-red-500 rounded-lg transition-colors"
                         >
                            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12"/></svg>
                         </button>
                      </div>
                    )}

                    <TextareaAutosize
                      ref={inputRef}
                      value={inputValue}
                      onChange={(e) => setInputValue(e.target.value)}
                      onKeyDown={handleKeyDown}
                      placeholder={aruraState === AruraState.LISTENING ? labels.listening : labels.placeholder}
                      className="w-full bg-transparent text-white placeholder-gray-400 px-4 py-3 min-h-[48px] pr-12 outline-none font-sans font-semibold text-base tracking-wide resize-none custom-scrollbar"
                      disabled={aruraState === AruraState.THINKING || isTranslating}
                      autoComplete="off"
                      minRows={1}
                      maxRows={10}
                    />

                    {/* Translate Button inside Input */}
                    <div className="absolute right-2 bottom-1.5">
                       <button
                         onClick={() => setShowTranslateMenu(!showTranslateMenu)}
                         className={`p-2 rounded-full hover:bg-white/10 transition-colors ${isTranslating ? 'animate-pulse text-arura-cyan' : 'text-gray-500 hover:text-arura-cyan'}`}
                         title="Translate Input"
                         disabled={isTranslating}
                       >
                          <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-5 h-5">
                            <path strokeLinecap="round" strokeLinejoin="round" d="M10.5 21l5.25-11.25L21 21m-9-3h7.5M3 5.621a48.474 48.474 0 016-.371m0 0c1.12 0 2.233.038 3.334.114M9 5.25V3m3.334 2.364C11.176 10.658 7.69 15.08 3 17.502m9.334-12.138c.896.061 1.785.147 2.666.257m-4.589 8.495a18.023 18.023 0 01-3.827-5.802" />
                          </svg>
                       </button>

                       {/* Translate Dropdown */}
                       {showTranslateMenu && (
                         <div className="absolute bottom-10 right-0 w-40 bg-black border border-arura-cyan/20 rounded-lg shadow-lg overflow-hidden animate-in fade-in slide-in-from-bottom-2 z-50">
                            <div className="px-3 py-2 text-[10px] text-gray-500 uppercase tracking-widest border-b border-white/10">{labels.translateTo}</div>
                            <div className="max-h-48 overflow-y-auto custom-scrollbar">
                              {['English', 'Khmer', 'Lao', 'Thai', 'Vietnamese', 'Burmese', 'Malay', 'Indonesian', 'Chinese', 'Japanese', 'Korean', 'French', 'Spanish', 'German', 'Russian', 'Hindi', 'Arabic'].map(lang => (
                                <button
                                  key={lang}
                                  onClick={() => handleTranslateInput(lang)}
                                  className="w-full text-left px-3 py-2 text-xs text-gray-300 hover:bg-arura-cyan/10 hover:text-white transition-colors"
                                >
                                  {lang}
                                </button>
                              ))}
                            </div>
                         </div>
                       )}
                    </div>
                    </div> {/* Close relative z-10 */}
                  </div>
                </div>

                {/* Send Button */}
                <button
                  onClick={() => handleSendMessage()}
                  disabled={aruraState === AruraState.THINKING || (!inputValue.trim() && !attachment) || isTranslating}
                  className={`flex-shrink-0 w-12 h-12 rounded-full flex items-center justify-center transition-all duration-300 ${
                    aruraState === AruraState.THINKING || isTranslating
                    ? 'bg-purple-600/20 cursor-wait'
                    : 'bg-arura-cyan/10 border border-arura-cyan text-arura-cyan hover:bg-arura-cyan hover:text-black hover:shadow-[0_0_20px_rgba(0,243,255,0.4)]'
                  }`}
                >
                  {aruraState === AruraState.THINKING || isTranslating ? (
                    <div className="w-5 h-5 border-2 border-purple-500 border-t-transparent rounded-full animate-spin" />
                  ) : (
                    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-6 h-6 pl-0.5">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M6 12L3.269 3.126A59.768 59.768 0 0121.485 12 59.77 59.77 0 013.27 20.876L5.999 12zm0 0h7.5" />
                    </svg>
                  )}
                </button>
              </div>
              
              <div className="text-center mt-3 opacity-30">
                <p className="text-[9px] uppercase tracking-[0.3em] font-display">
                  Secure Channel // ARURA v2.5
                </p>
              </div>
            </footer>
          </div>
        )}
      </div>
    </div>
  );
};

export default App;