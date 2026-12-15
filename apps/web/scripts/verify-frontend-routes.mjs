import { chromium } from 'file:///C:/Users/admin/.gemini/antigravity-cli/brain/bc5a0c4c-7c8e-4a2f-9f48-8553a8bc7447/scratch/node_modules/playwright-core/index.mjs';
import fs from 'node:fs';
import path from 'node:path';

const BASE = 'http://localhost:5173';
const DIR = 'D:\\Projects\\CASENO\\docs\\ui-review\\phase-6e-recovery';
fs.mkdirSync(DIR, { recursive: true });

const browser = await chromium.launch({
  headless: true,
  executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
});

const page = await browser.newPage({ viewport: { width: 1366, height: 768 } });
const consoleErrors = [];
const pageErrors = [];
page.on('console', (m) => {
  if (m.type() === 'error') consoleErrors.push(m.text());
});
page.on('pageerror', (e) => pageErrors.push(String(e)));

let currentRole = 'PLAYER';

await page.route('**/api/**', async (route) => {
  const url = route.request().url();
  const ok = (data, meta) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ success: true, data, ...(meta ? { meta } : {}) }),
    });

  if (url.includes('/auth/me')) {
    return ok({
      user: {
        id: 'u1',
        username: currentRole.toLowerCase(),
        displayName: currentRole,
        role: currentRole,
        effectiveStatus: 'ACTIVE',
        mustChangePassword: false,
        mfaEnabled: false,
        preferences: { themePreference: 'dark', language: 'en', reducedMotion: false },
      },
      session: {
        id: 's1',
        mfaRequired: false,
        mfaEnrollmentRequired: false,
        expiresAt: new Date(Date.now() + 3600_000).toISOString(),
      },
    });
  }

  // Player endpoints
  if (url.includes('/player/home')) {
    return ok({
      lobbyEnabled: true,
      branding: { platformName: 'CASENO', nonMonetaryNotice: 'Virtual coins only.' },
      homeSections: {
        showAnnouncements: false,
        showFeatured: true,
        showContinuePlaying: false,
        showFavorites: false,
        showCategories: true,
        showPopular: true,
      },
      player: {
        id: 'u1',
        displayName: 'QA Player',
        username: 'qa_player',
        preferences: { themePreference: 'dark', language: 'en', reducedMotion: false },
      },
      coinSymbol: 'Coins',
      wallet: { id: 'w1', balance: '1250', reservedBalance: '50', availableBalance: '1200' },
      featuredGames: [],
      recentlyPlayed: [],
      favoriteGames: [],
      favorites: [],
      announcements: [],
      categories: [],
    });
  }
  if (url.includes('/player/wallet/transactions')) {
    return ok(
      { items: [] },
      { pagination: { page: 1, limit: 20, total: 0, totalPages: 1 } },
    );
  }
  if (url.includes('/player/wallet')) {
    return ok({
      wallet: { id: 'w1', balance: '1250', reservedBalance: '50', availableBalance: '1200' },
      policy: { coinSymbol: 'Coins', coinDisplayName: 'Virtual Coins', showReservedBreakdown: true },
    });
  }

  // Admin endpoints (matching actual DTOs)
  if (url.includes('/admin/dashboard')) {
    return ok({
      counts: {
        totalPlayers: 12,
        activePlayers: 10,
        suspendedPlayers: 2,
        maxPlayersAllowed: 50,
        remainingCapacity: 38,
        maintenanceMode: false,
        creationEnabled: true,
      },
      adminAccount: {
        id: 'a1',
        username: 'admin1',
        displayName: 'Admin One',
        effectiveStatus: 'ACTIVE',
      },
      recentPlayers: [],
      recentSecurityActivity: [],
      recentPlayerActivity: [],
      recentSecurityActivity: [],
      recentAdminActivity: [],
      recentAdmins: [],
      recentAccounts: [],
      securityAlerts: [],
      recentActivity: [],
    });
  }
  if (url.includes('/admin/coins/overview')) {
    return ok({
      ownWallet: { id: 'aw1', balance: '5000', reservedBalance: '0', availableBalance: '5000' },
      assignedPlayersTotalBalance: '2500',
      policy: { coinSymbol: 'Coins', coinDisplayName: 'Virtual Coins' },
      recentTransactions: [],
    });
  }
  if (url.includes('/admin/coin-returns/overview')) {
    return ok({
      counts: { pending: 1, completed: 4, approved: 4, rejected: 0 },
    });
  }

  // Super Admin endpoints (matching actual DTOs)
  if (url.includes('/super-admin/dashboard')) {
    return ok({
      counts: {
        adminsTotal: 4,
        adminsActive: 4,
        adminsSuspended: 0,
        playersTotal: 12,
        playersActive: 10,
        playersSuspended: 2,
      },
      platformStatus: {
        maintenanceMode: false,
        gamesCount: 60,
        enabledGamesCount: 60,
        configuredSettingsCount: 12,
        totalRegisteredSettingsCount: 15,
      },
      recentSecurityActivity: [],
      recentAdminActivity: [],
      recentAdmins: [],
      recentAccounts: [],
      securityAlerts: [],
      recentActivity: [],
    });
  }
  if (url.includes('/super-admin/coins/overview')) {
    return ok({
      supply: {
        treasuryBalance: '100000',
        totalIssuedSupply: '150000',
        treasuryAvailable: '100000',
        gamePoolAvailable: '25000',
        totalCirculating: '150000',
      },
      latestReconciliation: null,
      policy: { coinSymbol: 'Coins', coinDisplayName: 'Virtual Coins' },
    });
  }
  if (url.includes('/super-admin/coin-returns/overview')) {
    return ok({
      counts: { pending: 1, completed: 8, approved: 8, rejected: 1 },
    });
  }

  return ok(
    { items: [] },
    { pagination: { page: 1, limit: 20, total: 0, totalPages: 1 } },
  );
});

