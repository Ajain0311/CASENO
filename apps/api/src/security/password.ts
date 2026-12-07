import { randomBytes, timingSafeEqual } from 'node:crypto';
import { argon2idAsync } from '@noble/hashes/argon2.js';
import { SECURITY_POLICY } from '@caseno/config';

const { memoryCostKiB, timeCost, parallelism, hashLength, saltLength } =
  SECURITY_POLICY.password.argon2;

export async function hashPassword(plainPassword: string): Promise<string> {
  const salt = randomBytes(saltLength);
  const derived = await argon2idAsync(
    Buffer.from(plainPassword, 'utf8'),
    salt,
    {
      m: memoryCostKiB,
      t: timeCost,
      p: parallelism,
      dkLen: hashLength,
    },
  );

  const saltB64 = salt.toString('base64');
  const hashB64 = Buffer.from(derived).toString('base64');
  return `$argon2id$v=19$m=${memoryCostKiB},t=${timeCost},p=${parallelism}$${saltB64}$${hashB64}`;
}

export async function verifyPassword(
  plainPassword: string,
  storedHash: string,
): Promise<boolean> {
  const parts = storedHash.split('$');
  if (parts.length !== 6 || parts[1] !== 'argon2id' || parts[2] !== 'v=19') {
    return false;
  }

  const paramPart = parts[3] ?? '';
  const saltPart = parts[4] ?? '';
  const hashPart = parts[5] ?? '';

  const paramMap = new Map<string, number>();
  for (const segment of paramPart.split(',')) {
    const [k, v] = segment.split('=');
    if (k && v) {
      const parsed = Number(v);
      if (Number.isInteger(parsed) && parsed > 0) {
        paramMap.set(k, parsed);
      }
    }
  }

  const m = paramMap.get('m');
  const t = paramMap.get('t');
  const p = paramMap.get('p');
  if (!m || !t || !p || m > 262144 || t > 10 || p > 4) {
    return false;
  }

  const salt = Buffer.from(saltPart, 'base64');
  const expectedHash = Buffer.from(hashPart, 'base64');
  if (salt.length < 8 || expectedHash.length < 16) {
    return false;
  }

  const derived = await argon2idAsync(
    Buffer.from(plainPassword, 'utf8'),
    salt,
    {
      m,
      t,
      p,
      dkLen: expectedHash.length,
    },
  );

  const derivedBuf = Buffer.from(derived);
  if (derivedBuf.length !== expectedHash.length) {
    return false;
  }

  return timingSafeEqual(derivedBuf, expectedHash);
}

const DUMMY_SALT = Buffer.from('caseno-dummy-timing-salt-16b', 'utf8').subarray(0, 16);

export async function verifyDummyPassword(plainPassword: string): Promise<void> {
  await argon2idAsync(Buffer.from(plainPassword, 'utf8'), DUMMY_SALT, {
    m: memoryCostKiB,
    t: timeCost,
    p: parallelism,
    dkLen: hashLength,
  });
}
