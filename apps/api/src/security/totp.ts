import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { SECURITY_POLICY } from '@caseno/config';

const BASE32_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

export function base32Encode(buffer: Buffer): string {
  let bits = 0;
  let value = 0;
  let output = '';

  for (const byte of buffer) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      output += BASE32_ALPHABET[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }

  if (bits > 0) {
    output += BASE32_ALPHABET[(value << (5 - bits)) & 31];
  }

  return output;
}

export function base32Decode(input: string): Buffer {
  const clean = input.toUpperCase().replace(/=+$/g, '').replace(/\s+/g, '');
  let bits = 0;
  let value = 0;
  const bytes: number[] = [];

  for (const char of clean) {
    const idx = BASE32_ALPHABET.indexOf(char);
    if (idx === -1) {
      throw new Error('Invalid Base32 character in TOTP secret.');
    }
    value = (value << 5) | idx;
    bits += 5;
    if (bits >= 8) {
      bytes.push((value >>> (bits - 8)) & 255);
      bits -= 8;
    }
  }

  return Buffer.from(bytes);
}

export function generateTotpSecretBase32(): string {
  return base32Encode(randomBytes(20));
}

export function buildOtpAuthUri(params: {
  issuer: string;
  accountName: string;
  secretBase32: string;
}): string {
  const label = `${encodeURIComponent(params.issuer)}:${encodeURIComponent(params.accountName)}`;
  const query = new URLSearchParams({
    secret: params.secretBase32,
    issuer: params.issuer,
    algorithm: 'SHA1',
    digits: String(SECURITY_POLICY.mfa.digits),
    period: String(SECURITY_POLICY.mfa.periodSeconds),
  });
  return `otpauth://totp/${label}?${query.toString()}`;
}

export function generateTotpForStep(secretBase32: string, step: bigint): string {
  const secretBytes = base32Decode(secretBase32);
  const counterBuffer = Buffer.alloc(8);
  counterBuffer.writeBigUInt64BE(step, 0);

  const hmac = createHmac('sha1', secretBytes).update(counterBuffer).digest();
  const offset = (hmac[hmac.length - 1] ?? 0) & 0x0f;
  const binary =
    (((hmac[offset] ?? 0) & 0x7f) << 24) |
    (((hmac[offset + 1] ?? 0) & 0xff) << 16) |
    (((hmac[offset + 2] ?? 0) & 0xff) << 8) |
    ((hmac[offset + 3] ?? 0) & 0xff);

  const otp = binary % 10 ** SECURITY_POLICY.mfa.digits;
  return String(otp).padStart(SECURITY_POLICY.mfa.digits, '0');
}

export function verifyTotpCode(params: {
  secretBase32: string;
  code: string;
  lastUsedStep: bigint | null;
  nowMs?: number;
}): { valid: true; step: bigint } | { valid: false } {
  const trimmed = params.code.trim();
  if (!/^\d{6}$/.test(trimmed)) {
    return { valid: false };
  }

  const nowSeconds = Math.floor((params.nowMs ?? Date.now()) / 1000);
  const currentStep = BigInt(Math.floor(nowSeconds / SECURITY_POLICY.mfa.periodSeconds));
  const window = BigInt(SECURITY_POLICY.mfa.windowSteps);
  const providedBuf = Buffer.from(trimmed, 'utf8');

  let matchedStep: bigint | null = null;

  for (let offset = -window; offset <= window; offset += 1n) {
    const candidateStep = currentStep + offset;
    if (candidateStep < 0n) {
      continue;
    }

    const expectedCode = generateTotpForStep(params.secretBase32, candidateStep);
    const expectedBuf = Buffer.from(expectedCode, 'utf8');
    if (
      providedBuf.length === expectedBuf.length &&
      timingSafeEqual(providedBuf, expectedBuf)
    ) {
      matchedStep = candidateStep;
    }
  }

  if (matchedStep === null) {
    return { valid: false };
  }

  // Replay protection: never allow reusing the same or older TOTP time step
  if (params.lastUsedStep !== null && matchedStep <= params.lastUsedStep) {
    return { valid: false };
  }

  return { valid: true, step: matchedStep };
}
