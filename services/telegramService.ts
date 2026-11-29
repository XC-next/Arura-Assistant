import { TelegramUser, TelegramVerifyResponse } from '../types';

/**
 * ប្រភេទ Telegram WebApp SDK (Global window.Telegram.WebApp)
 * Type definitions for Telegram Mini App WebApp API
 */
export interface TelegramWebApp {
  initData: string;
  initDataUnsafe: {
    user?: TelegramUser;
    auth_date?: number;
    hash?: string;
    start_param?: string;
  };
  version: string;
  platform: string;
  colorScheme: 'light' | 'dark';
  themeParams: Record<string, string>;
  isExpanded: boolean;
  viewportHeight: number;
  viewportStableHeight: number;
  BackButton: {
    isVisible: boolean;
    show: () => void;
    hide: () => void;
    onClick: (cb: () => void) => void;
    offClick: (cb: () => void) => void;
  };
  MainButton: {
    text: string;
    isVisible: boolean;
    show: () => void;
    hide: () => void;
    onClick: (cb: () => void) => void;
    offClick: (cb: () => void) => void;
  };
  HapticFeedback?: {
    impactOccurred: (style: 'light' | 'medium' | 'heavy' | 'rigid' | 'soft') => void;
    notificationOccurred: (type: 'error' | 'success' | 'warning') => void;
    selectionChanged: () => void;
  };
  ready: () => void;
  expand: () => void;
  close: () => void;
  openTelegramLink?: (url: string) => void;
  onEvent?: (eventType: string, callback: () => void) => void;
  offEvent?: (eventType: string, callback: () => void) => void;
}

declare global {
  interface Window {
    Telegram?: {
      WebApp?: TelegramWebApp;
    };
  }
}

export const TELEGRAM_BOT_URL = 'https://t.me/arura_bot';

/**
 * ទាញយក Telegram WebApp instance ប្រសិនបើកំពុងដំណើរការក្នុង Telegram
 */
export const getTelegramWebApp = (): TelegramWebApp | null => {
  if (typeof window === 'undefined') return null;
  return window.Telegram?.WebApp ?? null;
};

/**
 * ពិនិត្យថាតើកម្មវិធីកំពុងបើកនៅក្នុង Telegram Mini App ឬទេ
 */
export const isTelegramMiniApp = (): boolean => {
  const tg = getTelegramWebApp();
  return Boolean(tg && tg.initData && tg.initData.length > 0);
};

/**
 * ចាប់ផ្តើម Telegram Mini App SDK និងកំណត់កម្ពស់អេក្រង់ឱ្យត្រូវនឹងទូរស័ព្ទ
 */
export const initTelegramMiniApp = (): (() => void) => {
  const tg = getTelegramWebApp();
  if (!tg) return () => {};

  try {
    tg.ready();
    tg.expand();
  } catch (err) {
    console.warn('Telegram WebApp init warning:', err);
  }

  const syncViewport = () => {
    const height = tg.viewportStableHeight || tg.viewportHeight;
    if (height) {
      document.documentElement.style.setProperty('--tg-viewport-height', `${height}px`);
    }
  };

  syncViewport();
  tg.onEvent?.('viewportChanged', syncViewport);

  return () => {
    tg.offEvent?.('viewportChanged', syncViewport);
  };
};

/**
 * ផ្ទៀងផ្ទាត់ initData ជាមួយ Backend (/api/telegram/verify) ដើម្បីធានាសុវត្ថិភាព
 */
export const verifyTelegramSession = async (): Promise<TelegramVerifyResponse> => {
  const tg = getTelegramWebApp();
  if (!tg || !tg.initData) {
    return { valid: false, error: 'Not running inside Telegram Mini App' };
  }

  try {
    const response = await fetch('/api/telegram/verify', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ initData: tg.initData }),
    });

    const data = (await response.json()) as TelegramVerifyResponse;
    return data;
  } catch (error) {
    console.error('Telegram verification request failed:', error);
    return { valid: false, error: 'Failed to verify Telegram session' };
  }
};
