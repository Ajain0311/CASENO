import {
  createCipheriv,
  createDecipheriv,
  createHmac,
  hkdfSync,
  randomBytes,
  timingSafeEqual,
} from 'node:crypto';
import { getServerEnv } from '../config/index.js';
import { AppError } from '../utils/errors.js';

const RECOVERY_CODE_ALPHABET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';

function getAuthSecretBytes(): Buffer {
  const env = getServerEnv();
  if (!env.AUTH_SECRET || env.AUTH_SECRET.length < 32) {
    throw new AppError(
      503,
      'AUTH_MISCONFIGURED',
      'AUTH_SECRET must be configured with at least 32 characters.',
    );
  }
  return Buffer.from(env.AUTH_SECRET, 'utf8');
}

function getMfaEncryptionKey(): Buffer {
  const env = getServerEnv();
  const baseSecret = env.MFA_ENCRYPTION_KEY
    ? Buffer.from(env.MFA_ENCRYPTION_KEY, 'utf8')
    : getAuthSecretBytes();

  if (baseSecret.length < 32) {
    throw new AppError(
      503,
      'AUTH_MISCONFIGURED',
      'MFA encryption key material must be at least 32 characters.',
    );
  }

  const derived = hkdfSync(
    'sha256',
    baseSecret,
    Buffer.alloc(0),
    Buffer.from('caseno-mfa-totp-aes256gcm-v1', 'utf8'),
    32,
  );
  return Buffer.from(derived);
}

export function generateOpaqueToken(byteLength = 32): string {
  return randomBytes(byteLength).toString('base64url');
}

export function hashToken(rawToken: string): string {
  return createHmac('sha256', getAuthSecretBytes())
    .update(rawToken, 'utf8')
    .digest('hex');
}

export function deriveCsrfToken(sessionId: string): string {
  return createHmac('sha256', getAuthSecretBytes())
    .update(`caseno-csrf-v1:${sessionId}`, 'utf8')
    .digest('base64url');
}

export function constantTimeEqualHex(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) {
    return false;
  }
  return timingSafeEqual(bufA, bufB);
}

export function encryptMfaSecret(plainSecret: string): string {
  const key = getMfaEncryptionKey();
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([
    cipher.update(plainSecret, 'utf8'),
    cipher.final(),
  ]);
  const tag = cipher.getAuthTag();
  return `v1.${iv.toString('base64')}.${tag.toString('base64')}.${encrypted.toString('base64')}`;
}

export function decryptMfaSecret(encoded: string): string {
  const parts = encoded.split('.');
  if (parts.length !== 4 || parts[0] !== 'v1') {
    throw new AppError(500, 'MFA_DECRYPT_FAILED', 'Invalid encrypted MFA secret format.');
  }

  const iv = Buffer.from(parts[1] ?? '', 'base64');
  const tag = Buffer.from(parts[2] ?? '', 'base64');
  const ciphertext = Buffer.from(parts[3] ?? '', 'base64');

  const key = getMfaEncryptionKey();
  const decipher = createDecipheriv('aes-256-gcm', key, iv);
  decipher.setAuthTag(tag);

  const decrypted = Buffer.concat([decipher.update(ciphertext), decipher.final()]);
  return decrypted.toString('utf8');
}

export function generateRecoveryCodes(count: number): {
  plaintextCodes: string[];
  hashedCodes: string[];
} {
  const plaintextCodes: string[] = [];
  const hashedCodes: string[] = [];

  for (let i = 0; i < count; i += 1) {
    const bytes = randomBytes(12);
    let raw = '';
    for (let j = 0; j < 12; j += 1) {
      const byte = bytes[j] ?? 0;
      raw += RECOVERY_CODE_ALPHABET[byte % RECOVERY_CODE_ALPHABET.length];
    }
    const formatted = `${raw.slice(0, 4)}-${raw.slice(4, 8)}-${raw.slice(8, 12)}`;
    plaintextCodes.push(formatted);
    hashedCodes.push(hashToken(`recovery:${formatted}`));
  }

  return { plaintextCodes, hashedCodes };
}

export function hashRecoveryCode(code: string): string {
  return hashToken(`recovery:${code.trim().toUpperCase()}`);
}
