import { createHash, createHmac, randomBytes, randomInt, timingSafeEqual } from 'node:crypto';

export type RecaptchaMode = 'google' | 'builtin';

export interface AuthSecurityConfig {
  recaptchaMode: RecaptchaMode;
  recaptchaSiteKey: string | null;
  emailDeliveryConfigured: boolean;
  emailProviderName: 'resend' | 'brevo' | 'webhook' | 'preview';
}

const BUILTIN_CAPTCHA_SECRET =
  process.env.CAPTCHA_SECRET?.trim() ||
  process.env.RECAPTCHA_SECRET_KEY?.trim() ||
  process.env.DATABASE_URL?.trim() ||
  randomBytes(32).toString('hex');

export function isGmailAddress(email: string): boolean {
  const norm = email.trim().toLowerCase();
  return norm.endsWith('@gmail.com') || norm.endsWith('@googlemail.com');
}

export function getAuthSecurityConfig(): AuthSecurityConfig {
  const siteKey = process.env.RECAPTCHA_SITE_KEY?.trim() || null;
  const secretKey = process.env.RECAPTCHA_SECRET_KEY?.trim() || null;
  const recaptchaMode: RecaptchaMode = siteKey && secretKey ? 'google' : 'builtin';

  const resendKey = process.env.RESEND_API_KEY?.trim();
  const brevoKey = process.env.BREVO_API_KEY?.trim();
  const webhookUrl = process.env.EMAIL_WEBHOOK_URL?.trim();
  const emailProviderName = resendKey
    ? 'resend'
    : brevoKey
    ? 'brevo'
    : webhookUrl
    ? 'webhook'
    : 'preview';

  return {
    recaptchaMode,
    recaptchaSiteKey: recaptchaMode === 'google' ? siteKey : null,
    emailDeliveryConfigured: emailProviderName !== 'preview',
    emailProviderName,
  };
}

/** Generate a 6-digit cryptographically secure numeric OTP string. */
export function generateSixDigitOtp(): string {
  return String(randomInt(100000, 1000000));
}

export function hashOtpCode(challengeId: string, code: string): string {
  return createHash('sha256').update(`${challengeId}:${code.trim()}`).digest('hex');
}

export function verifyOtpCodeHash(challengeId: string, inputCode: string, expectedHash: string): boolean {
  const clean = inputCode.replace(/\s+/g, '');
  if (!/^\d{6}$/.test(clean)) return false;
  const actual = Buffer.from(hashOtpCode(challengeId, clean), 'hex');
  const expected = Buffer.from(expectedHash, 'hex');
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

/** Create a short-lived HMAC-signed built-in CAPTCHA challenge (fallback when RECAPTCHA_* keys are not configured). */
export function createBuiltinCaptchaChallenge(): {
  challengeToken: string;
  prompt: string;
  expiresInSec: number;
} {
  const a = randomInt(2, 10);
  const b = randomInt(1, 10);
  const answer = a + b;
  const exp = Math.floor(Date.now() / 1000) + 300;
  const nonce = randomBytes(8).toString('hex');
  const payload = Buffer.from(JSON.stringify({ answer, exp, nonce })).toString('base64url');
  const sig = createHmac('sha256', BUILTIN_CAPTCHA_SECRET).update(payload).digest('base64url');
  return {
    challengeToken: `${payload}.${sig}`,
    prompt: `${a} + ${b} = ?`,
    expiresInSec: 300,
  };
}

export function verifyBuiltinCaptcha(challengeToken: string, answerInput: string): boolean {
  const parts = challengeToken.split('.');
  if (parts.length !== 2) return false;
  const [payload, sig] = parts;
  const expectedSig = createHmac('sha256', BUILTIN_CAPTCHA_SECRET).update(payload).digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !timingSafeEqual(sigBuf, expBuf)) return false;
  try {
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as {
      answer?: number;
      exp?: number;
    };
    if (typeof parsed.exp !== 'number' || parsed.exp < Math.floor(Date.now() / 1000)) return false;
    const numeric = Number(answerInput.trim());
    return Number.isInteger(numeric) && numeric === parsed.answer;
  } catch {
    return false;
  }
}