const routes = [
  { role: 'PLAYER', url: '/player', shot: 'PLAYER_LOBBY.png', readyText: 'CASENO' },
  { role: 'PLAYER', url: '/player/wallet', shot: 'PLAYER_WALLET.png', readyText: 'My Virtual Coin Wallet' },
  { role: 'ADMIN', url: '/admin', shot: 'ADMIN_DASHBOARD.png', readyText: 'Admin Overview' },
  { role: 'ADMIN', url: '/admin/players', shot: 'ADMIN_PLAYERS.png', readyText: 'My Players' },
  { role: 'SUPER_ADMIN', url: '/super-admin', shot: 'SUPER_ADMIN_DASHBOARD.png', readyText: 'Platform Overview' },
  { role: 'SUPER_ADMIN', url: '/super-admin/admins', shot: 'SUPER_ADMIN_ADMINS.png', readyText: 'Admin Management' },
];

const results = [];
for (const r of routes) {
  currentRole = r.role;
  await page.goto(`${BASE}${r.url}`, { waitUntil: 'domcontentloaded' });
  try {
    await page.waitForSelector(`text=${r.readyText}`, { timeout: 8000 });
  } catch (err) {
    await page.screenshot({ path: path.join(DIR, `DEBUG_${r.shot}`) });
    const bodyText = await page.locator('body').innerText().catch(() => '');
    console.error(`Failed on ${r.url} (current URL: ${page.url()}). Body:\n${bodyText.slice(0, 500)}`);
    console.error('Console errors:', consoleErrors);
    console.error('Page errors:', pageErrors);
    throw err;
  }
  await page.waitForTimeout(200);

  const hasAppError = await page.locator('text=Application Error').isVisible().catch(() => false);
  if (hasAppError) {
    throw new Error(`Application Error visible on ${r.url}`);
  }
  await page.screenshot({ path: path.join(DIR, r.shot) });
  results.push({ url: r.url, role: r.role, status: 'PASS' });
}

await browser.close();
console.log(JSON.stringify({ results, consoleErrors, pageErrors }, null, 2));
if (consoleErrors.length > 0 || pageErrors.length > 0) {
  process.exitCode = 1;
}
