import 'dotenv/config';
import assert from 'node:assert/strict';
import { getSettingDefinition } from '@caseno/config';
import {
  allocateCoinsSchema,
  compensatingAdjustmentSchema,
  issueCoinsSchema,
  positiveBigIntStringSchema,
} from '@caseno/validation';
import {
  computeLedgerEntryHash,
  computeRequestFingerprint,
  formatBigInt,
  parsePositiveBigInt,
} from '../modules/coins/coin-amounts.js';

async function verifyPhase5LocalLogic(): Promise<void> {
  console.log('1. Verifying strict integer amount validation & 64-bit BigInt serialization...');
  for (const valid of ['1', '100', '9999999999999', '9000000000000000000']) {
    assert.equal(positiveBigIntStringSchema.safeParse(valid).success, true);
    const parsed = parsePositiveBigInt(valid);
    assert.equal(formatBigInt(parsed), valid);
  }

  for (const invalid of [
    '0',
    '-10',
    '10.5',
    '1e5',
    ' 100',
    '100 ',
    '010',
    'abc',
    '9000000000000000001',
    '99999999999999999999',
  ]) {
    assert.equal(
      positiveBigIntStringSchema.safeParse(invalid).success,
      false,
      `Must reject invalid amount "${invalid}"`,
    );
  }
  console.log('   OK: Integer BigInt parsing and decimal-string serialization passed.');

  console.log('2. Verifying canonical request fingerprinting & hash chaining...');
  const fp1 = computeRequestFingerprint({
    recipientUserId: '00000000-0000-4000-8000-000000000001',
    amount: '5000',
    remarks: 'Initial allocation',
  });
  const fp2 = computeRequestFingerprint({
    remarks: 'Initial allocation',
    amount: '5000',
    recipientUserId: '00000000-0000-4000-8000-000000000001',
  });
  const fpDifferent = computeRequestFingerprint({
    recipientUserId: '00000000-0000-4000-8000-000000000001',
    amount: '5001',
    remarks: 'Initial allocation',
  });
  assert.equal(fp1, fp2, 'Canonical key ordering must produce identical fingerprints');
  assert.notEqual(fp1, fpDifferent, 'Modified payload must produce different fingerprint');

  const h1 = computeLedgerEntryHash({
    prevEntryHash: null,
    transactionId: 'tx-1',
    walletId: 'w-1',
    direction: 'CREDIT',
    amount: 500n,
    balanceAfter: 500n,
    createdAtIso: '2026-12-07T00:00:00.000Z',
  });
  const h2 = computeLedgerEntryHash({
    prevEntryHash: h1,
    transactionId: 'tx-2',
    walletId: 'w-1',
    direction: 'DEBIT',
    amount: 100n,
    balanceAfter: 400n,
    createdAtIso: '2026-12-07T00:01:00.000Z',
  });
  assert.equal(h1.length, 64);
  assert.equal(h2.length, 64);
  assert.notEqual(h1, h2);
  console.log('   OK: Canonical fingerprinting and SHA-256 entry hash chain passed.');

  console.log('3. Verifying Phase 5 configuration & strict Zod schemas...');
  assert.ok(getSettingDefinition('virtual_coin.module_enabled'));
  assert.ok(getSettingDefinition('virtual_coin.max_demonstration_supply'));
  assert.ok(getSettingDefinition('virtual_coin.max_issuance_per_operation'));
  assert.ok(getSettingDefinition('virtual_coin.daily_super_admin_issuance_limit'));
  assert.ok(getSettingDefinition('virtual_coin.daily_super_admin_allocation_limit'));

  const extraFieldIssue = issueCoinsSchema.safeParse({
    amount: '1000',
    reason: 'Initial demo supply',
    idempotencyKey: 'idem-key-12345',
    arbitraryOverride: true,
  });
  assert.equal(extraFieldIssue.success, false, 'Must reject unknown fields');

  const validAlloc = allocateCoinsSchema.safeParse({
    recipientUserId: '00000000-0000-4000-8000-000000000001',
    amount: '2500',
    idempotencyKey: 'alloc-key-12345',
  });
  assert.equal(validAlloc.success, true);

  const validComp = compensatingAdjustmentSchema.safeParse({
    originalTransactionId: '00000000-0000-4000-8000-000000000002',
    direction: 'REVERSE_FULL',
    reason: 'Duplicate allocation reversal',
    idempotencyKey: 'comp-key-12345',
  });
  assert.equal(validComp.success, true);
  console.log('   OK: Phase 5 settings registry and strict Zod schemas passed.');
}

async function verifyFailClosedCoinEndpoints(): Promise<void> {
  console.log('4. Verifying fail-closed virtual coin endpoints without DB...');
  if (!process.env.AUTH_SECRET || process.env.AUTH_SECRET.length < 32) {
    process.env.AUTH_SECRET = 'phase5-local-verification-secret-at-least-32-chars';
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

    for (const [method, path] of [
      ['GET', '/api/super-admin/coins/overview'],
      ['POST', '/api/super-admin/coins/issue'],
      ['POST', '/api/super-admin/coins/reconciliation/run'],
      ['GET', '/api/admin/coins/overview'],
      ['POST', '/api/admin/coins/allocate'],
      ['GET', '/api/player/wallet'],
      ['GET', '/api/player/wallet/transactions'],
    ] as const) {
      const res = await fetch(`${baseUrl}${path}`, { method });
      assert.equal(res.status, 503, `${method} ${path} must fail closed with 503 without DB`);
      const json = (await res.json()) as { success: boolean; error: { code: string } };
      assert.equal(json.success, false);
      assert.equal(json.error.code, 'DATABASE_UNCONFIGURED');
    }
    console.log('   OK: All Phase 5 coin endpoints fail closed when DB is unconfigured.');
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
  await verifyPhase5LocalLogic();
  await verifyFailClosedCoinEndpoints();
  console.log('\nPhase 5 local validation, BigInt serialization, fingerprinting, and fail-closed API checks passed.');
  console.log('Database-dependent accounting & concurrency checks remain pending in docs/PENDING_VERIFICATION.md.');
}

main().catch((err) => {
  console.error('Phase 5 verification failed:', err);
  process.exit(1);
});
