import 'dotenv/config';
import assert from 'node:assert/strict';
import { APP_CONFIG, getSettingDefinition, SECURITY_POLICY } from '@caseno/config';
import {
  approveCoinReturnSchema,
  cancelCoinReturnSchema,
  createCoinReturnSchema,
  rejectCoinReturnSchema,
  uploadIntentSchema,
} from '@caseno/validation';
import {
  inspectAndValidateImageBuffer,
  stripImageMetadataSegments,
} from '../modules/attachments/image-validator.js';
import { getAttachmentStorageProvider } from '../modules/attachments/storage-provider.js';
import {
  assertValidReturnStatusTransition,
  canTransitionReturnStatus,
  isTerminalReturnStatus,
} from '../modules/coin-returns/coin-return-state.js';

function makeMinimalPng(width: number, height: number, withTextChunk = false): Buffer {
  const sig = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const ihdrData = Buffer.alloc(13);
  ihdrData.writeUInt32BE(width, 0);
  ihdrData.writeUInt32BE(height, 4);
  ihdrData[8] = 8; // bit depth
  ihdrData[9] = 2; // color type RGB

  const buildChunk = (type: string, payload: Buffer): Buffer => {
    const len = Buffer.alloc(4);
    len.writeUInt32BE(payload.length, 0);
    const typeBuf = Buffer.from(type, 'ascii');
    const crc = Buffer.alloc(4); // synthetic CRC ok for header/chunk structure verification
    return Buffer.concat([len, typeBuf, payload, crc]);
  };

  const parts = [sig, buildChunk('IHDR', ihdrData)];
  if (withTextChunk) {
    parts.push(buildChunk('tEXt', Buffer.from('Software\0CameraExifTest', 'ascii')));
  }
  parts.push(buildChunk('IEND', Buffer.alloc(0)));
  return Buffer.concat(parts);
}

async function verifyPhase6LocalLogic(): Promise<void> {
  console.log('1. Verifying Coin Return state machine transitions & terminal invariants...');
  assert.equal(canTransitionReturnStatus('PENDING', 'APPROVED'), true);
  assert.equal(canTransitionReturnStatus('PENDING', 'COMPLETED'), true);
  assert.equal(canTransitionReturnStatus('PENDING', 'REJECTED'), true);
  assert.equal(canTransitionReturnStatus('PENDING', 'CANCELLED'), true);
  assert.equal(canTransitionReturnStatus('PENDING', 'EXPIRED'), true);
  assert.equal(canTransitionReturnStatus('APPROVED', 'COMPLETED'), true);

  for (const terminal of ['COMPLETED', 'REJECTED', 'CANCELLED', 'EXPIRED'] as const) {
    assert.equal(isTerminalReturnStatus(terminal), true);
    assert.throws(
      () => assertValidReturnStatusTransition(terminal, 'PENDING'),
      /Invalid return request state transition/,
    );
    assert.throws(
      () => assertValidReturnStatusTransition(terminal, 'APPROVED'),
      /Invalid return request state transition/,
    );
  }
  console.log('   OK: Return state machine transitions passed.');

  console.log('2. Verifying Phase 6 configuration registry & strict Zod schemas...');
  assert.equal(APP_CONFIG.featureFlags.returnRequestsEnabled, true);
  assert.ok(getSettingDefinition('return_request.module_enabled'));
  assert.ok(getSettingDefinition('return_request.approval_required'));
  assert.ok(getSettingDefinition('return_request.daily_player_return_limit'));
  assert.ok(getSettingDefinition('return_request.max_pending_per_player'));
  assert.ok(getSettingDefinition('return_request.player_cancellation_enabled'));
  assert.ok(getSettingDefinition('return_request.attachment_retention_days'));
  assert.equal(
    getSettingDefinition('return_request.max_attachment_size_bytes')?.defaultValue,
    5 * 1024 * 1024,
  );

  // Reject arbitrary recipient or balance injection
  assert.equal(
    createCoinReturnSchema.safeParse({
      amount: '500',
      remarks: 'Returning points',
      idempotencyKey: 'return-key-12345',
      recipientUserId: '00000000-0000-4000-8000-000000000001',
    }).success,
    false,
  );

  assert.equal(
    createCoinReturnSchema.safeParse({
      amount: '10.5',
      idempotencyKey: 'return-key-12345',
    }).success,
    false,
  );

  assert.equal(
    approveCoinReturnSchema.safeParse({
      idempotencyKey: 'approve-key-12345',
      amount: '999999',
    }).success,
    false,
  );

  assert.equal(
    rejectCoinReturnSchema.safeParse({
      reason: 'Missing context',
      idempotencyKey: 'reject-key-12345',
    }).success,
    true,
  );

  assert.equal(
    cancelCoinReturnSchema.safeParse({
      reason: 'Submitted by mistake',
      idempotencyKey: 'cancel-key-12345',
    }).success,
    true,
  );

  // Path traversal rejection in uploadIntentSchema
  assert.equal(
    uploadIntentSchema.safeParse({
      mimeType: 'image/png',
      byteSize: 1024,
      originalFilename: '../../etc/passwd.png',
      sha256Checksum: 'a'.repeat(64),
    }).success,
    false,
  );

  // Disallowed SVG MIME rejection
  assert.equal(
    uploadIntentSchema.safeParse({
      mimeType: 'image/svg+xml',
      byteSize: 1024,
      originalFilename: 'icon.svg',
      sha256Checksum: 'a'.repeat(64),
    }).success,
    false,
  );
  console.log('   OK: Phase 6 config and strict Zod validation passed.');

  console.log('3. Verifying attachment magic-byte validator, bomb defense, & EXIF/chunk stripping...');
  const validPng = makeMinimalPng(800, 600, true);
  const inspected = inspectAndValidateImageBuffer(validPng, 'image/png', [
    'image/jpeg',
    'image/png',
    'image/webp',
  ]);
  assert.equal(inspected.detectedMimeType, 'image/png');
  assert.equal(inspected.width, 800);
  assert.equal(inspected.height, 600);
  assert.equal(inspected.hasMetadataChunks, true);

  const strippedRes = stripImageMetadataSegments(validPng, 'image/png');
  assert.equal(strippedRes.stripped, true);
  const reinspected = inspectAndValidateImageBuffer(strippedRes.buffer, 'image/png', [
    'image/png',
  ]);
  assert.equal(reinspected.hasMetadataChunks, false);

  // Reject disguised SVG masquerading as PNG
  const fakeSvg = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>');
  assert.throws(
    () => inspectAndValidateImageBuffer(fakeSvg, 'image/png', ['image/png']),
    /disallowed|potentially executable/i,
  );

  // Reject decompression bomb dimensions exceeding SECURITY_POLICY bounds
  const bombPng = makeMinimalPng(
    SECURITY_POLICY.attachments.maxImageWidth + 1,
    SECURITY_POLICY.attachments.maxImageHeight + 1,
  );
  assert.throws(
    () => inspectAndValidateImageBuffer(bombPng, 'image/png', ['image/png']),
    /exceed security limit/i,
  );
  console.log('   OK: Magic-byte, bomb-protection, and metadata-stripping checks passed.');

  console.log('4. Verifying fail-closed private storage provider when STORAGE_PROVIDER=none...');
  const prevStorage = process.env.STORAGE_PROVIDER;
  process.env.STORAGE_PROVIDER = 'none';
  const storage = getAttachmentStorageProvider();
  await assert.rejects(
    () =>
      storage.createSignedUploadUrl({
        objectKey: 'coin-returns/test.png',
        mimeType: 'image/png',
        maxByteSize: 1024,
        expiresInSeconds: 60,
      }),
    (err: unknown) =>
      typeof err === 'object' &&
      err !== null &&
      (err as { code?: string }).code === 'STORAGE_UNCONFIGURED',
  );
  if (prevStorage === undefined) {
    delete process.env.STORAGE_PROVIDER;
  } else {
    process.env.STORAGE_PROVIDER = prevStorage;
  }
  console.log('   OK: Storage provider fails closed with STORAGE_UNCONFIGURED.');
}

