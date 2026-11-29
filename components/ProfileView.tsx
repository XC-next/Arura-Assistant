import React, { useState, useRef, useEffect } from 'react';
import { AruraOrb } from './AruraOrb';
import {
  AruraState,
  AppSettings,
  ChatSession,
  TelegramUser,
  UserProjectRecord,
} from '../types';
import {
  collection,
  doc,
  onSnapshot,
  query,
  orderBy,
  deleteDoc,
  setDoc,
  serverTimestamp,
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from '../firebase';

interface SavedImageItem {
  id: string;
  url: string;
  prompt: string;
  model: string;
  aspectRatio?: string;
  createdAt?: number;
}

interface ProfileViewProps {
  userEmail: string;
  settings: AppSettings;
  onUpdateSettings: (settings: AppSettings) => void;
  onLogout: () => void;
  onBack: () => void;
  onOpenSettings?: () => void;
  sessions?: ChatSession[];
  onSelectSession?: (id: string) => void;
  onDeleteSession?: (id: string) => void;
  onDeleteAllSessions?: () => void;
  telegramUser?: TelegramUser | null;
  telegramVerified?: boolean;
  isAdmin?: boolean;
  onOpenAdminPanel?: () => void;
}

type ProfileTab = 'profile' | 'images' | 'history' | 'projects';

export const ProfileView: React.FC<ProfileViewProps> = ({
  userEmail,
  settings,
  onUpdateSettings,
  onLogout,
  onBack,
  onOpenSettings,
  sessions = [],
  onSelectSession,
  onDeleteSession,
  onDeleteAllSessions,
  telegramUser,
  telegramVerified = false,
  isAdmin = false,
  onOpenAdminPanel,
}) => {
  const [activeTab, setActiveTab] = useState<ProfileTab>('profile');
  const [displayName, setDisplayName] = useState(settings.userName);
  const [bio, setBio] = useState(settings.userBio);
  const [isEditing, setIsEditing] = useState(false);
  const [savedImages, setSavedImages] = useState<SavedImageItem[]>([]);
  const [projects, setProjects] = useState<UserProjectRecord[]>([]);
  const [newProjectName, setNewProjectName] = useState('');
  const [editingProjectId, setEditingProjectId] = useState<string | null>(null);
  const [editingProjectName, setEditingProjectName] = useState('');
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const isKh = settings.language === 'Khmer';

  useEffect(() => {
    setDisplayName(settings.userName);
    setBio(settings.userBio);
  }, [settings.userName, settings.userBio]);

  // ទាញយករូបភាព និងគម្រោងពិតពី Firestore
  useEffect(() => {
    const uid = auth.currentUser?.uid;
    if (!uid) {
      try {
        const localImgs = JSON.parse(localStorage.getItem('arura_generated_images') || '[]');
        if (Array.isArray(localImgs)) setSavedImages(localImgs);
      } catch {
        setSavedImages([]);
      }
      try {
        const localProjects = JSON.parse(localStorage.getItem('arura_projects') || '[]');
        if (Array.isArray(localProjects)) setProjects(localProjects);
      } catch {
        setProjects([]);
      }
      return;
    }

    const imgPath = `users/${uid}/generated_images`;
    const unsubImages = onSnapshot(
      query(collection(db, imgPath), orderBy('createdAt', 'desc')),
      (snap) => {
        const items: SavedImageItem[] = snap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            url: data.url,
            prompt: data.prompt || '',
            model: data.model || 'Gemini',
            aspectRatio: data.aspectRatio,
            createdAt: data.createdAt?.toMillis?.() || Date.now(),
          };
        });
        setSavedImages(items);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, imgPath)
    );

    const projPath = `users/${uid}/projects`;
    const unsubProjects = onSnapshot(
      query(collection(db, projPath), orderBy('updatedAt', 'desc')),
      (snap) => {
        const items: UserProjectRecord[] = snap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            projectName: data.projectName || 'Untitled Project',
            files: Array.isArray(data.files) ? data.files : [],
            updatedAt: data.updatedAt,
          };
        });
        setProjects(items);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, projPath)
    );

    return () => {
      unsubImages();
      unsubProjects();
    };
  }, [auth.currentUser?.uid]);

  const showToast = (msg: string) => {
    setStatusMessage(msg);
    setTimeout(() => setStatusMessage(null), 2500);
  };

  const handleSave = () => {
    onUpdateSettings({
      ...settings,
      userName: displayName.trim() || settings.userName,
      userBio: bio.trim(),
    });
    setIsEditing(false);
    showToast(isKh ? 'បានរក្សាទុកប្រវត្តិរូបរួចរាល់' : 'Profile updated');
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        onUpdateSettings({
          ...settings,
          userPhoto: reader.result as string,
        });
        showToast(isKh ? 'បានផ្លាស់ប្តូររូបភាពគណនី' : 'Avatar updated');
      };
      reader.readAsDataURL(file);
    }
  };

  const handleDeleteGeneratedImage = async (imageId: string) => {
    const uid = auth.currentUser?.uid;
    if (!uid) {
      const updated = savedImages.filter((img) => img.id !== imageId);
      setSavedImages(updated);
      localStorage.setItem('arura_generated_images', JSON.stringify(updated));
      return;
    }
    const path = `users/${uid}/generated_images/${imageId}`;
    try {
      await deleteDoc(doc(db, 'users', uid, 'generated_images', imageId));
      showToast(isKh ? 'បានលុបរូបភាព' : 'Image deleted');
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, path);
    }
  };

  const handleClearAllImages = async () => {
    const uid = auth.currentUser?.uid;
    if (!uid) {
      setSavedImages([]);
      localStorage.removeItem('arura_generated_images');
      return;
    }
    try {
      await Promise.all(
        savedImages.map((img) => deleteDoc(doc(db, 'users', uid, 'generated_images', img.id)))
      );
      showToast(isKh ? 'បានលុបរូបភាពទាំងអស់' : 'All images cleared');
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `users/${uid}/generated_images`);
    }
  };

  const handleCreateProject = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newProjectName.trim().slice(0, 100);
    if (!trimmed) return;
    const projectId = `proj_${Date.now()}`;
    const uid = auth.currentUser?.uid;

    if (!uid) {
      const next: UserProjectRecord = {
        id: projectId,
        projectName: trimmed,
        files: [{ name: 'index.html', language: 'html', content: '<h1>Hello ARURA</h1>' }],
        updatedAt: Date.now(),
      };
      const updated = [next, ...projects];
      setProjects(updated);
      localStorage.setItem('arura_projects', JSON.stringify(updated));
      setNewProjectName('');
      return;
    }

    const path = `users/${uid}/projects/${projectId}`;
    try {
      await setDoc(doc(db, 'users', uid, 'projects', projectId), {
        projectName: trimmed,
        files: [{ name: 'index.html', language: 'html', content: '<h1>Hello ARURA</h1>' }],
        updatedAt: serverTimestamp(),
      });
      setNewProjectName('');
      showToast(isKh ? 'បានបង្កើតគម្រោងថ្មី' : 'Project created');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, path);
    }
  };

  const handleRenameProject = async (project: UserProjectRecord) => {
    const trimmed = editingProjectName.trim().slice(0, 100);
    if (!trimmed) return;
    const uid = auth.currentUser?.uid;
    if (!uid) {
      const updated = projects.map((p) =>
        p.id === project.id ? { ...p, projectName: trimmed } : p
      );
      setProjects(updated);
      localStorage.setItem('arura_projects', JSON.stringify(updated));
      setEditingProjectId(null);
      return;
    }

    const path = `users/${uid}/projects/${project.id}`;
    try {
      await setDoc(
        doc(db, 'users', uid, 'projects', project.id),
        {
          projectName: trimmed,
          files: project.files || [],
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
      setEditingProjectId(null);
      showToast(isKh ? 'បានកែឈ្មោះគម្រោង' : 'Project renamed');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
  };

  const handleDeleteProject = async (projectId: string) => {
    const uid = auth.currentUser?.uid;
    if (!uid) {
      const updated = projects.filter((p) => p.id !== projectId);
      setProjects(updated);
      localStorage.setItem('arura_projects', JSON.stringify(updated));
      return;
    }
    const path = `users/${uid}/projects/${projectId}`;
    try {
      await deleteDoc(doc(db, 'users', uid, 'projects', projectId));
      showToast(isKh ? 'បានលុបគម្រោង' : 'Project deleted');
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, path);
    }
  };

  const stats = [
    { label: isKh ? 'ការជជែក' : 'Chat Sessions', value: String(sessions.length) },
    { label: isKh ? 'រូបភាពរក្សាទុក' : 'Saved Images', value: String(savedImages.length) },
    { label: isKh ? 'គម្រោង' : 'Projects', value: String(projects.length) },
    {
      label: 'Telegram',
      value: telegramVerified ? (telegramUser?.username ? `@${telegramUser.username}` : 'Verified') : isKh ? 'មិនទាន់ភ្ជាប់' : 'Not Linked',
    },
  ];

  return (
    <div className="flex-1 flex flex-col bg-[#02040a] text-white overflow-y-auto custom-scrollbar">
      {/* Header */}
      <header className="p-4 md:p-6 flex items-center justify-between border-b border-arura-cyan/10 bg-black/20 backdrop-blur-md sticky top-0 z-20">
        <button
          onClick={onBack}
          className="flex items-center gap-2 text-arura-cyan hover:opacity-80 transition-opacity font-display text-sm tracking-widest"
        >
          <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-5 h-5">
            <path strokeLinecap="round" strokeLinejoin="round" d="M10.5 19.5L3 12m0 0l7.5-7.5M3 12h18" />
          </svg>
          {isKh ? 'ត្រឡប់ក្រោយ' : 'BACK'}
        </button>
        <h1 className="font-display text-base md:text-xl tracking-[0.2em] text-white">
          {isKh ? 'គណនីអ្នកប្រើប្រាស់' : 'USER ACCOUNT'}
        </h1>
        <div className="flex items-center gap-2">
          {isAdmin && onOpenAdminPanel && (
            <button
              onClick={onOpenAdminPanel}
              className="px-3 py-1.5 rounded-lg bg-purple-500/20 border border-purple-400/40 text-purple-300 text-[10px] font-display tracking-wider hover:bg-purple-500/30 transition-colors"
            >
              ADMIN PANEL
            </button>
          )}
        </div>
      </header>

      <main className="max-w-5xl mx-auto w-full p-4 md:p-8 space-y-6">
        {statusMessage && (
          <div className="p-3 rounded-xl bg-arura-cyan/10 border border-arura-cyan/30 text-arura-cyan text-xs font-sans">
            {statusMessage}
          </div>
        )}

        {/* Profile Card */}
        <div className="relative group">
          <div className="absolute -inset-1 bg-gradient-to-r from-arura-cyan to-purple-600 rounded-3xl blur opacity-20 group-hover:opacity-35 transition duration-500" />
          <div className="relative bg-white/5 backdrop-blur-xl border border-white/20 rounded-3xl p-6 md:p-10 overflow-hidden shadow-[0_8px_32px_0_rgba(0,0,0,0.8)]">
            <div className="flex flex-col md:flex-row items-center gap-6 md:gap-10 relative z-10">
              {/* Avatar Section */}
              <div className="relative group/avatar">
                <div className="w-32 h-32 md:w-36 md:h-36 rounded-full border-2 border-arura-cyan/30 flex items-center justify-center bg-black shadow-[0_0_30px_rgba(0,243,255,0.1)] overflow-hidden relative">
                  {settings.userPhoto ? (
                    <img
                      src={settings.userPhoto}
                      alt="Profile"
                      className="w-full h-full object-cover"
                      referrerPolicy="no-referrer"
                    />
                  ) : (
                    <AruraOrb state={AruraState.IDLE} avatarId={settings.avatarId} />
                  )}

                  <button
                    onClick={() => fileInputRef.current?.click()}
                    className="absolute inset-0 bg-black/60 flex flex-col items-center justify-center opacity-0 group-hover/avatar:opacity-100 transition-opacity"
                  >
                    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-6 h-6 text-arura-cyan mb-1">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M6.827 6.175A2.31 2.31 0 015.186 7.23c-.38.054-.757.112-1.134.175C2.999 7.58 2.25 8.507 2.25 9.574V18a2.25 2.25 0 002.25 2.25h15a2.25 2.25 0 002.25-2.25V9.574c0-1.067-.75-1.994-1.802-2.169a47.865 47.865 0 00-1.134-.175 2.31 2.31 0 01-1.64-1.055l-.822-1.316a2.192 2.192 0 00-1.736-1.039 48.774 48.774 0 00-5.232 0 2.192 2.192 0 00-1.736 1.039l-.821 1.316z" />
                      <path strokeLinecap="round" strokeLinejoin="round" d="M16.5 12.75a4.5 4.5 0 11-9 0 4.5 4.5 0 019 0z" />
                    </svg>
                    <span className="text-[10px] font-display tracking-widest text-white">
                      {isKh ? 'ប្តូររូប' : 'AVATAR'}
                    </span>
                  </button>
                  <input
                    type="file"
                    ref={fileInputRef}
                    onChange={handleImageUpload}
                    accept="image/*"
                    className="hidden"
                  />
                </div>
                <div className="absolute -bottom-2 -right-2 bg-arura-cyan text-black text-[10px] font-bold px-3 py-1 rounded-full shadow-[0_0_10px_rgba(0,243,255,0.5)] uppercase">
                  {isAdmin ? 'ADMIN' : telegramVerified ? 'TG VERIFIED' : 'MEMBER'}
                </div>
              </div>

              {/* Info Section */}
              <div className="flex-1 text-center md:text-left w-full">
                {isEditing ? (
                  <div className="space-y-3">
                    <input
                      type="text"
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                      className="w-full bg-black/50 border border-arura-cyan/30 rounded-lg p-3 text-xl font-display text-white focus:border-arura-cyan outline-none"
                      placeholder={isKh ? 'ឈ្មោះអ្នកប្រើ' : 'Username'}
                    />
                    <textarea
                      value={bio}
                      onChange={(e) => setBio(e.target.value)}
                      className="w-full bg-black/50 border border-arura-cyan/30 rounded-lg p-3 text-gray-300 text-sm focus:border-arura-cyan outline-none resize-none"
                      placeholder={isKh ? 'ជីវប្រវត្តិសង្ខេប' : 'Bio'}
                    />
                    <div className="flex flex-wrap gap-2">
                      <button
                        onClick={handleSave}
                        className="bg-arura-cyan text-black px-5 py-2 rounded-lg font-display text-xs tracking-widest hover:bg-white transition-colors"
                      >
                        {isKh ? 'រក្សាទុក' : 'SAVE CHANGES'}
                      </button>
                      <button
                        onClick={() => setIsEditing(false)}
                        className="border border-white/20 text-gray-300 px-4 py-2 rounded-lg text-xs"
                      >
                        {isKh ? 'បោះបង់' : 'CANCEL'}
                      </button>
                    </div>
                  </div>
                ) : (
                  <>
                    <h2 className="text-3xl md:text-4xl font-display font-bold text-white mb-1 tracking-tight">
                      {settings.userName}
                    </h2>
                    <p className="text-arura-cyan font-mono text-xs md:text-sm mb-2 tracking-wider opacity-90">
                      {userEmail}
                      {telegramVerified && telegramUser?.username
                        ? ` • @${telegramUser.username}`
                        : ''}
                    </p>
                    <p className="text-gray-400 text-sm md:text-base mb-5 max-w-xl">
                      {settings.userBio}
                    </p>
                    <div className="flex flex-wrap justify-center md:justify-start gap-2.5">
                      <button
                        onClick={() => setIsEditing(true)}
                        className="text-xs font-display tracking-wider text-gray-200 hover:text-arura-cyan transition-colors border border-white/15 hover:border-arura-cyan/50 px-4 py-2 rounded-full"
                      >
                        {isKh ? 'កែប្រែគណនី' : 'EDIT PROFILE'}
                      </button>
                      {onOpenSettings && (
                        <button
                          onClick={onOpenSettings}
                          className="text-xs font-display tracking-wider text-arura-cyan border border-arura-cyan/30 hover:bg-arura-cyan/10 px-4 py-2 rounded-full transition-colors"
                        >
                          {isKh ? 'ការកំណត់គណនី' : 'ACCOUNT SETTINGS'}
                        </button>
                      )}
                      <button
                        onClick={onLogout}
                        className="text-xs font-display tracking-wider text-red-400 hover:text-red-300 transition-colors border border-red-500/25 hover:border-red-500/60 px-4 py-2 rounded-full"
                      >
                        {isKh ? 'ចាកចេញ' : 'LOGOUT'}
                      </button>
                    </div>
                  </>
                )}
              </div>
            </div>

            {/* Real Stats Grid */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mt-8 pt-6 border-t border-white/10 relative z-10">
              {stats.map((stat, i) => (
                <div key={i} className="text-center md:text-left">
                  <div className="text-[10px] text-gray-500 uppercase tracking-[0.15em] mb-1 font-mono">
                    {stat.label}
                  </div>
                  <div className="text-lg font-display text-white tracking-wider truncate">
                    {stat.value}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* User Data Management Navigation Tabs */}
        <div className="flex flex-wrap gap-2 border-b border-white/10 pb-3">
          {[
            { id: 'profile' as ProfileTab, label: isKh ? 'ព័ត៌មាន & ការកំណត់' : 'Profile & Settings' },
            { id: 'images' as ProfileTab, label: `${isKh ? 'រូបភាពដែលបានបង្កើត' : 'Generated Images'} (${savedImages.length})` },
            { id: 'history' as ProfileTab, label: `${isKh ? 'ប្រវត្តិជជែក' : 'Chat History'} (${sessions.length})` },
            { id: 'projects' as ProfileTab, label: `${isKh ? 'គ្រប់គ្រងគម្រោង' : 'Manage Projects'} (${projects.length})` },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`px-4 py-2 rounded-xl text-xs font-display tracking-wider transition-all ${
                activeTab === tab.id
                  ? 'bg-arura-cyan text-black font-bold'
                  : 'bg-white/5 text-gray-400 hover:text-white border border-white/10'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Tab 1: Account Details & Quick Settings */}
        {activeTab === 'profile' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="p-5 rounded-2xl bg-white/[0.03] border border-white/10 space-y-3">
              <h3 className="text-xs font-display text-arura-cyan uppercase tracking-widest">
                {isKh ? 'អត្តសញ្ញាណគណនី' : 'Account Identity'}
              </h3>
              <div className="text-xs space-y-2 text-gray-300">
                <div className="flex justify-between">
                  <span className="text-gray-500">{isKh ? 'ឈ្មោះគណនី' : 'Username'}:</span>
                  <span>{settings.userName}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-500">{isKh ? 'អ៊ីមែល' : 'Email'}:</span>
                  <span>{userEmail}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-500">Telegram Auth:</span>
                  <span className={telegramVerified ? 'text-green-400' : 'text-gray-400'}>
                    {telegramVerified
                      ? `Verified (@${telegramUser?.username || telegramUser?.id})`
                      : isKh
                        ? 'មិនទាន់ផ្ទៀងផ្ទាត់'
                        : 'Not Verified'}
                  </span>
                </div>
              </div>
            </div>

            <div className="p-5 rounded-2xl bg-white/[0.03] border border-white/10 space-y-3">
              <h3 className="text-xs font-display text-arura-cyan uppercase tracking-widest">
                {isKh ? 'ការកំណត់រហ័ស' : 'Account Preferences'}
              </h3>
              <div className="text-xs space-y-2 text-gray-300">
                <div className="flex justify-between">
                  <span className="text-gray-500">{isKh ? 'ភាសា' : 'Language'}:</span>
                  <span>{settings.language}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-500">AI Model:</span>
                  <span>{settings.model}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-500">{isKh ? 'ស្បែកកម្មវិធី' : 'Theme'}:</span>
                  <span>{settings.theme}</span>
                </div>
              </div>
              {onOpenSettings && (
                <button
                  onClick={onOpenSettings}
                  className="mt-2 w-full py-2 rounded-lg bg-arura-cyan/10 border border-arura-cyan/30 text-arura-cyan text-xs hover:bg-arura-cyan/20 transition-colors"
                >
                  {isKh ? 'បើកការកំណត់ពេញលេញ' : 'Open Full Account Settings'}
                </button>
              )}
            </div>
          </div>
        )}

        {/* Tab 2: Save Generated Images */}
        {activeTab === 'images' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-display text-arura-cyan uppercase tracking-widest">
                {isKh ? 'រូបភាពដែលបានរក្សាទុក' : 'Saved Generated Images'}
              </h3>
              {savedImages.length > 0 && (
                <button
                  onClick={handleClearAllImages}
                  className="px-3 py-1.5 rounded-lg bg-red-500/10 border border-red-500/30 text-red-400 text-xs hover:bg-red-500 hover:text-white transition-colors"
                >
                  {isKh ? 'លុបរូបភាពទាំងអស់' : 'Delete All Images'}
                </button>
              )}
            </div>
            {savedImages.length === 0 ? (
              <div className="p-8 text-center rounded-2xl bg-white/[0.02] border border-white/10 text-gray-500 text-sm">
                {isKh ? 'មិនទាន់មានរូបភាពដែលបានរក្សាទុកទេ។' : 'No generated images saved yet.'}
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {savedImages.map((img) => (
                  <div key={img.id} className="rounded-2xl overflow-hidden bg-white/[0.03] border border-white/10 flex flex-col">
                    <img src={img.url} alt={img.prompt} className="w-full h-44 object-cover bg-black" />
                    <div className="p-3 space-y-2 flex-1 flex flex-col justify-between">
                      <p className="text-xs text-gray-300 line-clamp-2">{img.prompt}</p>
                      <div className="flex items-center justify-between pt-2 border-t border-white/5">
                        <span className="text-[10px] text-gray-500">{img.model}</span>
                        <div className="flex gap-2">
                          <a
                            href={img.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            download={`arura-${img.id}.png`}
                            className="text-[11px] text-arura-cyan hover:underline"
                          >
                            {isKh ? 'ទាញយក' : 'Save'}
                          </a>
                          <button
                            onClick={() => handleDeleteGeneratedImage(img.id)}
                            className="text-[11px] text-red-400 hover:text-red-300"
                          >
                            {isKh ? 'លុប' : 'Delete'}
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Tab 3: Save & Delete Chat History */}
        {activeTab === 'history' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-display text-arura-cyan uppercase tracking-widest">
                {isKh ? 'ប្រវត្តិសន្ទនាដែលបានរក្សាទុក' : 'Saved Chat History'}
              </h3>
              {sessions.length > 0 && onDeleteAllSessions && (
                <button
                  onClick={onDeleteAllSessions}
                  className="px-3 py-1.5 rounded-lg bg-red-500/10 border border-red-500/30 text-red-400 text-xs hover:bg-red-500 hover:text-white transition-colors"
                >
                  {isKh ? 'លុបប្រវត្តិទាំងអស់' : 'Delete All History'}
                </button>
              )}
            </div>
            {sessions.length === 0 ? (
              <div className="p-8 text-center rounded-2xl bg-white/[0.02] border border-white/10 text-gray-500 text-sm">
                {isKh ? 'មិនមានប្រវត្តិជជែកទេ។' : 'No saved chat sessions.'}
              </div>
            ) : (
              <div className="space-y-2.5">
                {sessions.map((session) => (
                  <div
                    key={session.id}
                    className="p-4 rounded-xl bg-white/[0.03] border border-white/10 flex items-center justify-between gap-4"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="text-sm font-semibold text-white truncate">
                        {session.title || (isKh ? 'សម័យគ្មានចំណងជើង' : 'Untitled Session')}
                      </div>
                      <div className="text-xs text-gray-500 truncate">
                        {(session as any).lastMessage || `${session.messages?.length || 0} messages`}
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      {onSelectSession && (
                        <button
                          onClick={() => onSelectSession(session.id)}
                          className="px-3 py-1.5 rounded-lg bg-arura-cyan/10 text-arura-cyan text-xs hover:bg-arura-cyan/20"
                        >
                          {isKh ? 'បើក' : 'Open'}
                        </button>
                      )}
                      {onDeleteSession && (
                        <button
                          onClick={() => onDeleteSession(session.id)}
                          className="px-3 py-1.5 rounded-lg bg-red-500/10 text-red-400 text-xs hover:bg-red-500/20"
                        >
                          {isKh ? 'លុប' : 'Delete'}
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Tab 4: Manage Projects */}
        {activeTab === 'projects' && (
          <div className="space-y-4">
            <form onSubmit={handleCreateProject} className="flex gap-2">
              <input
                type="text"
                value={newProjectName}
                onChange={(e) => setNewProjectName(e.target.value)}
                placeholder={isKh ? 'ឈ្មោះគម្រោងថ្មី...' : 'New project name...'}
                className="flex-1 bg-white/5 border border-white/10 rounded-xl px-4 py-2.5 text-sm text-white outline-none focus:border-arura-cyan"
              />
              <button
                type="submit"
                className="px-4 py-2.5 rounded-xl bg-arura-cyan text-black font-bold text-xs uppercase tracking-wider hover:bg-white transition-colors"
              >
                {isKh ? 'បង្កើតគម្រោង' : 'Create Project'}
              </button>
            </form>

            {projects.length === 0 ? (
              <div className="p-8 text-center rounded-2xl bg-white/[0.02] border border-white/10 text-gray-500 text-sm">
                {isKh ? 'មិនទាន់មានគម្រោងទេ។' : 'No projects yet.'}
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {projects.map((proj) => (
                  <div
                    key={proj.id}
                    className="p-4 rounded-xl bg-white/[0.03] border border-white/10 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0 flex-1">
                      {editingProjectId === proj.id ? (
                        <div className="flex gap-2">
                          <input
                            type="text"
                            value={editingProjectName}
                            onChange={(e) => setEditingProjectName(e.target.value)}
                            className="flex-1 bg-black/50 border border-arura-cyan/40 rounded-lg px-2.5 py-1 text-xs text-white outline-none"
                          />
                          <button
                            onClick={() => handleRenameProject(proj)}
                            className="text-xs text-arura-cyan font-semibold"
                          >
                            {isKh ? 'រក្សាទុក' : 'Save'}
                          </button>
                        </div>
                      ) : (
                        <>
                          <div className="text-sm font-semibold text-white truncate">
                            {proj.projectName}
                          </div>
                          <div className="text-[11px] text-gray-500">
                            {proj.files?.length || 0} {isKh ? 'ឯកសារ' : 'files'}
                          </div>
                        </>
                      )}
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        onClick={() => {
                          setEditingProjectId(proj.id);
                          setEditingProjectName(proj.projectName);
                        }}
                        className="px-2.5 py-1 rounded bg-white/5 text-gray-300 text-xs hover:text-arura-cyan"
                      >
                        {isKh ? 'កែឈ្មោះ' : 'Rename'}
                      </button>
                      <button
                        onClick={() => handleDeleteProject(proj.id)}
                        className="px-2.5 py-1 rounded bg-red-500/10 text-red-400 text-xs hover:bg-red-500/20"
                      >
                        {isKh ? 'លុប' : 'Delete'}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
};
