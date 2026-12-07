import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');

async function run() {
  console.log('1. Checking frontend build artifacts for accidental server-secret leakage...');
  const webDistDir = path.join(rootDir, 'apps', 'web', 'dist');
  assert.ok(fs.existsSync(path.join(webDistDir, 'index.html')), 'apps/web/dist/index.html must exist');

  const assetFiles = fs
    .readdirSync(path.join(webDistDir, 'assets'))
    .filter((file) => file.endsWith('.js'));
  for (const file of assetFiles) {
    const content = fs.readFileSync(path.join(webDistDir, 'assets', file), 'utf8');
    assert.ok(!content.includes('DATABASE_URL'), `${file} must not reference DATABASE_URL`);
    assert.ok(!content.includes('DIRECT_DATABASE_URL'), `${file} must not reference DIRECT_DATABASE_URL`);
    assert.ok(!content.includes('AUTH_SECRET'), `${file} must not reference AUTH_SECRET`);
  }
  console.log('   OK: Client bundle is clean of server-only configuration keys.');

  console.log('2. Starting compiled Express API in isolated test mode (no DB configured)...');
  process.env.NODE_ENV = 'development';
  process.env.LOG_LEVEL = 'silent';
  process.env.DATABASE_URL = '';
  process.env.DIRECT_DATABASE_URL = '';
  process.env.ALLOWED_ORIGINS = 'http://localhost:5173';

  const appModuleUrl = pathToFileURL(path.join(rootDir, 'apps', 'api', 'dist', 'app.js')).href;
  const { createApp } = await import(appModuleUrl);
  const app = createApp();

  const server = await new Promise((resolve) => {
    const instance = app.listen(0, '127.0.0.1', () => resolve(instance));
  });

  try {
    const address = server.address();
    assert.ok(address && typeof address === 'object', 'Server must bind to an ephemeral port');
    const baseUrl = `http://127.0.0.1:${address.port}`;

    console.log('3. Verifying GET /api/health...');
    const healthRes = await fetch(`${baseUrl}/api/health`);
    assert.equal(healthRes.status, 200);
    assert.ok(healthRes.headers.get('x-request-id'), 'X-Request-Id header must be present');
    assert.equal(healthRes.headers.get('x-powered-by'), null, 'X-Powered-By must be disabled');
    const healthJson = await healthRes.json();
    assert.equal(healthJson.success, true);
    assert.equal(healthJson.data.status, 'ok');
    assert.equal(healthJson.data.service, 'caseno-api');
    console.log('   OK: GET /api/health responded 200 with valid envelope and headers.');

    console.log('4. Verifying GET /api/ready without DATABASE_URL...');
    const readyRes = await fetch(`${baseUrl}/api/ready`);
    assert.equal(readyRes.status, 503);
    const readyJson = await readyRes.json();
    assert.equal(readyJson.success, true);
    assert.equal(readyJson.data.status, 'not_ready');
    assert.equal(readyJson.data.checks.database.status, 'unconfigured');
    console.log('   OK: GET /api/ready accurately reported unconfigured database (503).');

    console.log('5. Verifying disallowed CORS origin rejection...');
    const corsRes = await fetch(`${baseUrl}/api/health`, {
      headers: { Origin: 'https://evil.example.com' },
    });
    assert.equal(corsRes.status, 403);
    const corsJson = await corsRes.json();
    assert.equal(corsJson.success, false);
    assert.equal(corsJson.error.code, 'FORBIDDEN');
    console.log('   OK: Disallowed CORS origin rejected with 403 FORBIDDEN.');

    console.log('6. Verifying 404 standard error envelope...');
    const notFoundRes = await fetch(`${baseUrl}/api/non-existent`);
    assert.equal(notFoundRes.status, 404);
    const notFoundJson = await notFoundRes.json();
    assert.equal(notFoundJson.success, false);
    assert.equal(notFoundJson.error.code, 'NOT_FOUND');
    console.log('   OK: Unknown route returned 404 NOT_FOUND envelope.');
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }

  console.log('\nPhase 1 verification checks passed.');
}

run().catch((err) => {
  console.error('Verification failed:', err);
  process.exit(1);
});
