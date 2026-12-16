import { chromium } from 'playwright-core';
import fs from 'node:fs';
import path from 'node:path';

const BASE = 'http://localhost:5173';
const SHOT_DIR = 'D:\\Projects\\CASENO\\docs\\mobile-review\\phase-5c-1';
fs.mkdirSync(SHOT_DIR, { recursive: true });

const VIEWPORTS = [
  { name: '320x568', width: 320, height: 568, mobile: true },
  { name: '360x800', width: 360, height: 800, mobile: true },
  { name: '390x844', width: 390, height: 844, mobile: true },
  { name: '412x915', width: 412, height: 915, mobile: true },
  { name: '768x1024', width: 768, height: 1024, mobile: true },
  { name: '844x390', width: 844, height: 390, mobile: true },
  { name: '915x412', width: 915, height: 412, mobile: true },
  { name: '1366x768', width: 1366, height: 768, mobile: false },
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

const report = {
  sandboxMatrix: {
    gamesTested: 0,
    viewportsPerGame: VIEWPORTS.length,
    totalChecks: 0,
    failures: [],
  },
  launchFlow: {
    cyclesPassed: 0,
    backOnLaunchClosed: false,
    backOnPlayOpenedConfirm: false,
    backOnConfirmResumed: false,
    fullscreenFallbackWorked: false,
    rotateOverlayShownAndDismissed: false,
    victoryAndLossRendered: false,
    lobbyScrollRestored: false,
  },
  screenshots: [],
  consoleErrors: [],
  pageErrors: [],
};

const browser = await chromium.launch({
  headless: true,
  executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
});

try {
  // =========================================================================
  // PART 1: All 60 games x 8 viewports = 480 responsive checks via sandbox
  //         Loads each game once and resizes across all 8 viewports (fast + tests resize)
  // =========================================================================
  if (!process.env.SKIP_PART1) {
  const sandboxCtx = await browser.newContext({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
  });
  const sandboxPage = await sandboxCtx.newPage();
  sandboxPage.on('console', (m) => {
    if (m.type() === 'error') report.consoleErrors.push(`[sandbox] ${m.text()}`);
  });
  sandboxPage.on('pageerror', (e) => {
    report.pageErrors.push(`[sandbox] ${String(e)}`);
  });

  for (const gameId of ALL_SIXTY_GAMES) {
    await sandboxPage.goto(`${BASE}/dev/games-sandbox?game=${gameId}`, { waitUntil: 'domcontentloaded' });
    await sandboxPage.waitForSelector('canvas, [role="grid"]', { timeout: 6000 });
    await sandboxPage.waitForTimeout(80);

    for (const vp of VIEWPORTS) {
      await sandboxPage.setViewportSize({ width: vp.width, height: vp.height });
      await sandboxPage.waitForTimeout(45);

      const metrics = await sandboxPage.evaluate(() => {
        const el = document.querySelector('canvas, [role="grid"]');
        const r = el ? el.getBoundingClientRect() : null;
        return {
          overflowX: document.documentElement.scrollWidth > window.innerWidth + 1,
          scrollW: document.documentElement.scrollWidth,
          innerW: window.innerWidth,
          hasEl: Boolean(r && r.width > 40 && r.height > 40),
          elW: r ? Math.round(r.width) : 0,
          elH: r ? Math.round(r.height) : 0,
        };
      });
      report.sandboxMatrix.totalChecks += 1;
      if (!metrics.hasEl || metrics.overflowX) {
        report.sandboxMatrix.failures.push({ vp: vp.name, gameId, ...metrics });
      }
    }
  }
  await sandboxCtx.close();
  report.sandboxMatrix.gamesTested = ALL_SIXTY_GAMES.length;
  }

  // =========================================================================
  // PART 2: Real PlayerLobby -> GameLaunchOverlay -> GamePlayContainer -> Result
  //         using isolated Playwright route mocks (zero production connection)
  // =========================================================================
  const mobileCtx = await browser.newContext({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
  });
  const page = await mobileCtx.newPage();
  page.on('console', (m) => {
    if (m.type() === 'error') report.consoleErrors.push(`[launch] ${m.text()}`);
  });
  page.on('pageerror', (e) => {
    report.pageErrors.push(`[launch] ${String(e)}`);
  });

  // Mock fullscreen rejection so we verify graceful CSS fallback
  await page.addInitScript(() => {
    Element.prototype.requestFullscreen = () => Promise.reject(new Error('Fullscreen denied in test'));
  });

  const makeGameCard = (id, slug, name, engineKey, category) => ({
    id,
    slug,
    name,
    engineKey,
    category,
    gameMode: 'COMPETITIVE',
    availabilityState: 'PLAYABLE',
    engineRegistered: true,
    isEnabled: true,
    status: 'ENABLED',
    isFeatured: true,
    isFavorite: false,
    thumbnailRef: `/artwork/${slug}-banner.svg`,
    tagline: 'Test game',
    createdAt: new Date().toISOString(),
    sortOrder: 1,
  });

  const mockGames = [
    makeGameCard('g-cricket', 'cricket-hit', 'Cricket Hit', 'cricket-hit', 'SPORTS'),
    makeGameCard('g-ocean', 'ocean-hunter', 'Ocean Hunter', 'ocean-hunter', 'SHOOTING'),
    makeGameCard('g-merge', 'merge-tiles', 'Merge Tiles', 'merge-tiles', 'PUZZLE'),
    makeGameCard('g-highway', 'highway-racer', 'Highway Racer', 'highway-racer', 'RACING'),
    makeGameCard('g-chess', 'chess-duel', 'Chess Duel', 'chess-duel', 'STRATEGY'),
    makeGameCard('g-snake', 'snake-rush', 'Snake Rush', 'snake-rush', 'ARCADE'),
  ];

  let nextSettlementWin = true;
  let nextDurationSeconds = 60;
  let sessionCounter = 0;

  await page.route('**/api/**', async (route) => {
    const req = route.request();
    const url = req.url();
    const ok = (data, meta) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ success: true, data, ...(meta ? { meta } : {}) }),
      });

    if (url.includes('/auth/me')) {
      return ok({
        user: {
          id: 'test-player-1',
          username: 'mobile_qa',
          displayName: 'Mobile QA',
          role: 'PLAYER',
          effectiveStatus: 'ACTIVE',
          mustChangePassword: false,
          mfaEnabled: false,
          preferences: { themePreference: 'dark', language: 'en', reducedMotion: false },
        },
        session: {
          id: 'auth-sess-1',
          mfaRequired: false,
          mfaEnrollmentRequired: false,
          expiresAt: new Date(Date.now() + 3600_000).toISOString(),
        },
      });
    }
    if (url.includes('/player/profile')) {
      return ok({
        id: 'test-player-1',
        username: 'mobile_qa',
        displayName: 'Mobile QA',
        effectiveStatus: 'ACTIVE',
        preferences: { themePreference: 'dark', language: 'en', reducedMotion: false },
      });
    }
    if (url.includes('/player/home')) {
      return ok({
        lobbyEnabled: true,
        branding: { platformName: 'CASENO' },
        homeSections: {
          showAnnouncements: false,
          showFeatured: true,
          showContinuePlaying: false,
          showFavorites: false,
          showCategories: true,
          showPopular: true,
        },
        player: {
          id: 'test-player-1',
          displayName: 'Mobile QA',
          username: 'mobile_qa',
          preferences: { themePreference: 'dark', language: 'en', reducedMotion: false },
        },
        coinSymbol: 'Coins',
        wallet: {
          id: 'w-1',
          balance: '500',
          reservedBalance: '0',
          availableBalance: '500',
          currencyLabel: 'Virtual Coins',
        },
        featuredGames: mockGames,
        recentlyPlayed: [],
        favoriteGames: [],
        favorites: [],
        announcements: [],
        categories: [
          { id: 'c1', slug: 'SPORTS', name: 'Sports', sortOrder: 1 },
          { id: 'c2', slug: 'SHOOTING', name: 'Shooting', sortOrder: 2 },
        ],
      });
    }
    if (url.includes('/player/game-categories')) {
      return ok({
        items: [
          { id: 'c1', slug: 'SPORTS', name: 'Sports', sortOrder: 1 },
          { id: 'c2', slug: 'SHOOTING', name: 'Shooting', sortOrder: 2 },
          { id: 'c3', slug: 'PUZZLE', name: 'Puzzle', sortOrder: 3 },
          { id: 'c4', slug: 'RACING', name: 'Racing', sortOrder: 4 },
          { id: 'c5', slug: 'STRATEGY', name: 'Strategy', sortOrder: 5 },
          { id: 'c6', slug: 'ARCADE', name: 'Arcade', sortOrder: 6 },
        ],
      });
    }
    if (url.match(/\/player\/games(\?|$)/)) {
      return ok(
        { items: mockGames },
        { pagination: { page: 1, limit: 100, total: mockGames.length, totalPages: 1 } },
      );
    }
    if (url.includes('/player/wallet')) {
      return ok({
        wallet: {
          id: 'w-1',
          balance: '500',
          reservedBalance: '0',
          availableBalance: '500',
          currencyLabel: 'Virtual Coins',
        },
        policy: {
          coinSymbol: 'Coins',
          coinName: 'Virtual Coins',
        },
      });
    }
    if (url.includes('/notifications/unread-count')) {
      return ok({ unreadCount: 0, count: 0 });
    }
    if (url.includes('/player/notifications')) {
      return ok({ items: [], unreadCount: 0 });
    }
    if (url.includes('/player/game-stats') || url.includes('/player/stats')) {
      return ok({ items: [] });
    }
    if (url.match(/\/player\/games\/[^/]+$/)) {
      const id = url.split('/').pop();
      const g = mockGames.find((m) => m.id === id || m.slug === id) ?? mockGames[0];
      return ok({
        ...g,
        engineVersion: '1.0.0',
        supportedDifficulties: ['medium'],
        gameConfig: {
          gameMode: 'COMPETITIVE',
          walletSettlementEnabled: true,
          entryFeeOptions: [10, 20, 50, 100],
          defaultFeeIndex: 2,
          targetScoreByFee: [500, 700, 900, 1200],
          winMultiplier: 2,
          maxPayoutPerSession: 500,
          sessionDurationSeconds: 60,
          soundEffectsEnabled: true,
          masterVolume: 0.7,
        },
      });
    }
    const startMatch = url.match(/\/player\/games\/([^/]+)\/sessions$/);
    if (startMatch && req.method() === 'POST') {
      sessionCounter += 1;
      const idOrSlug = decodeURIComponent(startMatch[1]);
      const g = mockGames.find((m) => m.id === idOrSlug || m.slug === idOrSlug) ?? mockGames[0];
      return ok({
        id: `sess-${sessionCounter}`,
        referenceCode: `REF-${sessionCounter}`,
        engineKey: g.engineKey,
        configVersion: 1,
        difficulty: 'medium',
        initSeed: 12345 + sessionCounter,
        configSnapshot: {
          sessionDurationSeconds: nextDurationSeconds,
          soundEffectsEnabled: true,
          masterVolume: 0.7,
        },
        expiresAt: new Date(Date.now() + 120_000).toISOString(),
        entryFee: 50,
        targetScore: 900,
      });
    }
    if (url.includes('/pause') || url.includes('/resume') || url.includes('/abandon')) {
      return ok({ status: 'OK' });
    }
    if (url.includes('/complete')) {
      const win = nextSettlementWin;
      return ok({
        session: {
          id: `sess-${sessionCounter}`,
          settlementStatus: win ? 'SETTLED_WIN' : 'SETTLED_LOSS',
          validationStatus: 'VERIFIED',
          validatedScore: win ? 1050 : 420,
          payoutAmount: win ? 100 : 0,
        },
      });
    }
    return ok({});
  });

  await page.goto(`${BASE}/player`, { waitUntil: 'networkidle' });
  await page.waitForSelector('text=Cricket Hit', { timeout: 8000 });

  // Scroll lobby slightly to verify scroll restoration
  await page.evaluate(() => window.scrollTo(0, 120));
  const initialScrollY = await page.evaluate(() => window.scrollY);

  // Screenshot 1 & 2: Launch popup & Coin selection
  await page.locator('button:has-text("Play now: Cricket Hit"), button:has-text("Play now")').first().click();
  await page.waitForSelector('[data-testid="coin-tier-100"]', { timeout: 5000 });
  await page.waitForTimeout(300);
  await page.screenshot({ path: path.join(SHOT_DIR, '01-mobile-launch-popup.png') });
  report.screenshots.push('01-mobile-launch-popup.png');

  // Click a coin tier
  await page.locator('[data-testid="coin-tier-100"]').click();
  await page.waitForTimeout(150);
  await page.screenshot({ path: path.join(SHOT_DIR, '02-coin-selection.png') });
  report.screenshots.push('02-coin-selection.png');

  // Android Back closes Launch popup
  await page.goBack();
  await page.waitForTimeout(220);
  report.launchFlow.backOnLaunchClosed = !(await page.locator('[data-testid="game-launch-overlay"]').count());

  // 10 consecutive launch -> exit cycles (plus capture screenshots on first full play)
  for (let c = 0; c < 10; c += 1) {
    await page.locator('button:has-text("Play now: Cricket Hit"), button:has-text("Play now")').first().click();
    await page.waitForSelector('[data-testid="game-launch-overlay"]', { timeout: 5000 });

    const playNow = page.locator('[data-testid="launch-play-now-btn"]');
    await playNow.click();

    if (c === 0) {
      // Try capturing loading screen briefly
      const loadingVisible = await page.locator('[data-testid="game-loading-screen"]').isVisible().catch(() => false);
      if (loadingVisible) {
        await page.screenshot({ path: path.join(SHOT_DIR, '03-loading-transition.png') });
        report.screenshots.push('03-loading-transition.png');
      }
    }

    await page.waitForSelector('[data-testid="gameplay-container"]', { timeout: 6000 });
    await page.waitForTimeout(220);

    if (c === 0) {
      // Portrait gameplay screenshot
      await page.screenshot({ path: path.join(SHOT_DIR, '04-portrait-gameplay.png') });
      report.screenshots.push('04-portrait-gameplay.png');

      // Test native fullscreen fallback button (should not crash or block)
      await page.click('[data-testid="gameplay-fullscreen-btn"]');
      await page.waitForTimeout(100);
      report.launchFlow.fullscreenFallbackWorked = await page.locator('[data-testid="gameplay-container"]').isVisible();

      // Pause menu screenshot
      await page.click('[data-testid="gameplay-pause-btn"]');
      await page.waitForTimeout(150);
      await page.screenshot({ path: path.join(SHOT_DIR, '07-pause-menu.png') });
      report.screenshots.push('07-pause-menu.png');

      // Audio settings screenshot
      await page.click('[data-testid="gameplay-audio-settings-btn"]');
      await page.waitForTimeout(150);
      await page.screenshot({ path: path.join(SHOT_DIR, '09-audio-settings.png') });
      report.screenshots.push('09-audio-settings.png');
      await page.click('[data-testid="gameplay-audio-settings-btn"]');

      // Resume
      await page.click('[data-testid="gameplay-pause-btn"]');
      await page.waitForTimeout(100);

      // Android Back during gameplay opens Exit Confirmation
      await page.goBack();
      await page.waitForTimeout(180);
      report.launchFlow.backOnPlayOpenedConfirm = await page.locator('[data-testid="gameplay-exit-confirm"]').isVisible();
      await page.screenshot({ path: path.join(SHOT_DIR, '08-exit-confirmation.png') });
      report.screenshots.push('08-exit-confirmation.png');

      // Android Back while Exit Confirmation is open dismisses it cleanly
      await page.goBack();
      await page.waitForTimeout(180);
      report.launchFlow.backOnConfirmResumed = !(await page.locator('[data-testid="gameplay-exit-confirm"]').isVisible());

      // Landscape rotation screenshot
      await page.setViewportSize({ width: 844, height: 390 });
      await page.waitForTimeout(200);
      await page.screenshot({ path: path.join(SHOT_DIR, '05-landscape-gameplay.png') });
      report.screenshots.push('05-landscape-gameplay.png');
      await page.setViewportSize({ width: 390, height: 844 });
      await page.waitForTimeout(150);
    }

    await page.click('[data-testid="gameplay-exit-btn"]');
    await page.waitForSelector('[data-testid="confirm-exit-btn"]', { timeout: 3000 });
    await page.click('[data-testid="confirm-exit-btn"]');
    await page.waitForSelector('[data-testid="game-launch-overlay"]', { state: 'detached', timeout: 3000 });
    report.launchFlow.cyclesPassed += 1;
  }

  const afterExitScrollY = await page.evaluate(() => window.scrollY);
  report.launchFlow.lobbyScrollRestored = Math.abs(afterExitScrollY - initialScrollY) <= 5;
  await page.screenshot({ path: path.join(SHOT_DIR, '12-lobby-restoration.png') });
  report.screenshots.push('12-lobby-restoration.png');

  // Test Rotate-Device Overlay on Ocean Hunter (landscape preferred) in portrait 390x844
  await page.locator('button:text-is("Ocean Hunter")').first().click();
  await page.waitForSelector('[data-testid="game-launch-overlay"]', { timeout: 5000 });
  await page.locator('[data-testid="launch-play-now-btn"]').click();
  await page.waitForSelector('[data-testid="gameplay-container"]', { timeout: 6000 });
  await page.waitForTimeout(220);
  const rotateVisible = await page.locator('[data-testid="rotate-device-overlay"]').isVisible();
  if (rotateVisible) {
    await page.screenshot({ path: path.join(SHOT_DIR, '06-rotate-device-overlay.png') });
    report.screenshots.push('06-rotate-device-overlay.png');
  }
  await page.setViewportSize({ width: 844, height: 390 });
  await page.waitForTimeout(200);
  const autoDismissed = !(await page.locator('[data-testid="rotate-device-overlay"]').isVisible());
  report.launchFlow.rotateOverlayShownAndDismissed = rotateVisible && autoDismissed;
  await page.setViewportSize({ width: 390, height: 844 });
  await page.click('[data-testid="gameplay-exit-btn"]');
  await page.click('[data-testid="confirm-exit-btn"]');
  await page.waitForSelector('[data-testid="game-launch-overlay"]', { state: 'detached', timeout: 3000 });

  // Test Victory & Loss Result Overlays (2-second session completion)
  nextDurationSeconds = 2;
  nextSettlementWin = true;
  await page.locator('button:has-text("Play now: Cricket Hit"), button:has-text("Play now")').first().click();
  await page.waitForSelector('[data-testid="game-launch-overlay"]', { timeout: 5000 });
  await page.locator('[data-testid="launch-play-now-btn"]').click();
  await page.waitForSelector('[data-testid="game-result-overlay"]', { timeout: 80000 });
  await page.waitForTimeout(250);
  await page.screenshot({ path: path.join(SHOT_DIR, '10-victory-result.png') });
  report.screenshots.push('10-victory-result.png');

  nextSettlementWin = false;
  await page.locator('[data-testid="game-result-overlay"] button:has-text("Play Again")').click();
  await page.waitForSelector('[data-testid="game-result-overlay"]', { timeout: 110000 });
  await page.waitForTimeout(250);
  await page.screenshot({ path: path.join(SHOT_DIR, '11-loss-result.png') });
  report.screenshots.push('11-loss-result.png');
  report.launchFlow.victoryAndLossRendered = true;
  await page.locator('[data-testid="game-result-overlay"] button:has-text("Back to Lobby")').click();
  await page.waitForTimeout(200);
  nextDurationSeconds = 60;

  // Create combined contact sheet HTML -> PNG
  const imgs = report.screenshots.map((f) => {
    const b64 = fs.readFileSync(path.join(SHOT_DIR, f)).toString('base64');
    return `<div class="card"><img src="data:image/png;base64,${b64}" /><div class="cap">${f}</div></div>`;
  });
  await page.setViewportSize({ width: 1280, height: 960 });
  await page.setContent(`
    <html><body style="margin:0;background:#070b14;color:#e2e8f0;font-family:system-ui,sans-serif;padding:20px;">
      <h2 style="margin:0 0 12px 0;">CASENO Phase 5C.1 — Mobile Responsive &amp; Navigation Evidence</h2>
      <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:14px;">
        ${imgs.join('')}
      </div>
      <style>
        .card{background:#111827;border:1px solid #334155;border-radius:10px;padding:8px;text-align:center;}
        img{width:100%;height:210px;object-fit:contain;border-radius:6px;background:#020617;}
        .cap{margin-top:6px;font-size:11px;color:#94a3b8;}
      </style>
    </body></html>
  `);
  await page.screenshot({ path: path.join(SHOT_DIR, 'MOBILE_PREVIEW_SHEET.png'), fullPage: true });
  await mobileCtx.close();
} finally {
  await browser.close();
}

console.log(JSON.stringify(report, null, 2));
