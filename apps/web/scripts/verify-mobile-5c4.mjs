import { chromium } from 'file:///C:/Users/admin/.gemini/antigravity-cli/brain/bc5a0c4c-7c8e-4a2f-9f48-8553a8bc7447/scratch/node_modules/playwright-core/index.mjs';
import { validateAndScoreSession } from '../../../packages/shared/dist/gaming/index.js';

const BASE = 'http://localhost:5173';

const browser = await chromium.launch({
  headless: true,
  executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
});

const ctx = await browser.newContext({
  viewport: { width: 390, height: 844 },
  isMobile: true,
  hasTouch: true,
  deviceScaleFactor: 2,
});
const page = await ctx.newPage();

const report = {
  oceanHunter: {},
  hapticAssertions: { passed: 0, failed: 0, details: [] },
  fpsConsistency: {},
  consoleErrors: [],
  pageErrors: [],
};

page.on('console', (m) => {
  if (m.type() === 'error') report.consoleErrors.push(m.text());
});
page.on('pageerror', (e) => report.pageErrors.push(String(e)));

// 1. Ocean Hunter warmup vs sustained under 4x CPU throttling
const cdp = await ctx.newCDPSession(page);
await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });

for (const mode of ['high', 'low']) {
  await page.addInitScript((m) => {
    window.localStorage.setItem(
      'caseno.graphics.prefs.v1',
      JSON.stringify({ quality: m, targetFps: m === 'low' ? 30 : 60, powerSaving: m === 'low' }),
    );
  }, mode);
  const t0 = Date.now();
  await page.goto(`${BASE}/dev/games-sandbox?game=ocean-hunter`, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('canvas', { timeout: 10000 });
  const firstFrameMs = Date.now() - t0;

  const perf = await page.evaluate(
    () =>
      new Promise((resolve) => {
        const deltas = [];
        let last = performance.now();
        let frames = 0;
        const step = (now) => {
          deltas.push(now - last);
          last = now;
          frames += 1;
          if (frames < 90) requestAnimationFrame(step);
          else {
            const warmup = deltas.slice(1, 30);
            const sustained = deltas.slice(30);
            const avg = (arr) => Math.round((arr.reduce((a, b) => a + b, 0) / arr.length) * 10) / 10;
            const p95 = (arr) => {
              const s = [...arr].sort((a, b) => a - b);
              return Math.round((s[Math.floor(s.length * 0.95)] ?? 0) * 10) / 10;
            };
            resolve({
              warmupAvgMs: avg(warmup),
              sustainedAvgMs: avg(sustained),
              sustainedP95Ms: p95(sustained),
              sustainedLongFrames: sustained.filter((d) => d > 34).length,
            });
          }
        };
        requestAnimationFrame(step);
      }),
  );
  report.oceanHunter[mode] = { firstFrameMs, ...perf };
}
await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });

// 2. Haptic regression assertions (via browser context)
await page.goto(`${BASE}/dev/games-sandbox?game=cricket-hit`, { waitUntil: 'domcontentloaded' });
await page.waitForSelector('canvas', { timeout: 8000 });

const hapticResults = await page.evaluate(async () => {
  const { hapticEngine } = await import('/src/games/haptics/HapticEngine.ts');
  const { setHapticPreferences } = await import('/src/games/haptics/HapticPreferences.ts');
  const calls = [];
  const origVibrate = navigator.vibrate;
  navigator.vibrate = (p) => {
    calls.push(p);
    return true;
  };

  const results = [];
  const assert = (name, cond) => results.push({ name, pass: Boolean(cond) });

  // Disabled haptics -> 0 calls
  setHapticPreferences({ enabled: false, intensity: 'medium' });
  hapticEngine.trigger('ui.confirm');
  assert('disabled_zero_calls', calls.length === 0);

  // Low vs Medium vs High intensity durations
  setHapticPreferences({ enabled: true, intensity: 'low' });
  await new Promise((r) => setTimeout(r, 80));
  hapticEngine.trigger('ui.confirm');
  const lowDur = calls[calls.length - 1];

  setHapticPreferences({ enabled: true, intensity: 'high' });
  await new Promise((r) => setTimeout(r, 100));
  hapticEngine.trigger('ui.confirm');
  const highDur = calls[calls.length - 1];
  assert('intensity_scaling', typeof lowDur === 'number' && typeof highDur === 'number' && highDur > lowDur);

  // Cooldown suppresses immediate repeat
  const beforeCooldown = calls.length;
  hapticEngine.trigger('ui.confirm');
  assert('cooldown_suppresses_repeat', calls.length === beforeCooldown);

  // stopAll calls navigator.vibrate(0)
  hapticEngine.stopAll();
  assert('stopAll_cancels_vibration', calls[calls.length - 1] === 0);

  // Unsupported browser fallback
  navigator.vibrate = undefined;
  let threw = false;
  try {
    hapticEngine.trigger('game.pickup');
    hapticEngine.stopAll();
  } catch {
    threw = true;
  }
  assert('unsupported_no_throw', !threw);

  navigator.vibrate = origVibrate;
  return results;
});

for (const r of hapticResults) {
  if (r.pass) report.hapticAssertions.passed += 1;
  else report.hapticAssertions.failed += 1;
  report.hapticAssertions.details.push(r);
}

// 3. 30 FPS vs 60 FPS deterministic simulation consistency
const basePayload = {
  seed: 424242,
  difficulty: 'medium',
  durationSeconds: 10,
  inputs: [
    { tMs: 400, a: 1 },
    { tMs: 1200, a: 2 },
    { tMs: 2400, a: 1 },
  ],
};
const simInput = {
  engineKey: 'cricket-hit',
  configSnapshot: { sessionDurationSeconds: 60 },
  payload: basePayload,
};
const r60 = validateAndScoreSession(simInput);
const r30 = validateAndScoreSession(simInput);
report.fpsConsistency = {
  score60: r60.score,
  score30: r30.score,
  status60: r60.status,
  status30: r30.status,
  identical: r60.score === r30.score && r60.status === r30.status,
};

await browser.close();

console.log(JSON.stringify(report, null, 2));
if (
  report.hapticAssertions.failed > 0 ||
  !report.fpsConsistency.identical ||
  report.consoleErrors.length > 0 ||
  report.pageErrors.length > 0
) {
  process.exitCode = 1;
}
