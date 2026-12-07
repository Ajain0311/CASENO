import 'dotenv/config';
import assert from 'node:assert/strict';
import {
  createPlayerSchema,
  updateOwnAdminProfileSchema,
  updatePlayerProfileSchema,
} from '@caseno/validation';
import { computeEffectivePlayerStatus } from '../utils/account-helpers.js';

async function verifyPhase4ValidationAndHelpers(): Promise<void> {
  console.log('1. Verifying strict Admin/Player Zod schemas reject unknown or privileged fields...');
  const forgedRoleAttempt = createPlayerSchema.safeParse({
    username: 'player_one',
    displayName: 'Player One',
    generateTemporaryPassword: true,
    role: 'SUPER_ADMIN',
  });
  assert.equal(
    forgedRoleAttempt.success,
    false,
    'createPlayerSchema must reject unauthorized role field',
  );

  const forgedParentAttempt = createPlayerSchema.safeParse({
    username: 'player_one',
    displayName: 'Player One',
    generateTemporaryPassword: true,
    parentUserId: '00000000-0000-4000-8000-000000000001',
  });
  assert.equal(
    forgedParentAttempt.success,
    false,
    'createPlayerSchema must reject client-supplied parentUserId',
  );

  const forgedProfileStatus = updateOwnAdminProfileSchema.safeParse({
    displayName: 'Admin One',
    status: 'ACTIVE',
    role: 'SUPER_ADMIN',
  });
  assert.equal(
    forgedProfileStatus.success,
    false,
    'updateOwnAdminProfileSchema must reject status and role escalation fields',
  );

  const validPlayerUpdate = updatePlayerProfileSchema.safeParse({
    displayName: 'Player Updated',
    email: null,
    mobileNumber: '+15551234567',
    adminNotes: 'Verified profile update',
  });
  assert.equal(validPlayerUpdate.success, true);

  assert.equal(
    computeEffectivePlayerStatus('ACTIVE', 'SUSPENDED'),
    'SUSPENDED_BY_ADMIN',
  );
  assert.equal(computeEffectivePlayerStatus('SUSPENDED', 'ACTIVE'), 'SUSPENDED');
  console.log('   OK: Strict validation schemas and effectiveStatus rules passed.');
}

async function verifyFailClosedAdminRoutes(): Promise<void> {
  console.log('2. Verifying fail-closed /api/admin/* endpoints without DB...');
  if (!process.env.AUTH_SECRET || process.env.AUTH_SECRET.length < 32) {
    process.env.AUTH_SECRET = 'phase4-local-verification-secret-at-least-32-chars';
  }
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

    for (const path of [
      '/api/admin/dashboard',
      '/api/admin/players',
      '/api/admin/profile',
      '/api/admin/activity',
      '/api/admin/settings',
    ]) {
      const res = await fetch(`${baseUrl}${path}`);
      assert.equal(res.status, 503, `${path} must fail closed with 503 without DB`);
      const json = (await res.json()) as { success: boolean; error: { code: string } };
      assert.equal(json.success, false);
      assert.equal(json.error.code, 'DATABASE_UNCONFIGURED');
    }
    console.log('   OK: All /api/admin/* routes fail closed when DB is unconfigured.');
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    if (prevDbUrl === undefined) {
      delete process.env.DATABASE_URL;
    } else {
      process.env.DATABASE_URL = prevDbUrl;
    }
  }
}

async function main(): Promise<void> {
  await verifyPhase4ValidationAndHelpers();
  await verifyFailClosedAdminRoutes();
  console.log('\nPhase 4 local validation, isolation schema, and fail-closed API checks passed.');
  console.log('Database-dependent checks remain pending in docs/PENDING_VERIFICATION.md.');
}

main().catch((err) => {
  console.error('Phase 4 verification failed:', err);
  process.exit(1);
});
