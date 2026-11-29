import React, { useState, useEffect } from 'react';
import {
  AppSettings,
  UserAccountRecord,
  AdminAIModel,
  AdminAPIProvider,
  AdminCredentialMeta,
  AdminSubscriptionPlan,
  AdminPaymentRecord,
  GenerationLogRecord,
  AdminGlobalSettings,
} from '../types';
import {
  collection,
  doc,
  onSnapshot,
  setDoc,
  deleteDoc,
  serverTimestamp,
  query,
  orderBy,
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from '../firebase';

type AdminSection =
  | 'overview'
  | 'users'
  | 'models'
  | 'providers'
  | 'keys'
  | 'generations'
  | 'subscriptions'
  | 'payments'
  | 'reports'
  | 'settings';

interface AdminPanelViewProps {
  settings: AppSettings;
  onBack: () => void;
}

interface SystemStatusPayload {
  isAdmin: boolean;
  geminiConfigured: boolean;
  telegramConfigured: boolean;
  telegramBotUrl: string;
  uptimeSec: number;
  nodeVersion: string;
  environment: string;
}

export const AdminPanelView: React.FC<AdminPanelViewProps> = ({ settings, onBack }) => {
  const [section, setSection] = useState<AdminSection>('overview');
  const [serverVerified, setServerVerified] = useState<boolean | null>(null);
  const [systemStatus, setSystemStatus] = useState<SystemStatusPayload | null>(null);
  const [users, setUsers] = useState<UserAccountRecord[]>([]);
  const [models, setModels] = useState<AdminAIModel[]>([]);
  const [providers, setProviders] = useState<AdminAPIProvider[]>([]);
  const [credentials, setCredentials] = useState<AdminCredentialMeta[]>([]);
  const [generations, setGenerations] = useState<GenerationLogRecord[]>([]);
  const [subscriptions, setSubscriptions] = useState<AdminSubscriptionPlan[]>([]);
  const [payments, setPayments] = useState<AdminPaymentRecord[]>([]);
  const [feedbacks, setFeedbacks] = useState<{ id: string; text: string; userEmail?: string }[]>([]);
  const [globalSettings, setGlobalSettings] = useState<AdminGlobalSettings>({
    maintenanceMode: false,
    allowRegistration: true,
    defaultModel: 'gemini-3.5-flash',
    telegramMiniAppEnabled: true,
    defaultLanguage: 'Khmer',
  });
  const [userSearch, setUserSearch] = useState('');
  const [toast, setToast] = useState<string | null>(null);

  // Form States
  const [newModel, setNewModel] = useState({
    name: '',
    modelId: '',
    provider: 'Google Gemini',
    tier: 'free' as 'free' | 'pro' | 'enterprise',
    maxTokens: 8192,
  });
  const [newProvider, setNewProvider] = useState({
    name: '',
    baseUrl: 'https://generativelanguage.googleapis.com',
    rateLimitRpm: 60,
  });
  const [newCred, setNewCred] = useState({
    label: '',
    providerName: 'Google Gemini',
    envVarName: 'GEMINI_API_KEY',
    maskedHint: 'env:****',
  });
  const [newPlan, setNewPlan] = useState({
    name: '',
    priceUsd: 9,
    monthlyCredits: 1000,
    features: 'Unlimited chat, priority Gemini models',
  });

  const isKh = settings.language === 'Khmer';

  const notify = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2600);
  };

  // Verify admin token server-side
  useEffect(() => {
    const verify = async () => {
      try {
        const token = await auth.currentUser?.getIdToken();
        if (!token) {
          setServerVerified(false);
          return;
        }
        const res = await fetch('/api/admin/system-status', {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!res.ok) {
          setServerVerified(false);
          return;
        }
        const data = (await res.json()) as SystemStatusPayload;
        setServerVerified(Boolean(data.isAdmin));
        setSystemStatus(data);
      } catch {
        setServerVerified(false);
      }
    };
    void verify();
  }, []);

  // Subscribe to Admin Firestore Collections
  useEffect(() => {
    if (!auth.currentUser) return;

    const unsubs: (() => void)[] = [];

    unsubs.push(
      onSnapshot(
        collection(db, 'user_accounts'),
        (snap) => setUsers(snap.docs.map((d) => ({ id: d.id, ...(d.data() as any) }))),
        (err) => handleFirestoreError(err, OperationType.LIST, 'user_accounts')
      )
    );
    unsubs.push(
      onSnapshot(
        collection(db, 'admin_ai_models'),
        (snap) => setModels(snap.docs.map((d) => ({ id: d.id, ...(d.data() as any) }))),
        (err) => handleFirestoreError(err, OperationType.LIST, 'admin_ai_models')
      )
    );
    unsubs.push(
      onSnapshot(
        collection(db, 'admin_api_providers'),
        (snap) => setProviders(snap.docs.map((d) => ({ id: d.id, ...(d.data() as any) }))),
        (err) => handleFirestoreError(err, OperationType.LIST, 'admin_api_providers')
      )
    );
    unsubs.push(
      onSnapshot(
        collection(db, 'admin_credentials'),
        (snap) => setCredentials(snap.docs.map((d) => ({ id: d.id, ...(d.data() as any) }))),
        (err) => handleFirestoreError(err, OperationType.LIST, 'admin_credentials')
      )
    );
    unsubs.push(
      onSnapshot(
        query(collection(db, 'generation_logs'), orderBy('createdAt', 'desc')),
        (snap) => setGenerations(snap.docs.map((d) => ({ id: d.id, ...(d.data() as any) }))),
        (err) => handleFirestoreError(err, OperationType.LIST, 'generation_logs')
      )
    );
    unsubs.push(
      onSnapshot(
        collection(db, 'admin_subscriptions'),
        (snap) => setSubscriptions(snap.docs.map((d) => ({ id: d.id, ...(d.data() as any) }))),
        (err) => handleFirestoreError(err, OperationType.LIST, 'admin_subscriptions')
      )
    );
    unsubs.push(
      onSnapshot(
        query(collection(db, 'admin_payments'), orderBy('createdAt', 'desc')),
        (snap) => setPayments(snap.docs.map((d) => ({ id: d.id, ...(d.data() as any) }))),
        (err) => handleFirestoreError(err, OperationType.LIST, 'admin_payments')
      )
    );
    unsubs.push(
      onSnapshot(
        collection(db, 'feedbacks'),
        (snap) => setFeedbacks(snap.docs.map((d) => ({ id: d.id, ...(d.data() as any) }))),
        (err) => handleFirestoreError(err, OperationType.LIST, 'feedbacks')
      )
    );
    unsubs.push(
      onSnapshot(
        doc(db, 'admin_settings', 'global'),
        (snap) => {
          if (snap.exists()) {
            setGlobalSettings(snap.data() as AdminGlobalSettings);
          }
        },
        (err) => handleFirestoreError(err, OperationType.GET, 'admin_settings/global')
      )
    );

    return () => unsubs.forEach((u) => u());
  }, []);

  const navItems: { id: AdminSection; kh: string; en: string }[] = [
    { id: 'overview', kh: 'ស្ថិតិប្រព័ន្ធ', en: 'Overview' },
    { id: 'users', kh: 'គ្រប់គ្រងអ្នកប្រើប្រាស់', en: 'Users' },
    { id: 'models', kh: 'គ្រប់គ្រង AI Models', en: 'AI Models' },
    { id: 'providers', kh: 'គ្រប់គ្រង API Providers', en: 'API Providers' },
    { id: 'keys', kh: 'គ្រប់គ្រង Credentials', en: 'API Keys' },
    { id: 'generations', kh: 'ត្រួតពិនិត្យការបង្កើត', en: 'Generations' },
    { id: 'subscriptions', kh: 'គ្រប់គ្រងគម្រោងសមាជិក', en: 'Subscriptions' },
    { id: 'payments', kh: 'គ្រប់គ្រងការទូទាត់', en: 'Payments' },
    { id: 'reports', kh: 'របាយការណ៍ប្រើប្រាស់', en: 'Reports' },
    { id: 'settings', kh: 'កំណត់រចនាសម្ព័ន្ធ', en: 'Settings' },
  ];

  const handleToggleUserStatus = async (u: UserAccountRecord) => {
    const nextStatus = u.status === 'active' ? 'suspended' : 'active';
    try {
      await setDoc(
        doc(db, 'user_accounts', u.id),
        { ...u, status: nextStatus, updatedAt: serverTimestamp() },
        { merge: true }
      );
      notify(`${u.displayName}: ${nextStatus}`);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `user_accounts/${u.id}`);
    }
  };

  const handleToggleUserRole = async (u: UserAccountRecord) => {
    const nextRole = u.role === 'admin' ? 'user' : 'admin';
    try {
      await setDoc(
        doc(db, 'user_accounts', u.id),
        { ...u, role: nextRole, updatedAt: serverTimestamp() },
        { merge: true }
      );
      if (nextRole === 'admin') {
        await setDoc(doc(db, 'admins', u.uid), {
          email: u.email || '',
          grantedBy: auth.currentUser?.uid || 'admin',
          createdAt: serverTimestamp(),
        });
      } else {
        await deleteDoc(doc(db, 'admins', u.uid));
      }
      notify(`${u.displayName} role -> ${nextRole}`);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `user_accounts/${u.id}`);
    }
  };

  const handleAddModel = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newModel.name.trim() || !newModel.modelId.trim()) return;
    const id = `model_${Date.now()}`;
    try {
      await setDoc(doc(db, 'admin_ai_models', id), {
        name: newModel.name.trim(),
        modelId: newModel.modelId.trim(),
        provider: newModel.provider.trim(),
        tier: newModel.tier,
        maxTokens: Number(newModel.maxTokens) || 8192,
        enabled: true,
        updatedAt: serverTimestamp(),
      });
      setNewModel({ name: '', modelId: '', provider: 'Google Gemini', tier: 'free', maxTokens: 8192 });
      notify(isKh ? 'បានបន្ថែម AI Model' : 'AI Model added');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `admin_ai_models/${id}`);
    }
  };

  const handleToggleModel = async (m: AdminAIModel) => {
    try {
      await setDoc(
        doc(db, 'admin_ai_models', m.id),
        {
          name: m.name,
          modelId: m.modelId,
          provider: m.provider,
          tier: m.tier,
          maxTokens: m.maxTokens,
          enabled: !m.enabled,
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `admin_ai_models/${m.id}`);
    }
  };

  const handleAddProvider = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newProvider.name.trim() || !newProvider.baseUrl.trim()) return;
    const id = `prov_${Date.now()}`;
    try {
      await setDoc(doc(db, 'admin_api_providers', id), {
        name: newProvider.name.trim(),
        baseUrl: newProvider.baseUrl.trim(),
        status: 'active',
        rateLimitRpm: Number(newProvider.rateLimitRpm) || 60,
        updatedAt: serverTimestamp(),
      });
      setNewProvider({ name: '', baseUrl: 'https://generativelanguage.googleapis.com', rateLimitRpm: 60 });
      notify(isKh ? 'បានបន្ថែម Provider' : 'Provider added');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `admin_api_providers/${id}`);
    }
  };

  const handleAddCredential = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCred.label.trim() || !newCred.envVarName.trim()) return;
    const id = `cred_${Date.now()}`;
    try {
      await setDoc(doc(db, 'admin_credentials', id), {
        label: newCred.label.trim(),
        providerName: newCred.providerName.trim(),
        envVarName: newCred.envVarName.trim(),
        maskedHint: newCred.maskedHint.trim() || 'env:****',
        status: 'active',
        updatedAt: serverTimestamp(),
      });
      setNewCred({ label: '', providerName: 'Google Gemini', envVarName: 'GEMINI_API_KEY', maskedHint: 'env:****' });
      notify(isKh ? 'បានរក្សាទុក Metadata Credential' : 'Credential metadata saved');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `admin_credentials/${id}`);
    }
  };

  const handleAddPlan = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPlan.name.trim()) return;
    const id = `plan_${Date.now()}`;
    try {
      await setDoc(doc(db, 'admin_subscriptions', id), {
        name: newPlan.name.trim(),
        priceUsd: Number(newPlan.priceUsd) || 0,
        monthlyCredits: Number(newPlan.monthlyCredits) || 0,
        features: newPlan.features.trim(),
        isActive: true,
        updatedAt: serverTimestamp(),
      });
      setNewPlan({ name: '', priceUsd: 9, monthlyCredits: 1000, features: '' });
      notify(isKh ? 'បានបង្កើតគម្រោងសមាជិក' : 'Subscription plan created');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `admin_subscriptions/${id}`);
    }
  };

  const handleUpdatePaymentStatus = async (
    p: AdminPaymentRecord,
    status: AdminPaymentRecord['status']
  ) => {
    try {
      await setDoc(
        doc(db, 'admin_payments', p.id),
        {
          userId: p.userId,
          userEmail: p.userEmail,
          planId: p.planId,
          amountUsd: p.amountUsd,
          currency: p.currency,
          method: p.method,
          status,
          createdAt: p.createdAt,
        },
        { merge: true }
      );
      notify(`Payment ${p.id} -> ${status}`);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `admin_payments/${p.id}`);
    }
  };

  const handleSaveGlobalSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await setDoc(doc(db, 'admin_settings', 'global'), {
        ...globalSettings,
        updatedAt: serverTimestamp(),
      });
      notify(isKh ? 'បានរក្សាទុកការកំណត់ប្រព័ន្ធ' : 'System settings saved');
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'admin_settings/global');
    }
  };

  const totalRevenue = payments
    .filter((p) => p.status === 'paid')
    .reduce((sum, p) => sum + (Number(p.amountUsd) || 0), 0);

  const filteredUsers = users.filter((u) => {
    const q = userSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      u.displayName?.toLowerCase().includes(q) ||
      u.email?.toLowerCase().includes(q) ||
      u.telegramUsername?.toLowerCase().includes(q)
    );
  });

  if (serverVerified === false) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center p-6 bg-[#02040a] text-white">
        <div className="max-w-md w-full p-6 rounded-2xl bg-red-500/10 border border-red-500/30 text-center space-y-4">
          <h2 className="text-xl font-display font-bold text-red-400">
            {isKh ? 'គ្មានសិទ្ធិចូលប្រើ Admin Panel' : 'Admin Access Denied'}
          </h2>
          <p className="text-xs text-gray-300">
            {isKh
              ? 'មានតែគណនី Admin ដែលបានផ្ទៀងផ្ទាត់អ៊ីមែលលើ Server ប៉ុណ្ណោះទើបអាចបើកផ្ទាំងគ្រប់គ្រងនេះបាន។'
              : 'Server verification requires a verified administrator account.'}
          </p>
          <button
            onClick={onBack}
            className="px-5 py-2 rounded-lg bg-arura-cyan text-black font-bold text-xs uppercase"
          >
            {isKh ? 'ត្រឡប់ទៅទំព័រដើម' : 'Back to Home'}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 flex flex-col bg-[#02040a] text-white overflow-hidden">
      {/* Admin Header */}
      <header className="p-4 border-b border-purple-500/20 bg-black/50 backdrop-blur-md flex items-center justify-between shrink-0">
        <div className="flex items-center gap-3">
          <button
            onClick={onBack}
            className="text-xs font-display text-arura-cyan hover:opacity-80 flex items-center gap-1.5"
          >
            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-4 h-4">
              <path strokeLinecap="round" strokeLinejoin="round" d="M10.5 19.5L3 12m0 0l7.5-7.5M3 12h18" />
            </svg>
            {isKh ? 'ចាកចេញពី Admin' : 'EXIT ADMIN'}
          </button>
          <span className="text-white/20">|</span>
          <h1 className="font-display text-sm md:text-lg tracking-[0.15em] text-purple-300 uppercase">
            {isKh ? 'ប្រព័ន្ធគ្រប់គ្រង Admin' : 'ADMIN CONTROL PANEL'}
          </h1>
        </div>
        <span className="text-[10px] px-2.5 py-1 rounded-full bg-green-500/10 border border-green-500/30 text-green-400 font-mono">
          {serverVerified ? 'SERVER VERIFIED' : 'VERIFYING...'}
        </span>
      </header>

      <div className="flex-1 flex flex-col md:flex-row overflow-hidden">
        {/* Admin Sidebar Navigation */}
        <aside className="w-full md:w-60 border-b md:border-b-0 md:border-r border-white/10 bg-black/30 p-3 flex md:flex-col gap-1 overflow-x-auto md:overflow-y-auto shrink-0">
          {navItems.map((item) => (
            <button
              key={item.id}
              onClick={() => setSection(item.id)}
              className={`px-3 py-2 rounded-lg text-left text-xs whitespace-nowrap transition-all ${
                section === item.id
                  ? 'bg-purple-500/20 text-purple-200 border border-purple-400/40 font-semibold'
                  : 'text-gray-400 hover:text-white hover:bg-white/5 border border-transparent'
              }`}
            >
              <div>{isKh ? item.kh : item.en}</div>
              {isKh && <div className="text-[10px] text-gray-500">{item.en}</div>}
            </button>
          ))}
        </aside>

        {/* Admin Content */}
        <main className="flex-1 overflow-y-auto p-4 md:p-8 space-y-6 custom-scrollbar">
          {toast && (
            <div className="p-3 rounded-xl bg-purple-500/15 border border-purple-400/40 text-purple-200 text-xs">
              {toast}
            </div>
          )}

          {/* 1. Overview */}
          {section === 'overview' && (
            <div className="space-y-6">
              <h2 className="text-lg font-display text-purple-300 uppercase tracking-wider">
                {isKh ? 'ស្ថិតិប្រព័ន្ធ (System Overview)' : 'System Overview'}
              </h2>
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                {[
                  { label: isKh ? 'អ្នកប្រើប្រាស់សរុប' : 'Total Users', value: users.length },
                  { label: isKh ? 'AI Models សកម្ម' : 'Active Models', value: models.filter((m) => m.enabled).length },
                  { label: isKh ? 'ការបង្កើតសរុប' : 'Generations', value: generations.length },
                  { label: isKh ? 'ចំណូលសរុប' : 'Paid Revenue', value: `$${totalRevenue.toFixed(2)}` },
                ].map((kpi, idx) => (
                  <div key={idx} className="p-5 rounded-2xl bg-white/[0.03] border border-white/10">
                    <div className="text-[11px] text-gray-400">{kpi.label}</div>
                    <div className="text-2xl font-display font-bold text-white mt-1">{kpi.value}</div>
                  </div>
                ))}
              </div>
              {systemStatus && (
                <div className="p-5 rounded-2xl bg-white/[0.03] border border-white/10 space-y-2 text-xs">
                  <div className="font-display text-arura-cyan uppercase tracking-wider mb-2">
                    {isKh ? 'ស្ថានភាព Server ផ្ទាល់' : 'Live Server Health'}
                  </div>
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                    <div>Gemini API: <span className={systemStatus.geminiConfigured ? 'text-green-400' : 'text-amber-400'}>{systemStatus.geminiConfigured ? 'Ready' : 'Missing Key'}</span></div>
                    <div>Telegram Bot: <span className={systemStatus.telegramConfigured ? 'text-green-400' : 'text-amber-400'}>{systemStatus.telegramConfigured ? 'Ready' : 'Missing Token'}</span></div>
                    <div>Node: <span className="text-gray-300">{systemStatus.nodeVersion}</span></div>
                    <div>Uptime: <span className="text-gray-300">{systemStatus.uptimeSec}s</span></div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* 2. Users */}
          {section === 'users' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-lg font-display text-purple-300 uppercase">
                  {isKh ? 'គ្រប់គ្រងអ្នកប្រើប្រាស់ (Users)' : 'User Management'}
                </h2>
                <input
                  type="text"
                  value={userSearch}
                  onChange={(e) => setUserSearch(e.target.value)}
                  placeholder={isKh ? 'ស្វែងរកឈ្មោះ ឬ Email...' : 'Search name or email...'}
                  className="bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-xs text-white outline-none focus:border-purple-400"
                />
              </div>
              <div className="space-y-2">
                {filteredUsers.length === 0 ? (
                  <div className="p-6 text-center text-gray-500 text-xs border border-white/10 rounded-xl">
                    {isKh ? 'មិនទាន់មានទិន្នន័យអ្នកប្រើប្រាស់ទេ។' : 'No user accounts found.'}
                  </div>
                ) : (
                  filteredUsers.map((u) => (
                    <div key={u.id} className="p-4 rounded-xl bg-white/[0.03] border border-white/10 flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <div className="text-sm font-semibold text-white">
                          {u.displayName}{' '}
                          <span className="text-[10px] px-2 py-0.5 rounded bg-purple-500/20 text-purple-300 uppercase ml-1">
                            {u.role}
                          </span>
                          <span className={`text-[10px] px-2 py-0.5 rounded uppercase ml-1 ${u.status === 'active' ? 'bg-green-500/15 text-green-400' : 'bg-red-500/15 text-red-400'}`}>
                            {u.status}
                          </span>
                        </div>
                        <div className="text-xs text-gray-400">
                          {u.email || 'No email'} {u.telegramUsername ? `• @${u.telegramUsername}` : ''} • Plan: {u.planId || 'free'}
                        </div>
                      </div>
                      <div className="flex gap-2">
                        <button
                          onClick={() => handleToggleUserStatus(u)}
                          className="px-3 py-1.5 rounded-lg bg-white/5 border border-white/10 text-xs hover:border-amber-400 text-amber-300"
                        >
                          {u.status === 'active' ? (isKh ? 'ផ្អាក' : 'Suspend') : isKh ? 'បើកវិញ' : 'Activate'}
                        </button>
                        <button
                          onClick={() => handleToggleUserRole(u)}
                          className="px-3 py-1.5 rounded-lg bg-purple-500/15 border border-purple-400/30 text-xs text-purple-200 hover:bg-purple-500/30"
                        >
                          {u.role === 'admin' ? (isKh ? 'ដក Admin' : 'Demote') : isKh ? 'ដំឡើង Admin' : 'Make Admin'}
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {/* 3. AI Models */}
          {section === 'models' && (
            <div className="space-y-4">
              <h2 className="text-lg font-display text-purple-300 uppercase">
                {isKh ? 'គ្រប់គ្រង AI Models' : 'AI Models'}
              </h2>
              <form onSubmit={handleAddModel} className="grid grid-cols-1 md:grid-cols-5 gap-2 p-4 rounded-xl bg-white/[0.03] border border-white/10">
                <input
                  value={newModel.name}
                  onChange={(e) => setNewModel({ ...newModel, name: e.target.value })}
                  placeholder="Display Name"
                  className="bg-black/40 border border-white/10 rounded-lg px-3 py-2 text-xs"
                />
                <input
                  value={newModel.modelId}
                  onChange={(e) => setNewModel({ ...newModel, modelId: e.target.value })}
                  placeholder="gemini-3.5-flash"
                  className="bg-black/40 border border-white/10 rounded-lg px-3 py-2 text-xs"
                />
                <select
                  value={newModel.tier}
                  onChange={(e) => setNewModel({ ...newModel, tier: e.target.value as any })}
                  className="bg-black/40 border border-white/10 rounded-lg px-3 py-2 text-xs"
                >
                  <option value="free">Free</option>
                  <option value="pro">Pro</option>
                  <option value="enterprise">Enterprise</option>
                </select>
                <input
                  type="number"
                  value={newModel.maxTokens}
                  onChange={(e) => setNewModel({ ...newModel, maxTokens: Number(e.target.value) })}
                  placeholder="Max Tokens"
                  className="bg-black/40 border border-white/10 rounded-lg px-3 py-2 text-xs"
                />
                <button type="submit" className="bg-arura-cyan text-black font-bold rounded-lg px-3 py-2 text-xs">
                  {isKh ? 'បន្ថែម Model' : 'Add Model'}
                </button>
              </form>
              <div className="space-y-2">
                {models.map((m) => (
                  <div key={m.id} className="p-3.5 rounded-xl bg-white/[0.03] border border-white/10 flex items-center justify-between">
                    <div>
                      <div className="text-sm font-semibold">{m.name} <span className="text-xs text-gray-400">({m.modelId})</span></div>
                      <div className="text-xs text-gray-500">{m.provider} • Tier: {m.tier} • Max Tokens: {m.maxTokens}</div>
                    </div>
                    <div className="flex gap-2">
                      <button
                        onClick={() => handleToggleModel(m)}
                        className={`px-3 py-1 rounded text-xs ${m.enabled ? 'bg-green-500/20 text-green-400' : 'bg-gray-700 text-gray-300'}`}
                      >
                        {m.enabled ? 'Enabled' : 'Disabled'}
                      </button>
                      <button
                        onClick={() => deleteDoc(doc(db, 'admin_ai_models', m.id))}
                        className="px-3 py-1 rounded bg-red-500/15 text-red-400 text-xs"
                      >
                        {isKh ? 'លុប' : 'Delete'}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 4. API Providers */}
          {section === 'providers' && (
            <div className="space-y-4">
              <h2 className="text-lg font-display text-purple-300 uppercase">
                {isKh ? 'គ្រប់គ្រង API Providers' : 'API Providers'}
              </h2>
              <form onSubmit={handleAddProvider} className="grid grid-cols-1 md:grid-cols-4 gap-2 p-4 rounded-xl bg-white/[0.03] border border-white/10">
                <input
                  value={newProvider.name}
                  onChange={(e) => setNewProvider({ ...newProvider, name: e.target.value })}
                  placeholder="Provider Name"
                  className="bg-black/40 border border-white/10 rounded-lg px-3 py-2 text-xs"
                />
                <input
                  value={newProvider.baseUrl}
                  onChange={(e) => setNewProvider({ ...newProvider, baseUrl: e.target.value })}
                  placeholder="https://api.example.com"
                  className="bg-black/40 border border-white/10 rounded-lg px-3 py-2 text-xs"
                />
                <input
                  type="number"
                  value={newProvider.rateLimitRpm}
                  onChange={(e) => setNewProvider({ ...newProvider, rateLimitRpm: Number(e.target.value) })}
                  placeholder="RPM Limit"
                  className="bg-black/40 border border-white/10 rounded-lg px-3 py-2 text-xs"
                />
                <button type="submit" className="bg-arura-cyan text-black font-bold rounded-lg px-3 py-2 text-xs">
                  {isKh ? 'បន្ថែម Provider' : 'Add Provider'}
                </button>
              </form>
              <div className="space-y-2">
                {providers.map((p) => (
                  <div key={p.id} className="p-3.5 rounded-xl bg-white/[0.03] border border-white/10 flex items-center justify-between">
                    <div>
                      <div className="text-sm font-semibold">{p.name}</div>
                      <div className="text-xs text-gray-500">{p.baseUrl} • {p.rateLimitRpm} RPM • {p.status}</div>
                    </div>
                    <button
                      onClick={() => deleteDoc(doc(db, 'admin_api_providers', p.id))}
                      className="px-3 py-1 rounded bg-red-500/15 text-red-400 text-xs"
                    >
                      {isKh ? 'លុប' : 'Delete'}
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 5. API Keys / Credentials Metadata */}
          {section === 'keys' && (
            <div className="space-y-4">
              <h2 className="text-lg font-display text-purple-300 uppercase">
                {isKh ? 'គ្រប់គ្រង Credentials (Metadata Only)' : 'API Keys & Credentials'}
              </h2>
              <p className="text-xs text-gray-400">
                {isKh
                  ? 'ដើម្បីសុវត្ថិភាព Secret Key ពិតប្រាកដត្រូវរក្សាទុកក្នុង Server Secrets (process.env) ប៉ុណ្ណោះ។ ទីនេះសម្រាប់គ្រប់គ្រងឈ្មោះ Environment Variable និងស្ថានភាព។'
                  : 'For security, actual API secrets stay in Server Secrets (process.env). Manage environment mappings and rotation status here.'}
              </p>
              <form onSubmit={handleAddCredential} className="grid grid-cols-1 md:grid-cols-4 gap-2 p-4 rounded-xl bg-white/[0.03] border border-white/10">
                <input
                  value={newCred.label}
                  onChange={(e) => setNewCred({ ...newCred, label: e.target.value })}
                  placeholder="Label (e.g. Primary Gemini)"
                  className="bg-black/40 border border-white/10 rounded-lg px-3 py-2 text-xs"
                />
                <input
                  value={newCred.providerName}
                  onChange={(e) => setNewCred({ ...newCred, providerName: e.target.value })}
                  placeholder="Provider"
                  className="bg-black/40 border border-white/10 rounded-lg px-3 py-2 text-xs"
                />
                <input
                  value={newCred.envVarName}
                  onChange={(e) => setNewCred({ ...newCred, envVarName: e.target.value })}
                  placeholder="ENV_VAR_NAME"
                  className="bg-black/40 border border-white/10 rounded-lg px-3 py-2 text-xs"
                />
                <button type="submit" className="bg-arura-cyan text-black font-bold rounded-lg px-3 py-2 text-xs">
                  {isKh ? 'បន្ថែម Credential' : 'Add Metadata'}
                </button>
              </form>
              <div className="space-y-2">
                {credentials.map((c) => (
                  <div key={c.id} className="p-3.5 rounded-xl bg-white/[0.03] border border-white/10 flex items-center justify-between">
                    <div>
                      <div className="text-sm font-semibold">{c.label} <span className="text-xs text-arura-cyan">({c.envVarName})</span></div>
                      <div className="text-xs text-gray-500">{c.providerName} • {c.maskedHint} • {c.status}</div>
                    </div>
                    <button
                      onClick={() => deleteDoc(doc(db, 'admin_credentials', c.id))}
                      className="px-3 py-1 rounded bg-red-500/15 text-red-400 text-xs"
                    >
                      {isKh ? 'លុប' : 'Delete'}
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 6. Generations */}
          {section === 'generations' && (
            <div className="space-y-4">
              <h2 className="text-lg font-display text-purple-300 uppercase">
                {isKh ? 'ត្រួតពិនិត្យការបង្កើត (Generations)' : 'Generations Monitor'}
              </h2>
              {generations.length === 0 ? (
                <div className="p-6 text-center text-gray-500 text-xs border border-white/10 rounded-xl">
                  {isKh ? 'មិនទាន់មានកំណត់ត្រាការបង្កើតទេ។' : 'No generation logs yet.'}
                </div>
              ) : (
                <div className="space-y-2">
                  {generations.map((g) => (
                    <div key={g.id} className="p-3.5 rounded-xl bg-white/[0.03] border border-white/10 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-white">
                          <span className="uppercase text-arura-cyan mr-2">[{g.type}]</span>
                          {g.model}
                        </div>
                        <div className="text-xs text-gray-400 truncate">{g.promptPreview}</div>
                        <div className="text-[10px] text-gray-500">User: {g.userId} • Status: {g.status}</div>
                      </div>
                      <button
                        onClick={() => deleteDoc(doc(db, 'generation_logs', g.id))}
                        className="px-2.5 py-1 rounded bg-red-500/15 text-red-400 text-xs shrink-0"
                      >
                        {isKh ? 'លុប' : 'Delete'}
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* 7. Subscriptions */}
          {section === 'subscriptions' && (
            <div className="space-y-4">
              <h2 className="text-lg font-display text-purple-300 uppercase">
                {isKh ? 'គ្រប់គ្រងគម្រោងសមាជិក (Subscriptions)' : 'Subscription Plans'}
              </h2>
              <form onSubmit={handleAddPlan} className="grid grid-cols-1 md:grid-cols-5 gap-2 p-4 rounded-xl bg-white/[0.03] border border-white/10">
                <input
                  value={newPlan.name}
                  onChange={(e) => setNewPlan({ ...newPlan, name: e.target.value })}
                  placeholder="Plan Name (e.g. Pro)"
                  className="bg-black/40 border border-white/10 rounded-lg px-3 py-2 text-xs"
                />
                <input
                  type="number"
                  value={newPlan.priceUsd}
                  onChange={(e) => setNewPlan({ ...newPlan, priceUsd: Number(e.target.value) })}
                  placeholder="Price USD"
                  className="bg-black/40 border border-white/10 rounded-lg px-3 py-2 text-xs"
                />
                <input
                  type="number"
                  value={newPlan.monthlyCredits}
                  onChange={(e) => setNewPlan({ ...newPlan, monthlyCredits: Number(e.target.value) })}
                  placeholder="Credits"
                  className="bg-black/40 border border-white/10 rounded-lg px-3 py-2 text-xs"
                />
                <input
                  value={newPlan.features}
                  onChange={(e) => setNewPlan({ ...newPlan, features: e.target.value })}
                  placeholder="Features"
                  className="bg-black/40 border border-white/10 rounded-lg px-3 py-2 text-xs"
                />
                <button type="submit" className="bg-arura-cyan text-black font-bold rounded-lg px-3 py-2 text-xs">
                  {isKh ? 'បន្ថែមគម្រោង' : 'Add Plan'}
                </button>
              </form>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {subscriptions.map((plan) => (
                  <div key={plan.id} className="p-4 rounded-xl bg-white/[0.03] border border-white/10 space-y-2">
                    <div className="flex justify-between items-center">
                      <span className="font-display font-bold text-arura-cyan">{plan.name}</span>
                      <span className="text-sm font-bold">${plan.priceUsd}/mo</span>
                    </div>
                    <div className="text-xs text-gray-400">{plan.monthlyCredits} credits/mo</div>
                    <p className="text-xs text-gray-500">{plan.features}</p>
                    <button
                      onClick={() => deleteDoc(doc(db, 'admin_subscriptions', plan.id))}
                      className="text-xs text-red-400 hover:underline"
                    >
                      {isKh ? 'លុបគម្រោង' : 'Delete Plan'}
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 8. Payments */}
          {section === 'payments' && (
            <div className="space-y-4">
              <h2 className="text-lg font-display text-purple-300 uppercase">
                {isKh ? 'គ្រប់គ្រងការទូទាត់ (Payments)' : 'Payments Management'}
              </h2>
              {payments.length === 0 ? (
                <div className="p-6 text-center text-gray-500 text-xs border border-white/10 rounded-xl">
                  {isKh ? 'មិនទាន់មានប្រតិបត្តិការទូទាត់ទេ។' : 'No payment records found.'}
                </div>
              ) : (
                <div className="space-y-2">
                  {payments.map((p) => (
                    <div key={p.id} className="p-4 rounded-xl bg-white/[0.03] border border-white/10 flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <div className="text-sm font-semibold">{p.userEmail} — ${p.amountUsd} {p.currency}</div>
                        <div className="text-xs text-gray-400">Plan: {p.planId} • Method: {p.method} • Status: {p.status}</div>
                      </div>
                      <div className="flex gap-2">
                        <button
                          onClick={() => handleUpdatePaymentStatus(p, 'paid')}
                          className="px-2.5 py-1 rounded bg-green-500/20 text-green-400 text-xs"
                        >
                          Mark Paid
                        </button>
                        <button
                          onClick={() => handleUpdatePaymentStatus(p, 'refunded')}
                          className="px-2.5 py-1 rounded bg-amber-500/20 text-amber-300 text-xs"
                        >
                          Refund
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* 9. Reports */}
          {section === 'reports' && (
            <div className="space-y-4">
              <h2 className="text-lg font-display text-purple-300 uppercase">
                {isKh ? 'របាយការណ៍ប្រើប្រាស់ (Usage Reports)' : 'Usage & Feedback Reports'}
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="p-4 rounded-xl bg-white/[0.03] border border-white/10">
                  <div className="text-xs text-gray-400">{isKh ? 'អ្នកប្រើប្រាស់សកម្ម' : 'Active Users'}</div>
                  <div className="text-xl font-bold mt-1">{users.filter((u) => u.status === 'active').length}</div>
                </div>
                <div className="p-4 rounded-xl bg-white/[0.03] border border-white/10">
                  <div className="text-xs text-gray-400">{isKh ? 'Telegram បានភ្ជាប់' : 'Telegram Verified Users'}</div>
                  <div className="text-xl font-bold mt-1">{users.filter((u) => u.telegramVerified).length}</div>
                </div>
                <div className="p-4 rounded-xl bg-white/[0.03] border border-white/10">
                  <div className="text-xs text-gray-400">{isKh ? 'មតិកែលម្អពីអ្នកប្រើ' : 'User Feedbacks'}</div>
                  <div className="text-xl font-bold mt-1">{feedbacks.length}</div>
                </div>
              </div>
              <div className="space-y-2">
                {feedbacks.map((fb) => (
                  <div key={fb.id} className="p-3.5 rounded-xl bg-white/[0.03] border border-white/10 flex items-center justify-between gap-3">
                    <div>
                      <div className="text-xs text-gray-400">{fb.userEmail || 'User'}</div>
                      <div className="text-sm text-white">{fb.text}</div>
                    </div>
                    <button
                      onClick={() => deleteDoc(doc(db, 'feedbacks', fb.id))}
                      className="text-xs text-red-400"
                    >
                      {isKh ? 'លុប' : 'Delete'}
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 10. Settings */}
          {section === 'settings' && (
            <form onSubmit={handleSaveGlobalSettings} className="space-y-4 max-w-xl">
              <h2 className="text-lg font-display text-purple-300 uppercase">
                {isKh ? 'កំណត់រចនាសម្ព័ន្ធប្រព័ន្ធ (System Settings)' : 'Global System Settings'}
              </h2>
              <div className="p-5 rounded-2xl bg-white/[0.03] border border-white/10 space-y-4 text-xs">
                <label className="flex items-center justify-between">
                  <span>{isKh ? 'បើកមុខងារថែទាំប្រព័ន្ធ (Maintenance Mode)' : 'Maintenance Mode'}</span>
                  <input
                    type="checkbox"
                    checked={globalSettings.maintenanceMode}
                    onChange={(e) => setGlobalSettings({ ...globalSettings, maintenanceMode: e.target.checked })}
                  />
                </label>
                <label className="flex items-center justify-between">
                  <span>{isKh ? 'អនុញ្ញាតការចុះឈ្មោះថ្មី (Allow Registration)' : 'Allow Registration'}</span>
                  <input
                    type="checkbox"
                    checked={globalSettings.allowRegistration}
                    onChange={(e) => setGlobalSettings({ ...globalSettings, allowRegistration: e.target.checked })}
                  />
                </label>
                <label className="flex items-center justify-between">
                  <span>{isKh ? 'បើកដំណើរការ Telegram Mini App' : 'Telegram Mini App Enabled'}</span>
                  <input
                    type="checkbox"
                    checked={globalSettings.telegramMiniAppEnabled}
                    onChange={(e) => setGlobalSettings({ ...globalSettings, telegramMiniAppEnabled: e.target.checked })}
                  />
                </label>
                <div>
                  <label className="block text-gray-400 mb-1">Default AI Model</label>
                  <input
                    value={globalSettings.defaultModel}
                    onChange={(e) => setGlobalSettings({ ...globalSettings, defaultModel: e.target.value })}
                    className="w-full bg-black/40 border border-white/10 rounded-lg px-3 py-2 text-white"
                  />
                </div>
                <div>
                  <label className="block text-gray-400 mb-1">Default Language</label>
                  <select
                    value={globalSettings.defaultLanguage}
                    onChange={(e) => setGlobalSettings({ ...globalSettings, defaultLanguage: e.target.value })}
                    className="w-full bg-black/40 border border-white/10 rounded-lg px-3 py-2 text-white"
                  >
                    <option value="Khmer">Khmer</option>
                    <option value="English">English</option>
                  </select>
                </div>
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-lg bg-purple-500 text-white font-bold uppercase tracking-wider hover:bg-purple-400 transition-colors"
                >
                  {isKh ? 'រក្សាទុកការកំណត់' : 'Save Configuration'}
                </button>
              </div>
            </form>
          )}
        </main>
      </div>
    </div>
  );
};
