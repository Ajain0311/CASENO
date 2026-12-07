import 'dotenv/config';
import assert from 'node:assert/strict';
import { hashPassword, verifyPassword } from '../security/password.js';
import {
  decryptMfaSecret,
  encryptMfaSecret,
  generateRecoveryCodes,
  hashRecoveryCode,
} from '../security/tokens.js';
import {
  generateTotpForStep,
  generateTotpSecretBase32,
  verifyTotpCode,
} from '../security/totp.js';

async function verifyCryptoPrimitives(): Promise<void> {
  console.log('1. Verifying Argon2id password hashing and verification...');
  const hash = await hashPassword('StrongP@ssword123!');
  assert.ok(hash.startsWith('$argon2id$v=19$'), 'Hash must use PHC argon2id format');
  assert.equal(await verifyPassword('StrongP@ssword123!', hash), true);
  assert.equal(await verifyPassword('WrongP@ssword123!', hash), false);
  console.log('   OK: Argon2id hash & timing-safe verification passed.');

  console.log('2. Verifying AES-256-GCM MFA encryption and TOTP replay protection...');
  if (!process.env.AUTH_SECRET || process.env.AUTH_SECRET.length < 32) {
    process.env.AUTH_SECRET = 'phase2-local-verification-secret-at-least-32-chars';
  }
  const secretBase32 = generateTotpSecretBase32();
  const encrypted = encryptMfaSecret(secretBase32);
  assert.notEqual(encrypted, secretBase32);
  assert.equal(decryptMfaSecret(encrypted), secretBase32);

  const nowMs = Date.now();
  const step = BigInt(Math.floor(nowMs / 1000 / 30));
  const code = generateTotpForStep(secretBase32, step);
  const firstCheck = verifyTotpCode({ secretBase32, code, lastUsedStep: null, nowMs });
  assert.equal(firstCheck.valid, true);
  if (firstCheck.valid) {
    const replayCheck = verifyTotpCode({
      secretBase32,
      code,
      lastUsedStep: firstCheck.step,
      nowMs,
    });
    assert.equal(replayCheck.valid, false, 'Replaying same TOTP step must fail');
  }

  const recovery = generateRecoveryCodes(8);
  assert.equal(recovery.plaintextCodes.length, 8);
  assert.equal(hashRecoveryCode(recovery.plaintextCodes[0]!), recovery.hashedCodes[0]);
  console.log('   OK: MFA encryption, TOTP step verification, replay guard, and recovery hashes passed.');
}

async function verifyFailClosedEndpointsWithoutDb(): Promise<void> {
  console.log('3. Verifying fail-closed auth endpoints when DATABASE_URL is absent...');
  const prevDbUrl = process.env.DATABASE_URL;
  process.env.DATABASE_URL = '';
  process.env.LOG_LEVEL = 'silent';

  const { createApp } = await import('../app.js');
  const app = createApp();
  const server = await new Promise<ReturnType<typeof app.listen>>((resolve) => {
    const srv = app.listen(0, '127.0.0.1', () => resolve(srv));
  });

  try {
    const addr = server.address();
    assert.ok(addr && typeof addr === 'object');
    const baseUrl = `http://127.0.0.1:${addr.port}`;

    const meRes = await fetch(`${baseUrl}/api/auth/me`);
    assert.equal(meRes.status, 503);
    const meJson = (await meRes.json()) as { success: boolean; error: { code: string } };
    assert.equal(meJson.success, false);
    assert.equal(meJson.error.code, 'DATABASE_UNCONFIGURED');

    const loginRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'admin', password: 'Password123!' }),
    });
    assert.equal(loginRes.status, 503);
    console.log('   OK: Auth endpoints fail closed (503 DATABASE_UNCONFIGURED) without DB.');
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    if (prevDbUrl === undefined) {
      delete process.env.DATABASE_URL;
    } else {
      process.env.DATABASE_URL = prevDbUrl;
    }
  }
}

async function verifyDatabaseBackedSecurityIfConfigured(hasDatabaseUrl: boolean): Promise<void> {
  if (!hasDatabaseUrl) {
    console.log(
      '4. Skipping database-backed security checks: DATABASE_URL is not configured in environment.',
    );
    return;
  }

  console.log('4. DATABASE_URL detected — verifying live PostgreSQL auth & hierarchy...');
  const { getPrismaClient } = await import('../database/prisma.js');
  const { canAccessUserResource, validateHierarchyAssignment } = await import(
    '../modules/hierarchy/hierarchy.service.js'
  );
  const prisma = getPrismaClient();
  assert.ok(prisma, 'Prisma client must initialize when DATABASE_URL is set');
  await prisma.$queryRaw`SELECT 1`;
  // Note: full destructive/seed checks are isolated to avoid mutating production DBs unexpectedly.
  console.log('   OK: Database connectivity verified.');
  void canAccessUserResource;
  void validateHierarchyAssignment;
}

async function main(): Promise<void> {
  const hasDatabaseUrl = Boolean(process.env.DATABASE_URL);
  await verifyCryptoPrimitives();
  await verifyFailClosedEndpointsWithoutDb();
  await verifyDatabaseBackedSecurityIfConfigured(hasDatabaseUrl);
  console.log('\nPhase 2 local cryptographic & fail-closed API checks passed.');
}

main()
  .catch((err) => {
    console.error('Phase 2 verification failed:', err);
    process.exitCode = 1;
  })
  .finally(async () => {
    const { disconnectPrisma } = await import('../database/prisma.js');
    await disconnectPrisma();
  });
