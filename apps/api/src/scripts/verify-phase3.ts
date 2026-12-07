import 'dotenv/config';
import assert from 'node:assert/strict';
import {
  BUSINESS_SETTINGS_DEFINITIONS,
  getSettingDefinition,
} from '@caseno/config';
import {
  createAdminSchema,
  createGameCatalogSchema,
  updateBusinessSettingSchema,
} from '@caseno/validation';
import { generateSecureTemporaryPassword } from '../modules/super-admin/super-admin.utils.js';

async function verifyPhase3ConfigAndSchemas(): Promise<void> {
  console.log('1. Verifying typed business settings registry...');
  assert.ok(BUSINESS_SETTINGS_DEFINITIONS.length >= 30, 'Expected full business settings registry');
  assert.equal(getSettingDefinition('unregistered.fake_key'), undefined);
  const maintenanceDef = getSettingDefinition('general.maintenance_mode');
  assert.ok(maintenanceDef && maintenanceDef.isPublic === true);
  const maxPlayersDef = getSettingDefinition('account.max_players_per_admin');
  assert.ok(maxPlayersDef && maxPlayersDef.isPublic === false);
  console.log('   OK: Typed configuration registry enforces registered keys and visibility.');

  console.log('2. Verifying temporary password generator & validation schemas...');
  const tempPw = generateSecureTemporaryPassword(16);
  const parsedAdmin = createAdminSchema.safeParse({
    username: 'admin_alpha',
    displayName: 'Admin Alpha',
    generateTemporaryPassword: false,
    temporaryPassword: tempPw,
    confirmPassword: tempPw,
    status: 'ACTIVE',
  });
  assert.equal(parsedAdmin.success, true, 'Generated temporary password must satisfy admin schema');

  const invalidGame = createGameCatalogSchema.safeParse({
    name: 'Test',
    slug: 'INVALID SLUG!',
    category: 'arcade',
  });
  assert.equal(invalidGame.success, false, 'Invalid game slug must be rejected');

  const settingCheck = updateBusinessSettingSchema.safeParse({
    value: true,
    expectedVersion: 1,
  });
  assert.equal(settingCheck.success, true);
  console.log('   OK: Phase 3 validation schemas and temp password generator passed.');
}

async function verifyFailClosedSuperAdminRoutes(): Promise<void> {
  console.log('3. Verifying fail-closed /api/super-admin/* endpoints without DB...');
  if (!process.env.AUTH_SECRET || process.env.AUTH_SECRET.length < 32) {
    process.env.AUTH_SECRET = 'phase3-local-verification-secret-at-least-32-chars';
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
      '/api/super-admin/dashboard',
      '/api/super-admin/admins',
      '/api/super-admin/players',
      '/api/super-admin/settings',
      '/api/super-admin/games',
      '/api/super-admin/audit-logs',
      '/api/super-admin/security',
    ]) {
      const res = await fetch(`${baseUrl}${path}`);
      assert.equal(res.status, 503, `${path} must fail closed with 503 without DB`);
      const json = (await res.json()) as { success: boolean; error: { code: string } };
      assert.equal(json.success, false);
      assert.equal(json.error.code, 'DATABASE_UNCONFIGURED');
    }
    console.log('   OK: All /api/super-admin/* routes fail closed when DB is unconfigured.');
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
  await verifyPhase3ConfigAndSchemas();
  await verifyFailClosedSuperAdminRoutes();
  console.log('\nPhase 3 local configuration, validation, and fail-closed API checks passed.');
  console.log('Database-dependent checks remain pending in docs/PENDING_VERIFICATION.md.');
}

main().catch((err) => {
  console.error('Phase 3 verification failed:', err);
  process.exit(1);
});
