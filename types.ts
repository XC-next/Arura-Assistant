
export interface Message {
  id: string;
  role: 'user' | 'model';
  content: string;
  timestamp: number;
  isStreaming?: boolean;
  image?: string; // Base64 string
  file?: { name: string; type: string; data: string }; // For documents
  originalContent?: string; // Stores original text if translated
}

export interface ChatSession {
  id: string;
  title: string;
  messages: Message[];
  date: number;
  lastMessage?: string;
}

export interface AppSettings {
  model: string;
  theme: string;
  language: string;
  avatarId: string;
  userName: string;
  userBio: string;
  userPhoto: string | null;
  deviceMode: 'computer' | 'phone' | 'fullscreen';
  isVoiceEnabled: boolean;
}

export enum AruraState {
  IDLE = 'IDLE',
  LISTENING = 'LISTENING',
  THINKING = 'THINKING',
  SPEAKING = 'SPEAKING'
}

export enum AppView {
  HOME = 'HOME',
  CHAT = 'CHAT',
  DASHBOARD = 'DASHBOARD',
  IMAGE_GEN = 'IMAGE_GEN',
  LIVE = 'LIVE',
  BASE44 = 'BASE44',
  CODE_STUDIO = 'CODE_STUDIO',
  PROFILE = 'PROFILE',
  COMMUNITY = 'COMMUNITY',
  TASK_MANAGER = 'TASK_MANAGER',
  FLOW_BUILDER = 'FLOW_BUILDER',
  DOC_ANALYZER = 'DOC_ANALYZER',
  CODE_REVIEWER = 'CODE_REVIEWER',
  SEO_OPTIMIZER = 'SEO_OPTIMIZER',
  API_TESTER = 'API_TESTER',
  WORKSPACE = 'WORKSPACE',
  KNOWLEDGE = 'KNOWLEDGE',
  INTEGRATIONS = 'INTEGRATIONS',
  PROMPT_LIBRARY = 'PROMPT_LIBRARY',
  ADMIN_PANEL = 'ADMIN_PANEL'
}

export interface ThemeDefinition {
  id: string;
  nameEn: string;
  nameKh: string;
  isLight: boolean;
  cyan: string;      // --arura-cyan
  accent: string;    // --arura-accent
  dark: string;      // --arura-dark
  panel: string;     // --arura-panel
}

export const APP_THEMES: ThemeDefinition[] = [
  {
    id: 'cyber-ocean',
    nameEn: 'Cyber Ocean',
    nameKh: 'សមុទ្រសាយប័រ',
    isLight: false,
    cyan: '#00f3ff',
    accent: '#7000ff',
    dark: '#050a14',
    panel: 'rgba(10, 20, 40, 0.7)'
  },
  {
    id: 'sunset-gold',
    nameEn: 'Sunset Gold',
    nameKh: 'មាសថ្ងៃលិច',
    isLight: false,
    cyan: '#ffaa00',
    accent: '#ff0055',
    dark: '#140a05',
    panel: 'rgba(40, 15, 10, 0.7)'
  },
  {
    id: 'neon-matrix',
    nameEn: 'Neon Matrix',
    nameKh: 'ម៉ាទ្រីសណេអុង',
    isLight: false,
    cyan: '#39ff14',
    accent: '#00ff88',
    dark: '#040a05',
    panel: 'rgba(5, 25, 10, 0.7)'
  },
  {
    id: 'royal-amethyst',
    nameEn: 'Royal Amethyst',
    nameKh: 'អាមេទីសរាជវង្ស',
    isLight: false,
    cyan: '#bd00ff',
    accent: '#00f3ff',
    dark: '#0b0514',
    panel: 'rgba(20, 10, 40, 0.7)'
  },
  {
    id: 'crimson-nova',
    nameEn: 'Crimson Nova',
    nameKh: 'ក្រហមណូវ៉ា',
    isLight: false,
    cyan: '#ff2a2a',
    accent: '#ff00aa',
    dark: '#140505',
    panel: 'rgba(40, 10, 10, 0.7)'
  },
  {
    id: 'ethereal-mint',
    nameEn: 'Ethereal Mint',
    nameKh: 'ជីអង្កាមសួគ៌ា',
    isLight: true,
    cyan: '#00a896',
    accent: '#028090',
    dark: '#f4f9f9',
    panel: 'rgba(240, 248, 248, 0.85)'
  },
  {
    id: 'solar-ice',
    nameEn: 'Solar Ice',
    nameKh: 'ទឹកកកសូឡា',
    isLight: true,
    cyan: '#0284c7',
    accent: '#f97316',
    dark: '#f8fafc',
    panel: 'rgba(241, 245, 249, 0.85)'
  },
  {
    id: 'dark',
    nameEn: 'Classic Dark',
    nameKh: 'ងងឹតបុរាណ',
    isLight: false,
    cyan: '#00f3ff',
    accent: '#7000ff',
    dark: '#050a14',
    panel: 'rgba(10, 20, 40, 0.7)'
  },
  {
    id: 'light',
    nameEn: 'Classic Light',
    nameKh: 'ភ្លឺបុរាណ',
    isLight: true,
    cyan: '#0284c7',
    accent: '#7000ff',
    dark: '#f8fafc',
    panel: 'rgba(241, 245, 249, 0.85)'
  }
];

