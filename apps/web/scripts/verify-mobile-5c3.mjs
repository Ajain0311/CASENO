import { chromium } from 'file:///C:/Users/admin/.gemini/antigravity-cli/brain/bc5a0c4c-7c8e-4a2f-9f48-8553a8bc7447/scratch/node_modules/playwright-core/index.mjs';

const BASE = 'http://localhost:5173';

const ALL_SIXTY_GAMES = [
  'ocean-hunter', 'deep-sea-dive', 'shark-hunter', 'submarine-battle', 'bubble-burst',
  'nova-raid', 'galaxy-defender', 'alien-attack', 'asteroid-blast', 'target-master',
  'highway-racer', 'bike-rush', 'drift-master', 'boat-racing', 'hill-rider',
  'rocket-dash', 'tank-battle', 'traffic-escape', 'ninja-run', 'zombie-escape',
  'merge-tiles', 'sudoku-sprint', 'pair-flip', 'block-fit', 'gem-swap',
  'liquid-sort', 'maze-escape', 'word-hunt', 'slide-tiles', 'number-drop',
  'chess-duel', 'checkers-duel', 'disc-duel', 'tic-tac-toe-plus', 'mahjong-tiles',
  'four-in-a-row', 'mine-sweep', 'klondike-solitaire', 'sea-battle', 'ludo-race',
  'fruit-catch', 'brick-blitz', 'snake-rush', 'stack-tower', 'ball-bounce',
  'coin-collector', 'endless-road', 'jump-master', 'sky-hopper', 'neon-runner',
  'cricket-hit', 'penalty-kick', 'hoop-shot', 'bowling-strike', 'mini-golf',
  'darts-pro', 'archery-pro', 'air-hockey', 'table-tennis', 'pool-shot',
];

const DEEP_PERF_GAMES = [
  'ocean-hunter',
  'nova-raid',
  'cricket-hit',
  'highway-racer',
  'chess-duel',
  'gem-swap',
  'liquid-sort',
  'fruit-catch',
  'brick-blitz',
  'pool-shot',
];

const browser = await chromium.launch({
  headless: true,
  executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
});

const report = {
  allSixtyQualityMatrix: { passed: 0, failed: [] },
  deepPerf: [],
  launchExitCycles20: { completed: 0, heapStartMb: null, heapEndMb: null },
  hapticStub: {},
  consoleErrors: [],
  pageErrors: [],
};

const ctx = await browser.newContext({
  viewport: { width: 390, height: 844 },
  isMobile: true,
  hasTouch: true,
  deviceScaleFactor: 2,
});
const page = await ctx.newPage();
page.on('console', (m) => {
  if (m.type() === 'error') report.consoleErrors.push(m.text());
});
page.on('pageerror', (e) => report.pageErrors.push(String(e)));

// 1. Test all 60 games for High & Low quality initialization + switching
for (const id of ALL_SIXTY_GAMES) {
  try {
    await page.addInitScript(() => {
      window.localStorage.setItem(
        'caseno.graphics.prefs.v1',
        JSON.stringify({ quality: 'high', targetFps: 60, powerSaving: false }),
      );
    });
    await page.goto(`${BASE}/dev/games-sandbox?game=${id}`, { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('canvas, [data-testid="disc-duel-board"], button[aria-label*="Row"]', { timeout: 8000 });
    await page.waitForTimeout(80);

    // Switch to low quality in localStorage & reload
    await page.evaluate(() => {
      window.localStorage.setItem(
        'caseno.graphics.prefs.v1',
        JSON.stringify({ quality: 'low', targetFps: 30, powerSaving: true }),
      );
    });
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.waitForSelector('canvas, [data-testid="disc-duel-board"], button[aria-label*="Row"]', { timeout: 8000 });
    await page.waitForTimeout(80);

    const hasSurface = await page.evaluate(() => {
      const c = document.querySelector('canvas');
      if (c) {
        const r = c.getBoundingClientRect();
        return r.width > 0 && r.height > 0;
      }
      return Boolean(document.querySelector('[data-testid="disc-duel-board"], button[aria-label*="Row"]'));
    });

    if (!hasSurface) {
      report.allSixtyQualityMatrix.failed.push({ id, reason: 'Blank/zero-size surface' });
    } else {
      report.allSixtyQualityMatrix.passed += 1;
    }
  } catch (err) {
    report.allSixtyQualityMatrix.failed.push({ id, reason: String(err) });
  }
}

// 2. Deeper performance tests on 10 representative games (with 4x CPU throttling)
const cdp = await ctx.newCDPSession(page);
await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });

