import React, { useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { LogIn, Mail, Lock, UserPlus, X } from 'lucide-react';
import { toast } from 'sonner';

export type AccountInfo = {
  id: string;
  email: string;
  avatarUrl?: string;
};

type AuthSuccessPayload = {
  token: string;
  account: AccountInfo;
  profileId: string;
};

interface AuthModalProps {
  apiFetch: <T>(path: string, opt?: RequestInit) => Promise<T>;
  initialMode?: 'login' | 'register';
  hasAnonProgress?: boolean;
  onClose: () => void;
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
  onClose,
  onSuccess,
}: AuthModalProps) {
  const [mode, setMode] = useState<'login' | 'register'>(initialMode);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [googleClientId, setGoogleClientId] = useState<string | null>(null);
  const [googleReady, setGoogleReady] = useState(false);
  const googleBtnRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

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
            localStorage.setItem('animatch_session', res.token);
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
      localStorage.setItem('animatch_session', res.token);
      toast.success(mode === 'register' ? 'Đăng ký thành công và đã đồng bộ hồ sơ!' : `Chào mừng quay lại, ${res.account.email}`);
      onSuccess(res.account);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };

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
            <span className="auth-eyebrow">ACCOUNT &amp; SYNC</span>
            <h2>{mode === 'login' ? 'Đăng nhập tài khoản' : 'Tạo tài khoản mới'}</h2>
          </div>
          <button type="button" className="auth-close-btn" onClick={onClose} aria-label="Đóng">
            <X size={16} strokeWidth={1.5} />
          </button>
        </div>

        <p className="auth-sub">
          {mode === 'register' && hasAnonProgress
            ? 'Taste DNA, lịch sử Swipe và danh sách Musubi hiện tại trên máy này sẽ được gắn trực tiếp vào tài khoản mới của bạn.'
            : 'Đăng nhập để đồng bộ Taste DNA, Library, Reading List và PlayMatch giữa nhiều thiết bị.'}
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
            <LogIn size={13} strokeWidth={1.5} /> Đăng nhập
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
            <UserPlus size={13} strokeWidth={1.5} /> Đăng ký
          </button>
        </div>

        {googleClientId ? (
          <div className="auth-google-box">
            <div ref={googleBtnRef} className="auth-google-slot" />
            {!googleReady && <small className="muted">Đang tải nút Google Sign-In…</small>}
            <div className="auth-divider">
              <span>HOẶC DÙNG EMAIL</span>
            </div>
          </div>
        ) : (
          <div className="auth-google-hint">
            <small className="muted">
              Để bật nút Đăng nhập Google, thêm biến môi trường <code>GOOGLE_CLIENT_ID</code> vào backend Railway.
            </small>
          </div>
        )}

        <form className="auth-form" onSubmit={handleSubmit}>
          {mode === 'register' && (
            <label className="auth-field">
              <span>Tên hiển thị (tùy chọn)</span>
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
              <Lock size={12} strokeWidth={1.5} /> Mật khẩu
            </span>
            <input
              type="password"
              required
              minLength={mode === 'register' ? 6 : 1}
              autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
              placeholder={mode === 'register' ? 'Tối thiểu 6 ký tự' : 'Nhập mật khẩu'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </label>

          {error && <div className="auth-error">{error}</div>}

          <button type="submit" className="primary auth-submit-btn" disabled={busy}>
            {busy ? 'Đang xử lý…' : mode === 'login' ? 'Đăng nhập' : 'Đăng ký & Đồng bộ'}
          </button>
        </form>
      </motion.div>
    </motion.div>
  );
}