export const isLightTheme = (theme: string): boolean => {
  const t = APP_THEMES.find(item => item.id === theme);
  return t ? t.isLight : false;
};

export interface TelegramUser {
  id: number;
  first_name: string;
  last_name?: string;
  username?: string;
  language_code?: string;
  photo_url?: string;
  is_premium?: boolean;
}

export interface TelegramVerifyResponse {
  valid: boolean;
  configured?: boolean;
  user?: TelegramUser | null;
  sessionToken?: string;
  botUrl?: string;
  error?: string;
}

export interface UserProjectRecord {
  id: string;
  projectName: string;
  files: { name: string; content?: string; language?: string }[];
  updatedAt?: any;
}

export interface UserAccountRecord {
  id: string;
  uid: string;
  email: string;
  displayName: string;
  photoUrl?: string | null;
  role: 'user' | 'admin';
  status: 'active' | 'suspended';
  planId: string;
  telegramId?: number | null;
  telegramUsername?: string | null;
  telegramVerified?: boolean;
  createdAt?: any;
  updatedAt?: any;
}

export interface AdminAIModel {
  id: string;
  name: string;
  modelId: string;
  provider: string;
  tier: 'free' | 'pro' | 'enterprise';
  maxTokens: number;
  enabled: boolean;
  updatedAt?: any;
}

export interface AdminAPIProvider {
  id: string;
  name: string;
  baseUrl: string;
  status: 'active' | 'degraded' | 'disabled';
  rateLimitRpm: number;
  updatedAt?: any;
}

export interface AdminCredentialMeta {
  id: string;
  label: string;
  providerName: string;
  envVarName: string;
  maskedHint: string;
  status: 'active' | 'inactive' | 'rotate_needed';
  updatedAt?: any;
}

export interface AdminSubscriptionPlan {
  id: string;
  name: string;
  priceUsd: number;
  monthlyCredits: number;
  features: string;
  isActive: boolean;
  updatedAt?: any;
}

export interface AdminPaymentRecord {
  id: string;
  userId: string;
  userEmail: string;
  planId: string;
  amountUsd: number;
  currency: string;
  method: string;
  status: 'pending' | 'paid' | 'failed' | 'refunded';
  createdAt?: any;
}

export interface GenerationLogRecord {
  id: string;
  userId: string;
  type: 'chat' | 'image' | 'code' | 'live';
  model: string;
  promptPreview: string;
  status: 'success' | 'error';
  createdAt?: any;
}

export interface AdminGlobalSettings {
  maintenanceMode: boolean;
  allowRegistration: boolean;
  defaultModel: string;
  telegramMiniAppEnabled: boolean;
  defaultLanguage: string;
  updatedAt?: any;
}


