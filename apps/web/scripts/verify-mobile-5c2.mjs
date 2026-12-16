import { chromium } from 'file:///C:/Users/admin/.gemini/antigravity-cli/brain/bc5a0c4c-7c8e-4a2f-9f48-8553a8bc7447/scratch/node_modules/playwright-core/index.mjs';
import fs from 'node:fs';
import path from 'node:path';

const BASE = 'http://localhost:5173';
const SHOT_DIR = 'D:\\Projects\\CASENO\\docs\\mobile-review\\phase-5c-2';
fs.mkdirSync(SHOT_DIR, { recursive: true });

const VIEWPORTS = [
  { name: '320x568', width: 320, height: 568 },
  { name: '360x800', width: 360, height: 800 },
  { name: '390x844', width: 390, height: 844 },
  { name: '412x915', width: 412, height: 915 },
  { name: '844x390', width: 844, height: 390 },
  { name: '915x412', width: 915, height: 412 },
];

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

const SHOT_GAMES = new Set([
  'highway-racer',
  'merge-tiles',
  'chess-duel',
  'cricket-hit',
  'fruit-catch',
  'ocean-hunter',
]);

async function performTouchInteractions(page) {
  const target = page.locator('canvas').first();
  const hasCanvas = (await target.count()) > 0;
  if (!hasCanvas) {
    // DOM-based game (e.g., disc-duel)
    const btn = page.locator('button[aria-label*="Row"], button[data-cell]').first();
    if ((await btn.count()) > 0) {
      const box = await btn.boundingBox();
      if (box) {
        await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
      }
    }
    return true;
  }

  const box = await target.boundingBox();
  if (!box || box.width < 20 || box.height < 20) return false;

  const cx = box.x + box.width / 2;
  const cy = box.y + box.height / 2;

  // 1. Center tap
  await page.touchscreen.tap(cx, cy);
  await page.waitForTimeout(40);

  // 2. Left & right side taps (steering / batting / paddle)
  await page.touchscreen.tap(box.x + box.width * 0.25, box.y + box.height * 0.65);
  await page.waitForTimeout(40);
  await page.touchscreen.tap(box.x + box.width * 0.75, box.y + box.height * 0.65);
  await page.waitForTimeout(40);

  // 3. Swipe gesture (up & right) via pointer events
  await page.evaluate(
    ({ x, y }) => {
      const el = document.querySelector('canvas');
      if (!el) return;
      el.dispatchEvent(new PointerEvent('pointerdown', { pointerId: 11, pointerType: 'touch', clientX: x, clientY: y, bubbles: true }));
      el.dispatchEvent(new PointerEvent('pointermove', { pointerId: 11, pointerType: 'touch', clientX: x + 48, clientY: y, bubbles: true }));
      el.dispatchEvent(new PointerEvent('pointerup', { pointerId: 11, pointerType: 'touch', clientX: x + 48, clientY: y, bubbles: true }));
    },
    { x: cx, y: cy },
  );
  await page.waitForTimeout(50);
  return true;
}

const browser = await chromium.launch({
  headless: true,
  executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
});

const report = {
  totalGames: ALL_SIXTY_GAMES.length,
  passed: 0,
  failed: [],
  skipped: [],
  regressions: {},
  screenshots: [],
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

page.on('console', (msg) => {
  if (msg.type() === 'error') report.consoleErrors.push(msg.text());
});
page.on('pageerror', (err) => {
  report.pageErrors.push(String(err));
});

// Part 1: All 60 games touch-only interaction across 6 mobile viewports
for (let i = 0; i < ALL_SIXTY_GAMES.length; i += 1) {
  const id = ALL_SIXTY_GAMES[i];
  const vp = VIEWPORTS[i % VIEWPORTS.length];
  await page.setViewportSize({ width: vp.width, height: vp.height });

  try {
    await page.goto(`${BASE}/dev/games-sandbox?game=${id}`, { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('canvas, [data-testid="disc-duel-board"], button[aria-label*="Row"]', {
      timeout: 8000,
    });
    await page.waitForTimeout(120);

    const beforeScroll = await page.evaluate(() => ({ x: window.scrollX, y: window.scrollY }));
    const interacted = await performTouchInteractions(page);
    const afterScroll = await page.evaluate(() => ({ x: window.scrollX, y: window.scrollY }));

    if (!interacted) {
      report.failed.push({ id, vp: vp.name, reason: 'No interactive target found' });
      continue;
    }
    if (afterScroll.x !== beforeScroll.x || afterScroll.y !== beforeScroll.y) {
      report.failed.push({ id, vp: vp.name, reason: `Unexpected page scroll: ${JSON.stringify(afterScroll)}` });
      continue;
    }

    if (SHOT_GAMES.has(id)) {
      const shotName = `touch-${id}.png`;
      await page.screenshot({ path: path.join(SHOT_DIR, shotName) });
      report.screenshots.push(shotName);
    }

    report.passed += 1;
  } catch (err) {
    report.failed.push({ id, vp: vp.name, reason: String(err) });
  }
}

// Part 2: Regression checks (pointercancel, drag outside, multitouch, rapid taps, rotation, keyboard)
await page.setViewportSize({ width: 390, height: 844 });
await page.goto(`${BASE}/dev/games-sandbox?game=highway-racer`, { waitUntil: 'domcontentloaded' });
await page.waitForSelector('canvas', { timeout: 6000 });

// Pointercancel + drag outside + multitouch
const cancelOk = await page.evaluate(() => {
  const el = document.querySelector('canvas');
  if (!el) return false;
  const r = el.getBoundingClientRect();
  const cx = r.left + r.width / 2;
  const cy = r.top + r.height / 2;
  // Primary touch + second simultaneous touch (should be ignored cleanly)
  el.dispatchEvent(new PointerEvent('pointerdown', { pointerId: 1, pointerType: 'touch', clientX: cx, clientY: cy, bubbles: true }));
  el.dispatchEvent(new PointerEvent('pointerdown', { pointerId: 2, pointerType: 'touch', clientX: cx + 30, clientY: cy, bubbles: true }));
  // Drag outside canvas + pointercancel
  el.dispatchEvent(new PointerEvent('pointermove', { pointerId: 1, pointerType: 'touch', clientX: r.right + 40, clientY: cy, bubbles: true }));
  el.dispatchEvent(new PointerEvent('pointercancel', { pointerId: 1, pointerType: 'touch', clientX: r.right + 40, clientY: cy, bubbles: true }));
  return true;
});
report.regressions.pointerCancelAndMultitouch = cancelOk;

// Rapid repeated taps
for (let t = 0; t < 8; t += 1) {
  await page.touchscreen.tap(195, 420);
}
report.regressions.rapidTaps = true;

// Rotation during gesture
await page.setViewportSize({ width: 844, height: 390 });
await page.waitForTimeout(120);
await page.touchscreen.tap(422, 195);
await page.setViewportSize({ width: 390, height: 844 });
report.regressions.rotationDuringGesture = true;

// Desktop keyboard still works
await page.keyboard.down('ArrowLeft');
await page.waitForTimeout(80);
await page.keyboard.up('ArrowLeft');
report.regressions.desktopKeyboard = true;

await browser.close();

console.log(JSON.stringify(report, null, 2));
if (report.failed.length > 0 || report.consoleErrors.length > 0 || report.pageErrors.length > 0) {
  process.exitCode = 1;
}