export async function verifyRecaptchaSubmission(input: {
  recaptchaToken?: string;
  captchaChallengeToken?: string;
  captchaAnswer?: string;
  remoteIp?: string;
}): Promise<{ ok: boolean; error?: string }> {
  const cfg = getAuthSecurityConfig();
  if (cfg.recaptchaMode === 'google') {
    const token = (input.recaptchaToken || '').trim();
    if (!token) {
      return { ok: false, error: 'Vui lòng hoàn thành xác minh reCAPTCHA trước khi tiếp tục.' };
    }
    const secret = process.env.RECAPTCHA_SECRET_KEY!.trim();
    const form = new URLSearchParams({ secret, response: token });
    if (input.remoteIp) form.set('remoteip', input.remoteIp);
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 7000);
    try {
      const res = await fetch('https://www.google.com/recaptcha/api/siteverify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: form.toString(),
        signal: ctrl.signal,
      });
      if (!res.ok) {
        return { ok: false, error: 'Không thể kết nối máy chủ reCAPTCHA. Vui lòng thử lại.' };
      }
      const data = (await res.json()) as { success?: boolean; 'error-codes'?: string[] };
      if (!data.success) {
        return { ok: false, error: 'Xác minh reCAPTCHA thất bại hoặc đã hết hạn. Vui lòng tích lại.' };
      }
      return { ok: true };
    } catch {
      return { ok: false, error: 'Kết nối xác minh reCAPTCHA bị gián đoạn. Vui lòng thử lại.' };
    } finally {
      clearTimeout(timer);
    }
  }

  // Built-in HMAC-signed CAPTCHA fallback when RECAPTCHA_SITE_KEY / RECAPTCHA_SECRET_KEY are unset
  if (!input.captchaChallengeToken || !input.captchaAnswer) {
    return { ok: false, error: 'Vui lòng hoàn thành bước xác minh không phải người máy (CAPTCHA).' };
  }
  const ok = verifyBuiltinCaptcha(input.captchaChallengeToken, input.captchaAnswer);
  if (!ok) {
    return { ok: false, error: 'Mã xác minh CAPTCHA chưa đúng hoặc đã hết hạn. Vui lòng thử lại.' };
  }
  return { ok: true };
}

export interface EmailOtpDeliveryResult {
  delivered: boolean;
  channel: 'resend' | 'brevo' | 'webhook' | 'preview';
  previewCode?: string;
  error?: string;
}

