import React, { useState } from 'react';
import {
  signInWithPopup,
  signInWithRedirect,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  updateProfile,
} from 'firebase/auth';
import { auth, googleProvider, facebookProvider, githubProvider } from '../firebase';
import { TelegramUser } from '../types';
import { isTelegramMiniApp, TELEGRAM_BOT_URL } from '../services/telegramService';

interface AuthViewProps {
  onAuthSuccess: () => void;
  telegramUser?: TelegramUser | null;
  telegramVerified?: boolean;
  onTelegramContinue?: () => void;
}

export const AuthView: React.FC<AuthViewProps> = ({
  onAuthSuccess,
  telegramUser,
  telegramVerified,
  onTelegramContinue,
}) => {
  const [isLogin, setIsLogin] = useState(true);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const inTelegram = isTelegramMiniApp();

  const handleEmailAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      if (isLogin) {
        await signInWithEmailAndPassword(auth, email, password);
      } else {
        const userCredential = await createUserWithEmailAndPassword(auth, email, password);
        await updateProfile(userCredential.user, { displayName: name });
      }
      onAuthSuccess();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleSocialLogin = async (provider: any) => {
    setError(null);
    setLoading(true);
    try {
      if (inTelegram) {
        await signInWithRedirect(auth, provider);
        return;
      }
      await signInWithPopup(auth, provider);
      onAuthSuccess();
    } catch (err: any) {
      if (
        err?.code === 'auth/popup-blocked' ||
        err?.code === 'auth/operation-not-supported-in-this-environment'
      ) {
        try {
          await signInWithRedirect(auth, provider);
          return;
        } catch (redirectErr: any) {
          setError(redirectErr.message);
        }
      } else {
        setError(err.message);
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 relative overflow-hidden bg-black">
      {/* Background Effects */}
      <div
        className="absolute inset-0 z-0 animate-gradient-xy opacity-20 blur-3xl pointer-events-none"
        style={{
          backgroundImage: 'linear-gradient(-45deg, #00f3ff, #7000ff, #0000ff, #00f3ff)',
          backgroundSize: '400% 400%',
        }}
      />
      <div
        className="absolute inset-0 z-0 pointer-events-none opacity-20"
        style={{
          backgroundImage:
            'linear-gradient(rgba(0, 243, 255, 0.3) 1px, transparent 1px), linear-gradient(90deg, rgba(0, 243, 255, 0.3) 1px, transparent 1px)',
          backgroundSize: '40px 40px',
        }}
      />

      <div className="w-full max-w-md relative rounded-2xl shadow-2xl z-10 overflow-hidden p-[2px] bg-gradient-to-r from-arura-cyan to-arura-accent">
        <div className="relative w-full h-full bg-black/90 rounded-[14px] p-8 z-10 backdrop-blur-xl">
          <div className="text-center mb-6">
            <h1 className="text-4xl font-display font-bold mb-2 pb-1 text-transparent bg-clip-text bg-gradient-to-r from-arura-cyan via-purple-400 to-indigo-500">
              ARURA
            </h1>
            <p className="text-gray-400 text-sm">
              {isLogin ? 'ចូលប្រើគណនី / Welcome back' : 'បង្កើតគណនីថ្មី / Create Account'}
            </p>
          </div>

          {/* Verified Telegram Mini App Authentication */}
          {inTelegram && (
            <div className="bg-arura-cyan/10 border border-arura-cyan/40 text-arura-cyan text-xs p-3.5 rounded-xl mb-5 space-y-2.5">
              <div className="font-semibold flex items-center justify-between gap-2">
                <span>
                  {telegramVerified && telegramUser
                    ? `Telegram: ${telegramUser.first_name}${telegramUser.username ? ` (@${telegramUser.username})` : ''}`
                    : 'Telegram Mini App Mode'}
                </span>
                <span className="text-[10px] uppercase tracking-wider px-1.5 py-0.5 rounded bg-arura-cyan/20">
                  {telegramVerified ? 'Server Verified' : 'Pending'}
                </span>
              </div>
              {telegramVerified && telegramUser && onTelegramContinue ? (
                <button
                  type="button"
                  onClick={onTelegramContinue}
                  className="w-full py-2.5 rounded-lg bg-arura-cyan text-black font-bold text-xs uppercase tracking-wider hover:bg-white transition-colors"
                >
                  បន្តចូលប្រើដោយគណនី Telegram (Continue with Telegram)
                </button>
              ) : (
                <p className="text-gray-300 text-[11px] leading-relaxed">
                  ក្នុង Telegram WebView សូមប្រើ Email/Password ដើម្បីចូលប្រើ ឬផ្ទៀងផ្ទាត់ Telegram initData លើ Server។
                </p>
              )}
            </div>
          )}

          {error && (
            <div className="bg-red-500/10 border border-red-500/50 text-red-400 text-xs p-3 rounded-lg mb-5">
              {error}
            </div>
          )}

          <form onSubmit={handleEmailAuth} className="space-y-4">
            {!isLogin && (
              <div>
                <label className="block text-xs text-gray-500 uppercase tracking-wider mb-1 ml-1">
                  ឈ្មោះគណនី / Full Name
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                  className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white outline-none focus:border-arura-cyan transition-colors"
                  placeholder="John Doe"
                />
              </div>
            )}
            <div>
              <label className="block text-xs text-gray-500 uppercase tracking-wider mb-1 ml-1">
                អ៊ីមែល / Email Address
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white outline-none focus:border-arura-cyan transition-colors"
                placeholder="name@example.com"
              />
            </div>
            <div>
              <label className="block text-xs text-gray-500 uppercase tracking-wider mb-1 ml-1">
                ពាក្យសម្ងាត់ / Password
              </label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white outline-none focus:border-arura-cyan transition-colors"
                placeholder="••••••••"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full relative mt-4 rounded-xl overflow-hidden p-[2px] group disabled:opacity-50"
            >
              <div className="absolute top-1/2 left-1/2 w-[350%] h-[350%] -translate-x-1/2 -translate-y-1/2 z-0">
                <div className="w-full h-full bg-[conic-gradient(white,#ff69b4,yellow,#0088ff,#00ff00,#ff0000,#800080,white)] animate-[spin_3s_linear_infinite]" />
              </div>
              <div className="relative w-full bg-black rounded-[10px] py-3 flex items-center justify-center z-10 group-hover:bg-black/70 transition-colors backdrop-blur-md">
                <span className="text-white font-bold uppercase tracking-widest text-sm">
                  {loading ? 'កំពុងដំណើរការ...' : isLogin ? 'ចូលប្រើ / Sign In' : 'ចុះឈ្មោះ / Register'}
                </span>
              </div>
            </button>
          </form>

          <div className="relative my-6">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-white/10"></div>
            </div>
            <div className="relative flex justify-center text-xs uppercase">
              <span className="bg-[#050a14] px-2 text-gray-500">ឬបន្តជាមួយ / Or continue with</span>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <button
              type="button"
              onClick={() => handleSocialLogin(googleProvider)}
              className="flex items-center justify-center gap-2 bg-white/5 border border-white/10 rounded-xl py-2.5 hover:bg-white/10 transition-colors text-sm text-white"
            >
              <svg className="w-5 h-5" viewBox="0 0 24 24">
                <path fill="#EA4335" d="M12 5.04c1.64 0 3.12.56 4.28 1.67l3.22-3.22C17.52 1.64 14.95 1 12 1 7.73 1 4.06 3.42 2.26 6.96l3.82 2.96C7.02 7.31 9.32 5.04 12 5.04z" />
                <path fill="#4285F4" d="M23.49 12.27c0-.8-.07-1.56-.19-2.3H12v4.35h6.44c-.28 1.48-1.12 2.73-2.38 3.58l3.7 2.87c2.16-1.99 3.43-4.92 3.43-8.5z" />
                <path fill="#34A853" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V6.96H2.26C1.47 8.52 1 10.21 1 12s.47 3.48 1.26 5.04l3.58-2.95z" />
                <path fill="#FBBC05" d="M12 18.96c-2.68 0-4.98-2.27-5.91-5.37l-3.58 2.95C4.06 20.58 7.73 23 12 23c2.95 0 5.67-1.01 7.77-2.74l-3.7-2.87c-1.1.74-2.5 1.57-4.07 1.57z" />
              </svg>
              <span className="hidden sm:inline">Google</span>
            </button>
            <button
              type="button"
              onClick={() => handleSocialLogin(facebookProvider)}
              className="flex items-center justify-center gap-2 bg-white/5 border border-white/10 rounded-xl py-2.5 hover:bg-white/10 transition-colors text-sm text-white"
            >
              <svg className="w-5 h-5" fill="#1877F2" viewBox="0 0 24 24">
                <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z" />
              </svg>
              <span className="hidden sm:inline">Facebook</span>
            </button>
            <button
              type="button"
              onClick={() => handleSocialLogin(githubProvider)}
              className="flex items-center justify-center gap-2 bg-white/5 border border-white/10 rounded-xl py-2.5 hover:bg-white/10 transition-colors text-sm text-white"
            >
              <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24">
                <path fillRule="evenodd" clipRule="evenodd" d="M12 2C6.477 2 2 6.477 2 12c0 4.42 2.865 8.166 6.839 9.489.5.092.682-.217.682-.482 0-.237-.008-.866-.013-1.7-2.782.603-3.369-1.34-3.369-1.34-.454-1.156-1.11-1.462-1.11-1.462-.908-.62.069-.608.069-.608 1.003.07 1.531 1.03 1.531 1.03.892 1.529 2.341 1.087 2.91.831.092-.646.35-1.086.636-1.336-2.22-.253-4.555-1.11-4.555-4.943 0-1.091.39-1.984 1.029-2.683-.103-.253-.446-1.27.098-2.647 0 0 .84-.269 2.75 1.025A9.564 9.564 0 0112 6.844c.85.004 1.705.114 2.504.336 1.909-1.294 2.747-1.025 2.747-1.025.546 1.379.203 2.394.1 2.647.64.699 1.028 1.592 1.028 2.683 0 3.842-2.339 4.687-4.566 4.935.359.309.678.919.678 1.852 0 1.336-.012 2.415-.012 2.743 0 .267.18.578.688.48C19.138 20.161 22 16.416 22 12c0-5.523-4.477-10-10-10z" />
              </svg>
              <span className="hidden sm:inline">GitHub</span>
            </button>
          </div>

          <div className="mt-6 text-center space-y-2">
            <button
              type="button"
              onClick={() => setIsLogin(!isLogin)}
              className="text-arura-cyan hover:underline text-sm"
            >
              {isLogin
                ? 'មិនទាន់មានគណនី? ចុះឈ្មោះ / Register'
                : 'មានគណនីរួចហើយ? ចូលប្រើ / Sign In'}
            </button>
            <div>
              <a
                href={TELEGRAM_BOT_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="text-xs text-gray-500 hover:text-arura-cyan transition-colors"
              >
                Telegram Mini App: @arura_bot
              </a>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
