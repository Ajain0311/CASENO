import { Router, type IRouter } from 'express';
import { APP_CONFIG, BUSINESS_CONFIG_DEFAULTS, getSettingDefinition } from '@caseno/config';
import type {
  HealthPayload,
  PublicPlatformOverviewDto,
  ReadinessPayload,
} from '@caseno/shared';
import { getServerEnv } from '../../config/index.js';
import { checkDatabaseReadiness, getPrismaClient } from '../../database/prisma.js';
import { sendSuccess } from '../../utils/api-response.js';

export const systemRouter: IRouter = Router();

const FALLBACK_PUBLIC_CATEGORIES = [
  { slug: 'card', name: 'Card Games', description: 'Free-play virtual card challenges and table mechanics.' },
  { slug: 'puzzle', name: 'Puzzle Games', description: 'Logic, tile, and spatial reasoning challenges.' },
  { slug: 'arcade', name: 'Arcade Games', description: 'Fast-paced timed and reflex virtual games.' },
  { slug: 'strategy', name: 'Strategy Games', description: 'Tactical planning and turn-based matchups.' },
  { slug: 'board', name: 'Board Games', description: 'Classic grid and board free-play formats.' },
  { slug: 'memory', name: 'Memory Games', description: 'Pattern recall and sequence training rounds.' },
  { slug: 'number', name: 'Number Games', description: 'Probability, arithmetic, and sequence challenges.' },
  { slug: 'casual', name: 'Casual Games', description: 'Accessible quick-session free-play games.' },
];

systemRouter.get('/health', (req, res) => {
  const env = getServerEnv();

  const payload: HealthPayload = {
    status: 'ok',
    service: 'caseno-api',
    environment: env.NODE_ENV,
    uptimeSeconds: Math.floor(process.uptime()),
  };

  sendSuccess(req, res, payload, 200);
});

systemRouter.get('/ready', async (req, res) => {
  const database = await checkDatabaseReadiness();
  const isReady = database.status === 'healthy';

  const payload: ReadinessPayload = {
    status: isReady ? 'ready' : 'not_ready',
    checks: {
      database,
    },
  };

  sendSuccess(req, res, payload, isReady ? 200 : 503);
});

/**
 * Public non-sensitive branding and category overview for Landing & Login screens.
 * Never exposes protected users, wallets, game internals, or private settings.
 */
systemRouter.get('/public-config', async (req, res) => {
  const fallback: PublicPlatformOverviewDto = {
    platformName: APP_CONFIG.platformName,
    platformDescription: APP_CONFIG.platformTagline,
    brandingNotice: APP_CONFIG.branding.supportNotice,
    platformLogoRef: null,
    defaultTheme: APP_CONFIG.defaultTheme,
    playerDefaultTheme: 'dark',
    maintenanceMode: BUSINESS_CONFIG_DEFAULTS.maintenanceMode,
    categories: FALLBACK_PUBLIC_CATEGORIES,
  };

  const prisma = getPrismaClient();
  if (!prisma) {
    sendSuccess(req, res, fallback, 200);
    return;
  }

  try {
    const publicKeys = [
      'general.platform_name',
      'general.platform_description',
      'general.branding_notice',
      'general.platform_logo_ref',
      'general.default_theme',
      'general.player_default_theme',
      'general.maintenance_mode',
    ];

    const [settingsRows, categoryRows] = await Promise.all([
      prisma.systemSetting.findMany({
        where: { key: { in: publicKeys }, isPublic: true },
        select: { key: true, value: true },
      }),
      prisma.gameCategory.findMany({
        where: { isEnabled: true },
        orderBy: [{ displayOrder: 'asc' }, { name: 'asc' }],
        select: { slug: true, name: true, description: true },
      }),
    ]);

    const map = new Map(settingsRows.map((s) => [s.key, s.value]));
    const readStr = (key: string, dflt: string): string => {
      const val = map.get(key);
      if (typeof val === 'string') return val;
      const def = getSettingDefinition(key)?.defaultValue;
      return typeof def === 'string' ? def : dflt;
    };
    const readTheme = (
      key: string,
      dflt: 'light' | 'dark' | 'system',
    ): 'light' | 'dark' | 'system' => {
      const v = map.get(key);
      return v === 'light' || v === 'dark' || v === 'system' ? v : dflt;
    };

    const logoRaw = readStr('general.platform_logo_ref', '').trim();
    const payload: PublicPlatformOverviewDto = {
      platformName: readStr('general.platform_name', fallback.platformName),
      platformDescription: readStr('general.platform_description', fallback.platformDescription),
      brandingNotice: readStr('general.branding_notice', fallback.brandingNotice),
      platformLogoRef: logoRaw.length > 0 ? logoRaw : null,
      defaultTheme: readTheme('general.default_theme', fallback.defaultTheme),
      playerDefaultTheme: readTheme('general.player_default_theme', 'dark'),
      maintenanceMode:
        typeof map.get('general.maintenance_mode') === 'boolean'
          ? (map.get('general.maintenance_mode') as boolean)
          : fallback.maintenanceMode,
      categories: categoryRows.length > 0 ? categoryRows : FALLBACK_PUBLIC_CATEGORIES,
    };

    sendSuccess(req, res, payload, 200);
  } catch {
    sendSuccess(req, res, fallback, 200);
  }
});