async function verifyFailClosedEndpoints(): Promise<void> {
  console.log('5. Verifying fail-closed Phase 6 endpoints without DB...');
  if (!process.env.AUTH_SECRET || process.env.AUTH_SECRET.length < 32) {
    process.env.AUTH_SECRET = 'phase6-local-verification-secret-at-least-32-chars';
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
      ['GET', '/api/player/coin-returns/overview'],
      ['POST', '/api/player/coin-returns'],
      ['GET', '/api/admin/coin-returns/overview'],
      ['POST', '/api/admin/coin-returns/00000000-0000-4000-8000-000000000001/approve'],
      ['POST', '/api/admin/coin-returns/00000000-0000-4000-8000-000000000001/reject'],
      ['GET', '/api/super-admin/coin-returns/overview'],
      ['POST', '/api/attachments/upload-intent'],
      ['GET', '/api/attachments/00000000-0000-4000-8000-000000000001/access'],
      ['GET', '/api/notifications'],
      ['GET', '/api/notifications/unread-count'],
    ] as const) {
      const res = await fetch(`${baseUrl}${path}`, { method });
      assert.equal(res.status, 503, `${method} ${path} must fail closed with 503 without DB`);
      const json = (await res.json()) as { success: boolean; error: { code: string } };
      assert.equal(json.success, false);
      assert.equal(json.error.code, 'DATABASE_UNCONFIGURED');
    }
    console.log('   OK: All Phase 6 endpoints fail closed when DB is unconfigured.');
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
  await verifyPhase6LocalLogic();
  await verifyFailClosedEndpoints();
  console.log('\nPhase 6 local state-machine, image-security, storage fail-closed, and API checks passed.');
  console.log('Database-dependent & private-storage checks remain pending in docs/PENDING_VERIFICATION.md.');
}

main().catch((err) => {
  console.error('Phase 6 verification failed:', err);
  process.exit(1);
});