/** Deliver a 6-digit verification code to the user's Gmail via Resend, Brevo, or Webhook (zero npm deps). */
export async function deliverOtpEmail(input: {
  toEmail: string;
  code: string;
  provider: 'local' | 'google';
  purpose: 'login' | 'register' | 'google';
}): Promise<EmailOtpDeliveryResult> {
  const accountLabel = input.provider === 'google' ? 'Google Account (Project Musubi)' : 'Web Account (Project Musubi)';
  const subject = `[Project Musubi] Mã xác minh 6 chữ số: ${input.code}`;
  const textBody = [
    `Xin chào,`,
    ``,
    `Mã xác minh 6 chữ số cho ${accountLabel} của bạn là: ${input.code}`,
    ``,
    `Mã có hiệu lực trong 10 phút. Nếu bạn không thực hiện yêu cầu đăng nhập này, vui lòng bỏ qua email này.`,
    ``,
    `— Project Musubi`,
  ].join('\n');
  const htmlBody = `
    <div style="font-family:Inter,Arial,sans-serif;max-width:480px;margin:0 auto;padding:24px;background:#111114;color:#f4f2ec;border:1px solid #2b2b32;">
      <div style="font-size:11px;letter-spacing:0.16em;color:#d94c3a;text-transform:uppercase;margin-bottom:8px;">PROJECT MUSUBI · SECURITY VERIFICATION</div>
      <h2 style="margin:0 0 12px;font-size:20px;font-weight:600;color:#ffffff;">Mã xác minh đăng nhập</h2>
      <p style="margin:0 0 16px;font-size:14px;line-height:1.5;color:#c9c6be;">
        Sử dụng mã 6 chữ số bên dưới để xác minh cho <strong>${accountLabel}</strong> (${input.toEmail}):
      </p>
      <div style="font-family:'JetBrains Mono',Consolas,monospace;font-size:32px;letter-spacing:0.32em;font-weight:700;text-align:center;padding:16px 12px;background:#1a1a20;border:1px solid #d94c3a;color:#ffffff;margin-bottom:16px;">
        ${input.code}
      </div>
      <p style="margin:0;font-size:12px;color:#9b9890;">Mã có hiệu lực trong 10 phút. Không chia sẻ mã này cho bất kỳ ai.</p>
    </div>
  `.trim();

  const resendKey = process.env.RESEND_API_KEY?.trim();
  const brevoKey = process.env.BREVO_API_KEY?.trim();
  const webhookUrl = process.env.EMAIL_WEBHOOK_URL?.trim();
  const fromEmail = process.env.EMAIL_FROM?.trim() || 'Project Musubi <onboarding@resend.dev>';

  if (resendKey) {
    try {
      const res = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${resendKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: fromEmail,
          to: [input.toEmail],
          subject,
          text: textBody,
          html: htmlBody,
        }),
      });
      if (res.ok) return { delivered: true, channel: 'resend' };
      const errTxt = await res.text().catch(() => '');
      return { delivered: false, channel: 'resend', error: `Resend HTTP ${res.status}: ${errTxt.slice(0, 140)}` };
    } catch (e) {
      return { delivered: false, channel: 'resend', error: e instanceof Error ? e.message : String(e) };
    }
  }

  if (brevoKey) {
    try {
      const senderEmail = fromEmail.match(/<([^>]+)>/)?.[1] || fromEmail;
      const senderName = fromEmail.replace(/<[^>]+>/, '').trim() || 'Project Musubi';
      const res = await fetch('https://api.brevo.com/v3/smtp/email', {
        method: 'POST',
        headers: {
          'api-key': brevoKey,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          sender: { name: senderName, email: senderEmail },
          to: [{ email: input.toEmail }],
          subject,
          textContent: textBody,
          htmlContent: htmlBody,
        }),
      });
      if (res.ok) return { delivered: true, channel: 'brevo' };
      const errTxt = await res.text().catch(() => '');
      return { delivered: false, channel: 'brevo', error: `Brevo HTTP ${res.status}: ${errTxt.slice(0, 140)}` };
    } catch (e) {
      return { delivered: false, channel: 'brevo', error: e instanceof Error ? e.message : String(e) };
    }
  }

  if (webhookUrl) {
    try {
      const secret = process.env.EMAIL_WEBHOOK_SECRET?.trim();
      const res = await fetch(webhookUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(secret ? { 'x-webhook-secret': secret } : {}),
        },
        body: JSON.stringify({
          to: input.toEmail,
          subject,
          code: input.code,
          text: textBody,
          html: htmlBody,
          provider: input.provider,
        }),
      });
      if (res.ok) return { delivered: true, channel: 'webhook' };
      return { delivered: false, channel: 'webhook', error: `Webhook HTTP ${res.status}` };
    } catch (e) {
      return { delivered: false, channel: 'webhook', error: e instanceof Error ? e.message : String(e) };
    }
  }

  // No real email provider configured yet: return preview code so user can verify immediately in dev/staging
  return {
    delivered: false,
    channel: 'preview',
    previewCode: input.code,
  };
}
