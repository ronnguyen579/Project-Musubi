import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createBuiltinCaptchaChallenge,
  generateSixDigitOtp,
  hashOtpCode,
  isGmailAddress,
  verifyBuiltinCaptcha,
  verifyOtpCodeHash,
  verifyRecaptchaSubmission,
} from '../apps/api/src/authSecurity.ts';

test('isGmailAddress accurately detects Gmail and Googlemail addresses', () => {
  assert.equal(isGmailAddress('User@Gmail.com'), true);
  assert.equal(isGmailAddress('hello@googlemail.com'), true);
  assert.equal(isGmailAddress('student@hcmus.edu.vn'), false);
  assert.equal(isGmailAddress('fake@notgmail.com'), false);
});

test('6-digit OTP generator and timing-safe hash verifier work correctly', () => {
  const challengeId = '11111111-2222-3333-4444-555555555555';
  const code = generateSixDigitOtp();
  assert.match(code, /^\d{6}$/);
  const h = hashOtpCode(challengeId, code);
  assert.equal(verifyOtpCodeHash(challengeId, code, h), true);
  assert.equal(verifyOtpCodeHash(challengeId, '000000', h), code === '000000');
  assert.equal(verifyOtpCodeHash('99999999-2222-3333-4444-555555555555', code, h), false);
  assert.equal(verifyOtpCodeHash(challengeId, '12345', h), false);
});

test('Built-in HMAC-signed CAPTCHA challenge verifies right answer and rejects tampering', async () => {
  const ch = createBuiltinCaptchaChallenge();
  assert.match(ch.prompt, /^\d+ \+ \d+ = \?$/);
  const [a, b] = ch.prompt.match(/\d+/g)!.map(Number);
  const answer = String(a + b);
  assert.equal(verifyBuiltinCaptcha(ch.challengeToken, answer), true);
  assert.equal(verifyBuiltinCaptcha(ch.challengeToken, String(a + b + 1)), false);
  assert.equal(verifyBuiltinCaptcha(ch.challengeToken + 'x', answer), false);

  const ok = await verifyRecaptchaSubmission({
    captchaChallengeToken: ch.challengeToken,
    captchaAnswer: answer,
  });
  assert.equal(ok.ok, true);

  const bad = await verifyRecaptchaSubmission({
    captchaChallengeToken: ch.challengeToken,
    captchaAnswer: '999',
  });
  assert.equal(bad.ok, false);
});
