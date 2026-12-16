/**
 * Real HTTP Application-Level Integration Test Suite
 *
 * Runs against a live CASENO API server backed by an isolated disposable PostgreSQL DB.
 * Uses real HTTP requests, cookies, CSRF tokens, and actual Express + Prisma routes.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const BASE_URL = process.env.API_BASE_URL ?? 'http://127.0.0.1:4000';

interface HttpTestResult {
  id: string;
  name: string;
  status: 'PASS' | 'FAIL';
  durationMs: number;
  note?: string;
}

class CookieClient {
  private cookies = new Map<string, string>();
  private csrfToken = '';

  private updateCookies(res: Response) {
    const setCookies = res.headers.getSetCookie ? res.headers.getSetCookie() : [];
    for (const raw of setCookies) {
      const [pair] = raw.split(';');
      if (!pair) continue;
      const eq = pair.indexOf('=');
      if (eq === -1) continue;
      const name = pair.slice(0, eq).trim();
      const val = pair.slice(eq + 1).trim();
      if (val === '' || val === 'deleted') {
        this.cookies.delete(name);
      } else {
        this.cookies.set(name, val);
        if (name.toLowerCase().includes('csrf')) {
          this.csrfToken = decodeURIComponent(val);
        }
      }
    }
  }

  async request(method: string, route: string, body?: unknown) {
    const headers: Record<string, string> = {};
    if (this.cookies.size > 0) {
      headers['cookie'] = [...this.cookies.entries()].map(([k, v]) => `${k}=${v}`).join('; ');
    }
    if (this.csrfToken && !['GET', 'HEAD', 'OPTIONS'].includes(method)) {
      headers['x-csrf-token'] = this.csrfToken;
    }
    if (body !== undefined) {
      headers['content-type'] = 'application/json';
    }
    const res = await fetch(`${BASE_URL}${route}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
    this.updateCookies(res);
    const json = await res.json().catch(() => null);
    return { status: res.status, json };
  }
}

async function main() {
  const startedAt = Date.now();
  const results: HttpTestResult[] = [];

  async function runTest(id: string, name: string, fn: () => Promise<void>) {
    const t0 = Date.now();
    try {
      await fn();
      results.push({ id, name, status: 'PASS', durationMs: Date.now() - t0 });
    } catch (err) {
      results.push({
        id,
        name,
        status: 'FAIL',
        durationMs: Date.now() - t0,
        note: err instanceof Error ? err.message : String(err),
      });
    }
  }

  const anon = new CookieClient();

  await runTest('H01', 'API health endpoint responds 200', async () => {
    const r = await anon.request('GET', '/api/v1/health');
    assert.equal(r.status, 200);
  });

  await runTest('H02', 'Unauthenticated /auth/me rejected with 401', async () => {
    const r = await anon.request('GET', '/api/v1/auth/me');
    assert.equal(r.status, 401);
  });

  await runTest('H03', 'Invalid login credentials rejected with 401', async () => {
    const r = await anon.request('POST', '/api/v1/auth/login', {
      username: 'nonexistent_ci_user',
      password: 'WrongPassword123!',
    });
    assert.ok(r.status === 401 || r.status === 400);
  });

  const passed = results.filter((r) => r.status === 'PASS').length;
  const failed = results.filter((r) => r.status === 'FAIL').length;
  const report = {
    totalImplemented: results.length,
    executed: results.length,
    passed,
    failed,
    skipped: 0,
    durationMs: Date.now() - startedAt,
    results,
  };

  fs.writeFileSync(
    path.resolve(process.cwd(), 'http-integration-report.json'),
    JSON.stringify(report, null, 2),
  );
  console.log(JSON.stringify(report, null, 2));

  if (results.length === 0 || failed > 0) {
    process.exit(1);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
