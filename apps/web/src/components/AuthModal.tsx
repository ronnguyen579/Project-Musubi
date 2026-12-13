import React, { useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { Eye, EyeOff, LogIn, Mail, Lock, UserPlus, X } from 'lucide-react';
import { toast } from 'sonner';
import { tr, useLanguage } from '../lib/i18n';

export type AccountInfo = {
  id: string;
  email: string;
  avatarUrl?: string;
  bio?: string;
  bannerColor?: string;
  theme?: string;
  language?: 'default' | 'en' | 'vi';
  hasPassword?: boolean;
};

type AuthSuccessPayload = {
  account: AccountInfo;
  profileId: string;
};

interface AuthModalProps {
  apiFetch: <T>(path: string, opt?: RequestInit) => Promise<T>;
  initialMode?: 'login' | 'register';
  hasAnonProgress?: boolean;
  embedded?: boolean;
  onClose?: () => void;
  onSuccess: (account: AccountInfo) => void;
}

declare global {
  interface Window {
    google?: {
      accounts?: {
        id?: {
          initialize: (cfg: { client_id: string; callback: (resp: { credential?: string }) => void }) => void;
          renderButton: (el: HTMLElement, opts: Record<string, unknown>) => void;
        };
      };
    };
  }
}

export function AuthModal({
  apiFetch,
  initialMode = 'login',
  hasAnonProgress = false,
  embedded = false,
  onClose,
  onSuccess,
}: AuthModalProps) {
  const lang = useLanguage();
  const [mode, setMode] = useState<'login' | 'register'>(initialMode);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [displayName, setDisplayName] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [googleClientId, setGoogleClientId] = useState<string | null>(null);
  const [googleReady, setGoogleReady] = useState(false);
  const googleBtnRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (embedded || !onClose) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [embedded, onClose]);

  useEffect(() => {
    let active = true;
    apiFetch<{ googleEnabled: boolean; googleClientId: string | null }>('/api/auth/config')
      .then((cfg) => {
        if (!active) return;
        if (cfg.googleEnabled && cfg.googleClientId) {
          setGoogleClientId(cfg.googleClientId);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [apiFetch]);

  useEffect(() => {
    if (!googleClientId || !googleBtnRef.current) return;
    let cancelled = false;

    const initButton = () => {
      if (cancelled || !googleBtnRef.current || !window.google?.accounts?.id) return;
      window.google.accounts.id.initialize({
        client_id: googleClientId,
        callback: async (resp) => {
          if (!resp.credential) {
            setError('Không nhận được mã xác thực từ Google.');
            return;
          }
          setBusy(true);
          setError('');
          try {
            const res = await apiFetch<AuthSuccessPayload>('/api/auth/google', {
              method: 'POST',
              body: JSON.stringify({ credential: resp.credential }),
            });
            toast.success(`Đã đăng nhập Google: ${res.account.email}`);
            onSuccess(res.account);
          } catch (e) {
            setError(e instanceof Error ? e.message : String(e));
          } finally {
            setBusy(false);
          }
        },
      });
      googleBtnRef.current.innerHTML = '';
      window.google.accounts.id.renderButton(googleBtnRef.current, {
        theme: 'filled_black',
        size: 'large',
        width: 340,
        text: 'continue_with',
        shape: 'rectangular',
      });
      setGoogleReady(true);
    };

    if (window.google?.accounts?.id) {
      initButton();
      return () => {
        cancelled = true;
      };
    }

    const existing = document.querySelector<HTMLScriptElement>('script[data-gis-client="1"]');
    if (existing) {
      existing.addEventListener('load', initButton);
      return () => {
        cancelled = true;
        existing.removeEventListener('load', initButton);
      };
    }

    const script = document.createElement('script');
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.defer = true;
    script.dataset.gisClient = '1';
    script.addEventListener('load', initButton);
    document.head.appendChild(script);

    return () => {
      cancelled = true;
      script.removeEventListener('load', initButton);
    };
  }, [apiFetch, googleClientId, onSuccess]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password) {
      setError('Vui lòng nhập đầy đủ email và mật khẩu.');
      return;
    }
    if (mode === 'register' && password.length < 6) {
      setError('Mật khẩu cần tối thiểu 6 ký tự.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const path = mode === 'register' ? '/api/auth/register' : '/api/auth/login';
      const body =
        mode === 'register'
          ? { email: email.trim(), password, ...(displayName.trim() ? { displayName: displayName.trim() } : {}) }
          : { email: email.trim(), password };
      const res = await apiFetch<AuthSuccessPayload>(path, {
        method: 'POST',
        body: JSON.stringify(body),
      });
      toast.success(mode === 'register' ? 'Đăng ký tài khoản thành công!' : `Chào mừng quay lại, ${res.account.email}`);
      onSuccess(res.account);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };

  const card = (
    <motion.div
      className="auth-modal"
      initial={{ opacity: 0, y: 12, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: 8 }}
      transition={{ duration: 0.18 }}
      onClick={(e) => e.stopPropagation()}
    >
      <div className="auth-modal-head">
        <div>
          <span className="auth-eyebrow">PROJECT MUSUBI · ACCOUNT</span>
          <h2>{mode === 'login' ? tr(lang, 'auth.loginTitle') : tr(lang, 'auth.registerTitle')}</h2>
        </div>
        {!embedded && onClose && (
          <button type="button" className="auth-close-btn" onClick={onClose} aria-label="Đóng">
            <X size={16} strokeWidth={1.5} />
          </button>
        )}
      </div>

      <p className="auth-sub">
        {mode === 'register' && hasAnonProgress && lang !== 'en'
          ? 'Tạo tài khoản để đồng bộ toàn bộ thư viện 5 phân hệ (Anime, Manga, VN, Địa điểm, Âm nhạc) và Playlist riêng trên mọi thiết bị.'
          : tr(lang, 'auth.modalSub')}
      </p>

      <div className="auth-mode-tabs" role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={mode === 'login'}
          className={mode === 'login' ? 'active' : ''}
          onClick={() => {
            setMode('login');
            setError('');
          }}
        >
          <LogIn size={13} strokeWidth={1.5} /> {tr(lang, 'auth.tabLogin')}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mode === 'register'}
          className={mode === 'register' ? 'active' : ''}
          onClick={() => {
            setMode('register');
            setError('');
          }}
        >
          <UserPlus size={13} strokeWidth={1.5} /> {tr(lang, 'auth.tabRegister')}
        </button>
      </div>

      {googleClientId && (
        <div className="auth-google-box">
          <div ref={googleBtnRef} className="auth-google-slot" />
          {!googleReady && <small className="muted">Loading Google Sign-In…</small>}
          <div className="auth-divider">
            <span>{tr(lang, 'auth.orEmail')}</span>
          </div>
        </div>
      )}

      <form className="auth-form" onSubmit={handleSubmit}>
        {mode === 'register' && (
          <label className="auth-field">
            <span>{tr(lang, 'auth.displayName')}</span>
            <input
              type="text"
              maxLength={60}
              placeholder="Anime Explorer"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
            />
          </label>
        )}
        <label className="auth-field">
          <span>
            <Mail size={12} strokeWidth={1.5} /> Email
          </span>
          <input
            type="email"
            required
            autoComplete="email"
            placeholder="you@example.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </label>
        <label className="auth-field">
          <span>
            <Lock size={12} strokeWidth={1.5} /> {tr(lang, 'auth.password')}
          </span>
          <div className="auth-password-wrap">
            <input
              type={showPassword ? 'text' : 'password'}
              required
              minLength={mode === 'register' ? 6 : 1}
              autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
              placeholder={mode === 'register' ? tr(lang, 'auth.passwordPlaceholderNew') : tr(lang, 'auth.passwordPlaceholder')}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            <button
              type="button"
              className="auth-pw-toggle"
              onClick={() => setShowPassword((v) => !v)}
              aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
              title={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
            >
              {showPassword ? <EyeOff size={15} strokeWidth={1.6} /> : <Eye size={15} strokeWidth={1.6} />}
            </button>
          </div>
        </label>

        {error && <div className="auth-error">{error}</div>}

        <button type="submit" className="primary auth-submit-btn" disabled={busy}>
          {busy ? tr(lang, 'auth.busy') : mode === 'login' ? tr(lang, 'auth.submitLogin') : tr(lang, 'auth.submitRegister')}
        </button>
      </form>
    </motion.div>
  );

  if (embedded) return card;

  return (
    <motion.div
      className="auth-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Tài khoản AniMatch & Project Musubi"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onClick={onClose}
    >
      {card}
    </motion.div>
  );
}
