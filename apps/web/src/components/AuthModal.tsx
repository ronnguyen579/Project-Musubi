import React, { useCallback, useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import {
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  LogIn,
  Mail,
  RefreshCw,
  ShieldCheck,
  UserPlus,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import { tr, useLanguage } from '../lib/i18n';

export type AccountInfo = {
  id: string;
  email: string;
  authProvider?: 'local' | 'google';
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

type OtpChallengePayload = {
  requiresVerification: true;
  challengeId: string;
  email: string;
  authProvider: 'local' | 'google';
  purpose: 'login' | 'register' | 'google';
  expiresInSec: number;
  deliveryChannel: 'resend' | 'brevo' | 'webhook' | 'preview';
  delivered: boolean;
  deliveryError?: string;
  previewCode?: string;
};

type AuthApiResponse = AuthSuccessPayload | OtpChallengePayload;

type AuthConfigResponse = {
  googleEnabled: boolean;
  googleClientId: string | null;
  recaptchaMode: 'google' | 'builtin';
  recaptchaSiteKey: string | null;
  emailDeliveryConfigured: boolean;
};

type BuiltinCaptchaChallenge = {
  challengeToken: string;
  prompt: string;
  expiresInSec: number;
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
    grecaptcha?: {
      ready: (cb: () => void) => void;
      render: (
        el: HTMLElement,
        opts: {
          sitekey: string;
          theme?: 'dark' | 'light';
          callback?: (token: string) => void;
          'expired-callback'?: () => void;
          'error-callback'?: () => void;
        }
      ) => number;
      reset: (widgetId?: number) => void;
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
  const [accountTrack, setAccountTrack] = useState<'web' | 'google'>('web');
  const [mode, setMode] = useState<'login' | 'register'>(initialMode);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [displayName, setDisplayName] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  // Server auth & reCAPTCHA config
  const [authCfg, setAuthCfg] = useState<AuthConfigResponse>({
    googleEnabled: false,
    googleClientId: null,
    recaptchaMode: 'builtin',
    recaptchaSiteKey: null,
    emailDeliveryConfigured: false,
  });
  const [googleReady, setGoogleReady] = useState(false);
  const googleBtnRef = useRef<HTMLDivElement | null>(null);

  // Google reCAPTCHA v2 state
  const recaptchaContainerRef = useRef<HTMLDivElement | null>(null);
  const recaptchaWidgetIdRef = useRef<number | null>(null);
  const [recaptchaToken, setRecaptchaToken] = useState('');

  // Built-in signed CAPTCHA fallback state (when RECAPTCHA_SITE_KEY is not configured yet)
  const [builtinCaptcha, setBuiltinCaptcha] = useState<BuiltinCaptchaChallenge | null>(null);
  const [builtinAnswer, setBuiltinAnswer] = useState('');
  const [builtinChecked, setBuiltinChecked] = useState(false);

  // Refs so Google Identity Services callback always reads latest captcha values
  const captchaStateRef = useRef({
    recaptchaMode: 'builtin' as 'google' | 'builtin',
    recaptchaToken: '',
    captchaChallengeToken: '',
    captchaAnswer: '',
    builtinChecked: false,
  });
  captchaStateRef.current = {
    recaptchaMode: authCfg.recaptchaMode,
    recaptchaToken,
    captchaChallengeToken: builtinCaptcha?.challengeToken || '',
    captchaAnswer: builtinAnswer,
    builtinChecked,
  };

  // 6-digit Gmail OTP verification step
  const [otpStep, setOtpStep] = useState<OtpChallengePayload | null>(null);
  const [otpDigits, setOtpDigits] = useState<string[]>(['', '', '', '', '', '']);
  const [otpSecondsLeft, setOtpSecondsLeft] = useState(600);
  const [resendCooldown, setResendCooldown] = useState(0);
  const otpInputRefs = useRef<Array<HTMLInputElement | null>>([]);

  useEffect(() => {
    if (embedded || !onClose) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [embedded, onClose]);

  const loadBuiltinCaptcha = useCallback(async () => {
    try {
      const ch = await apiFetch<BuiltinCaptchaChallenge>('/api/auth/captcha');
      setBuiltinCaptcha(ch);
      setBuiltinAnswer('');
      setBuiltinChecked(false);
    } catch {
      setBuiltinCaptcha(null);
    }
  }, [apiFetch]);

  useEffect(() => {
    let active = true;
    apiFetch<AuthConfigResponse>('/api/auth/config')
      .then((cfg) => {
        if (!active) return;
        setAuthCfg(cfg);
        if (cfg.recaptchaMode === 'builtin') {
          void loadBuiltinCaptcha();
        }
      })
      .catch(() => {
        if (active) void loadBuiltinCaptcha();
      });
    return () => {
      active = false;
    };
  }, [apiFetch, loadBuiltinCaptcha]);

  // Mount Google reCAPTCHA v2 Checkbox widget when recaptchaMode === 'google'
  useEffect(() => {
    if (otpStep || authCfg.recaptchaMode !== 'google' || !authCfg.recaptchaSiteKey || !recaptchaContainerRef.current) return;
    let cancelled = false;
    const siteKey = authCfg.recaptchaSiteKey;

    const mountWidget = () => {
      if (cancelled || !recaptchaContainerRef.current || !window.grecaptcha?.ready) return;
      window.grecaptcha.ready(() => {
        if (cancelled || !recaptchaContainerRef.current || !window.grecaptcha) return;
        recaptchaContainerRef.current.innerHTML = '';
        recaptchaWidgetIdRef.current = window.grecaptcha.render(recaptchaContainerRef.current, {
          sitekey: siteKey,
          theme: document.documentElement.getAttribute('data-theme') === 'light' ? 'light' : 'dark',
          callback: (token: string) => {
            setRecaptchaToken(token);
            setError('');
          },
          'expired-callback': () => setRecaptchaToken(''),
          'error-callback': () => setRecaptchaToken(''),
        });
      });
    };

    if (window.grecaptcha?.ready) {
      mountWidget();
      return () => {
        cancelled = true;
      };
    }

    const existing = document.querySelector<HTMLScriptElement>('script[data-recaptcha-api="1"]');
    if (existing) {
      existing.addEventListener('load', mountWidget);
      return () => {
        cancelled = true;
        existing.removeEventListener('load', mountWidget);
      };
    }

    const script = document.createElement('script');
    script.src = 'https://www.google.com/recaptcha/api.js?render=explicit';
    script.async = true;
    script.defer = true;
    script.dataset.recaptchaApi = '1';
    script.addEventListener('load', mountWidget);
    document.head.appendChild(script);
    return () => {
      cancelled = true;
      script.removeEventListener('load', mountWidget);
    };
  }, [authCfg.recaptchaMode, authCfg.recaptchaSiteKey, otpStep, accountTrack]);

  const resetCaptcha = useCallback(() => {
    if (authCfg.recaptchaMode === 'google') {
      setRecaptchaToken('');
      if (window.grecaptcha && recaptchaWidgetIdRef.current !== null) {
        try {
          window.grecaptcha.reset(recaptchaWidgetIdRef.current);
        } catch {}
      }
    } else {
      void loadBuiltinCaptcha();
    }
  }, [authCfg.recaptchaMode, loadBuiltinCaptcha]);

  const buildCaptchaPayload = useCallback(() => {
    const snap = captchaStateRef.current;
    if (snap.recaptchaMode === 'google') {
      if (!snap.recaptchaToken) {
        return { error: 'Vui lòng tích xác minh reCAPTCHA trước khi đăng nhập.' };
      }
      return { payload: { recaptchaToken: snap.recaptchaToken } };
    }
    if (!snap.builtinChecked || !snap.captchaAnswer.trim() || !snap.captchaChallengeToken) {
      return { error: 'Vui lòng tích hộp kiểm reCAPTCHA và nhập kết quả phép tính xác minh.' };
    }
    return {
      payload: {
        captchaChallengeToken: snap.captchaChallengeToken,
        captchaAnswer: snap.captchaAnswer.trim(),
      },
    };
  }, []);

  const enterOtpStep = useCallback((challenge: OtpChallengePayload) => {
    setOtpStep(challenge);
    setOtpDigits(['', '', '', '', '', '']);
    setOtpSecondsLeft(challenge.expiresInSec || 600);
    setResendCooldown(25);
    setError('');
    setTimeout(() => otpInputRefs.current[0]?.focus(), 80);
  }, []);

  // Countdown timers for OTP step
  useEffect(() => {
    if (!otpStep) return;
    const t = window.setInterval(() => {
      setOtpSecondsLeft((s) => (s > 0 ? s - 1 : 0));
      setResendCooldown((c) => (c > 0 ? c - 1 : 0));
    }, 1000);
    return () => clearInterval(t);
  }, [otpStep]);

  // Mount Google Identity Services button when Google track is selected
  useEffect(() => {
    if (otpStep || accountTrack !== 'google' || !authCfg.googleClientId || !googleBtnRef.current) return;
    let cancelled = false;
    const clientId = authCfg.googleClientId;

    const initButton = () => {
      if (cancelled || !googleBtnRef.current || !window.google?.accounts?.id) return;
      window.google.accounts.id.initialize({
        client_id: clientId,
        callback: async (resp) => {
          if (!resp.credential) {
            setError('Không nhận được mã xác thực từ Google.');
            return;
          }
          const cap = buildCaptchaPayload();
          if ('error' in cap) {
            setError(cap.error || 'Vui lòng hoàn thành xác minh reCAPTCHA trước.');
            return;
          }
          setBusy(true);
          setError('');
          try {
            const res = await apiFetch<AuthApiResponse>('/api/auth/google', {
              method: 'POST',
              body: JSON.stringify({ credential: resp.credential, ...cap.payload }),
            });
            if ('requiresVerification' in res && res.requiresVerification) {
              enterOtpStep(res);
              toast.info(`Đã gửi mã xác minh 6 chữ số đến ${res.email}`);
            } else if ('account' in res) {
              toast.success(`Đã đăng nhập Google: ${res.account.email}`);
              onSuccess(res.account);
            }
          } catch (e) {
            setError(e instanceof Error ? e.message : String(e));
            resetCaptcha();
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
  }, [accountTrack, apiFetch, authCfg.googleClientId, buildCaptchaPayload, enterOtpStep, onSuccess, otpStep, resetCaptcha]);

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
    const cap = buildCaptchaPayload();
    if ('error' in cap) {
      setError(cap.error || 'Vui lòng hoàn thành xác minh reCAPTCHA.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const path = mode === 'register' ? '/api/auth/register' : '/api/auth/login';
      const body =
        mode === 'register'
          ? {
              email: email.trim(),
              password,
              ...(displayName.trim() ? { displayName: displayName.trim() } : {}),
              ...cap.payload,
            }
          : { email: email.trim(), password, ...cap.payload };
      const res = await apiFetch<AuthApiResponse>(path, {
        method: 'POST',
        body: JSON.stringify(body),
      });
      if ('requiresVerification' in res && res.requiresVerification) {
        enterOtpStep(res);
        toast.info(`Vui lòng nhập mã xác minh 6 chữ số đã gửi tới ${res.email}`);
        return;
      }
      if ('account' in res) {
        toast.success(mode === 'register' ? 'Đăng ký tài khoản Web thành công!' : `Chào mừng quay lại, ${res.account.email}`);
        onSuccess(res.account);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
      resetCaptcha();
    } finally {
      setBusy(false);
    }
  };

  const handleOtpChange = (index: number, raw: string) => {
    const clean = raw.replace(/\D/g, '');
    if (!clean) {
      setOtpDigits((prev) => {
        const next = [...prev];
        next[index] = '';
        return next;
      });
      return;
    }
    if (clean.length > 1) {
      const chars = clean.slice(0, 6).split('');
      setOtpDigits((prev) => {
        const next = [...prev];
        for (let i = 0; i < 6; i++) next[i] = chars[i] ?? '';
        return next;
      });
      otpInputRefs.current[Math.min(5, chars.length)]?.focus();
      return;
    }
    setOtpDigits((prev) => {
      const next = [...prev];
      next[index] = clean;
      return next;
    });
    if (index < 5) otpInputRefs.current[index + 1]?.focus();
  };

  const handleOtpKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace' && !otpDigits[index] && index > 0) {
      otpInputRefs.current[index - 1]?.focus();
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!otpStep) return;
    const code = otpDigits.join('');
    if (!/^\d{6}$/.test(code)) {
      setError('Vui lòng nhập đủ 6 chữ số xác minh.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const res = await apiFetch<AuthSuccessPayload>('/api/auth/verify-otp', {
        method: 'POST',
        body: JSON.stringify({ challengeId: otpStep.challengeId, code }),
      });
      toast.success(
        otpStep.authProvider === 'google'
          ? `Xác minh thành công! Đã đăng nhập tài khoản Google (${res.account.email})`
          : `Xác minh Gmail thành công! Chào mừng ${res.account.email}`
      );
      onSuccess(res.account);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };

  const handleResendOtp = async () => {
    if (!otpStep || resendCooldown > 0 || busy) return;
    setBusy(true);
    setError('');
    try {
      const res = await apiFetch<{
        ok: boolean;
        expiresInSec: number;
        deliveryChannel: 'resend' | 'brevo' | 'webhook' | 'preview';
        delivered: boolean;
        deliveryError?: string;
        previewCode?: string;
      }>('/api/auth/resend-otp', {
        method: 'POST',
        body: JSON.stringify({ challengeId: otpStep.challengeId }),
      });
      setOtpStep((prev) =>
        prev
          ? {
              ...prev,
              deliveryChannel: res.deliveryChannel,
              delivered: res.delivered,
              deliveryError: res.deliveryError,
              previewCode: res.previewCode,
            }
          : null
      );
      setOtpDigits(['', '', '', '', '', '']);
      setOtpSecondsLeft(res.expiresInSec || 600);
      setResendCooldown(25);
      toast.success('Đã gửi lại mã xác minh 6 chữ số mới!');
      otpInputRefs.current[0]?.focus();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };

  const formatTimer = (sec: number) => `${String(Math.floor(sec / 60)).padStart(2, '0')}:${String(sec % 60).padStart(2, '0')}`;

  const renderRecaptchaBlock = () => (
    <div className="auth-captcha-box">
      <div className="auth-captcha-head">
        <span>
          <ShieldCheck size={13} strokeWidth={1.7} /> Xác minh reCAPTCHA
        </span>
        <small className="mono">{authCfg.recaptchaMode === 'google' ? 'Google reCAPTCHA' : 'Anti-Bot Check'}</small>
      </div>
      {authCfg.recaptchaMode === 'google' ? (
        <div ref={recaptchaContainerRef} className="auth-recaptcha-slot" />
      ) : (
        <div className="auth-builtin-captcha">
          <label className="auth-captcha-check">
            <input
              type="checkbox"
              checked={builtinChecked}
              onChange={(e) => {
                setBuiltinChecked(e.target.checked);
                setError('');
              }}
            />
            <span>Tôi không phải người máy (reCAPTCHA)</span>
          </label>
          {builtinChecked && builtinCaptcha && (
            <div className="auth-captcha-challenge-row">
              <span className="auth-captcha-prompt mono">{builtinCaptcha.prompt}</span>
              <input
                type="text"
                inputMode="numeric"
                maxLength={4}
                placeholder="Kết quả"
                value={builtinAnswer}
                onChange={(e) => setBuiltinAnswer(e.target.value.replace(/[^\d-]/g, ''))}
              />
              <button
                type="button"
                className="quiet auth-captcha-refresh"
                onClick={() => void loadBuiltinCaptcha()}
                title="Đổi câu hỏi xác minh"
              >
                <RefreshCw size={13} strokeWidth={1.6} />
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );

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
          <span className="auth-eyebrow">
            {otpStep ? 'PROJECT MUSUBI · GMAIL VERIFICATION' : 'PROJECT MUSUBI · ACCOUNT'}
          </span>
          <h2>
            {otpStep
              ? 'Xác minh mã 6 chữ số'
              : accountTrack === 'google'
              ? 'Tài khoản Google'
              : mode === 'login'
              ? tr(lang, 'auth.loginTitle')
              : tr(lang, 'auth.registerTitle')}
          </h2>
        </div>
        {!embedded && onClose && (
          <button type="button" className="auth-close-btn" onClick={onClose} aria-label="Đóng">
            <X size={16} strokeWidth={1.5} />
          </button>
        )}
      </div>

      {otpStep ? (
        <form className="auth-otp-step" onSubmit={handleVerifyOtp}>
          <div className="auth-provider-pill-row">
            <span className={'auth-provider-pill ' + (otpStep.authProvider === 'google' ? 'google' : 'web')}>
              {otpStep.authProvider === 'google' ? 'TÀI KHOẢN GOOGLE (RIÊNG BIỆT)' : 'TÀI KHOẢN WEB (RIÊNG BIỆT)'}
            </span>
            <span className="mono muted" style={{ fontSize: 11 }}>
              Hết hạn sau {formatTimer(otpSecondsLeft)}
            </span>
          </div>

          <p className="auth-sub">
            Nhập mã xác minh 6 chữ số đã được gửi tới Gmail <strong>{otpStep.email}</strong> để hoàn tất đăng nhập.
          </p>

          {otpStep.delivered ? (
            <div className="auth-otp-status ok">
              <CheckCircle2 size={14} strokeWidth={1.7} />
              <span>Đã gửi email chứa mã xác minh 6 chữ số tới hộp thư Gmail của bạn (kiểm tra cả mục Spam nếu chưa thấy).</span>
            </div>
          ) : otpStep.previewCode ? (
            <div className="auth-otp-status preview">
              <KeyRound size={14} strokeWidth={1.7} />
              <div>
                <strong>Chế độ thử nghiệm (chưa cấu hình RESEND_API_KEY / BREVO_API_KEY):</strong>
                <div>
                  Mã xác minh của bạn là <code className="auth-otp-preview-code">{otpStep.previewCode}</code>
                </div>
              </div>
            </div>
          ) : otpStep.deliveryError ? (
            <div className="auth-error">Không thể gửi email OTP ({otpStep.deliveryError}). Hãy thử bấm Gửi lại mã.</div>
          ) : null}

          <div className="auth-otp-inputs" role="group" aria-label="Mã xác minh 6 chữ số">
            {otpDigits.map((digit, idx) => (
              <input
                key={idx}
                ref={(el) => {
                  otpInputRefs.current[idx] = el;
                }}
                type="text"
                inputMode="numeric"
                autoComplete={idx === 0 ? 'one-time-code' : 'off'}
                maxLength={6}
                value={digit}
                onChange={(e) => handleOtpChange(idx, e.target.value)}
                onKeyDown={(e) => handleOtpKeyDown(idx, e)}
                aria-label={`Chữ số ${idx + 1}`}
              />
            ))}
          </div>

          {error && <div className="auth-error">{error}</div>}

          <button type="submit" className="primary auth-submit-btn" disabled={busy || otpSecondsLeft === 0}>
            {busy ? 'Đang xác minh…' : 'Xác nhận mã 6 chữ số'}
          </button>

          <div className="auth-otp-actions">
            <button
              type="button"
              className="quiet"
              disabled={busy}
              onClick={() => {
                setOtpStep(null);
                setError('');
                resetCaptcha();
              }}
            >
              <ArrowLeft size={13} strokeWidth={1.6} /> Quay lại
            </button>
            <button
              type="button"
              className="quiet"
              disabled={busy || resendCooldown > 0}
              onClick={() => void handleResendOtp()}
            >
              <RefreshCw size={13} strokeWidth={1.6} />
              {resendCooldown > 0 ? `Gửi lại (${resendCooldown}s)` : 'Gửi lại mã'}
            </button>
          </div>
        </form>
      ) : (
        <>
          <p className="auth-sub">
            {mode === 'register' && hasAnonProgress && lang !== 'en'
              ? 'Tạo tài khoản để đồng bộ toàn bộ thư viện 5 phân hệ (Anime, Manga, VN, Địa điểm, Âm nhạc) và Playlist riêng trên mọi thiết bị.'
              : tr(lang, 'auth.modalSub')}
          </p>

          {/* Explicit separation: Web Account vs Google Account */}
          <div className="auth-track-switch" role="tablist" aria-label="Loại tài khoản">
            <button
              type="button"
              role="tab"
              aria-selected={accountTrack === 'web'}
              className={accountTrack === 'web' ? 'active' : ''}
              onClick={() => {
                setAccountTrack('web');
                setError('');
              }}
            >
              <Mail size={13} strokeWidth={1.6} /> Tài khoản Web
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={accountTrack === 'google'}
              className={accountTrack === 'google' ? 'active' : ''}
              onClick={() => {
                setAccountTrack('google');
                setError('');
              }}
            >
              <ShieldCheck size={13} strokeWidth={1.6} /> Tài khoản Google
            </button>
          </div>

          <div className="auth-isolation-note">
            Tài khoản <strong>Web</strong> và tài khoản <strong>Google</strong> được tách biệt hoàn toàn (dữ liệu, Taste DNA &amp; thư viện riêng) ngay cả khi sử dụng cùng một địa chỉ Gmail.
          </div>

          {accountTrack === 'google' ? (
            <div className="auth-google-section">
              {renderRecaptchaBlock()}
              {authCfg.googleClientId ? (
                <div className="auth-google-box">
                  <div ref={googleBtnRef} className="auth-google-slot" />
                  {!googleReady && <small className="muted">Loading Google Sign-In…</small>}
                  <small className="muted" style={{ textAlign: 'center', fontSize: 11.5 }}>
                    Sau khi xác thực Google, hệ thống sẽ gửi mã xác minh 6 chữ số đến Gmail của bạn.
                  </small>
                </div>
              ) : (
                <div className="auth-error">
                  Đăng nhập Google hiện chưa được kích hoạt trên máy chủ này. Bạn có thể chuyển sang tab <strong>Tài khoản Web</strong> để đăng ký/đăng nhập bằng Gmail.
                </div>
              )}
              {error && <div className="auth-error">{error}</div>}
            </div>
          ) : (
            <>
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
                    <Mail size={12} strokeWidth={1.5} /> Email (Gmail sẽ yêu cầu mã xác minh 6 chữ số)
                  </span>
                  <input
                    type="email"
                    required
                    autoComplete="email"
                    placeholder="you@gmail.com"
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

                {renderRecaptchaBlock()}

                {error && <div className="auth-error">{error}</div>}

                <button type="submit" className="primary auth-submit-btn" disabled={busy}>
                  {busy ? tr(lang, 'auth.busy') : mode === 'login' ? tr(lang, 'auth.submitLogin') : tr(lang, 'auth.submitRegister')}
                </button>
              </form>
            </>
          )}
        </>
      )}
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