for (const id of DEEP_PERF_GAMES) {
  await page.evaluate(() => {
    window.localStorage.setItem(
      'caseno.graphics.prefs.v1',
      JSON.stringify({ quality: 'auto', targetFps: 60, powerSaving: false }),
    );
  });
  await page.goto(`${BASE}/dev/games-sandbox?game=${id}`, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('canvas, [data-testid="disc-duel-board"], button[aria-label*="Row"]', { timeout: 8000 });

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
          if (frames < 35) requestAnimationFrame(step);
          else {
            const valid = deltas.slice(1);
            const avgMs = valid.reduce((a, b) => a + b, 0) / valid.length;
            const sorted = [...valid].sort((a, b) => a - b);
            const p95Ms = sorted[Math.floor(sorted.length * 0.95)] ?? avgMs;
            const longFrames = valid.filter((d) => d > 34).length;
            const mem = performance.memory?.usedJSHeapSize
              ? Math.round((performance.memory.usedJSHeapSize / (1024 * 1024)) * 10) / 10
              : null;
            resolve({
              id: new URLSearchParams(location.search).get('game'),
              avgMs: Math.round(avgMs * 10) / 10,
              p95Ms: Math.round(p95Ms * 10) / 10,
              longFrames,
              heapMb: mem,
            });
          }
        };
        requestAnimationFrame(step);
      }),
  );
  report.deepPerf.push(perf);
}
await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });

// 3. 20 launch/exit cycles checking heap stability
for (let i = 0; i < 20; i += 1) {
  const id = DEEP_PERF_GAMES[i % DEEP_PERF_GAMES.length];
  await page.goto(`${BASE}/dev/games-sandbox?game=${id}`, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('canvas, [data-testid="disc-duel-board"], button[aria-label*="Row"]', { timeout: 6000 });
  const mem = await page.evaluate(() =>
    performance.memory?.usedJSHeapSize
      ? Math.round((performance.memory.usedJSHeapSize / (1024 * 1024)) * 10) / 10
      : null,
  );
  if (i === 0) report.launchExitCycles20.heapStartMb = mem;
  if (i === 19) report.launchExitCycles20.heapEndMb = mem;
  report.launchExitCycles20.completed += 1;
}

// 4. Controlled browser vibration stub tests
await page.addInitScript(() => {
  window.__vibrateCalls = [];
  navigator.vibrate = (pattern) => {
    window.__vibrateCalls.push(pattern);
    return true;
  };
});
await page.goto(`${BASE}/dev/games-sandbox?game=cricket-hit`, { waitUntil: 'domcontentloaded' });
await page.waitForSelector('canvas', { timeout: 6000 });
report.hapticStub = await page.evaluate(() => {
  const callsBefore = window.__vibrateCalls.length;
  navigator.vibrate(12);
  const callsAfter = window.__vibrateCalls.length;
  return { stubInstalled: true, callsBefore, callsAfter };
});

await browser.close();

console.log(JSON.stringify(report, null, 2));
if (
  report.allSixtyQualityMatrix.failed.length > 0 ||
  report.consoleErrors.length > 0 ||
  report.pageErrors.length > 0
) {
  process.exitCode = 1;
}
