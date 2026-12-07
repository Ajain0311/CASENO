/**
 * Centralized Application Configuration (Client-Safe, Non-Secret)
 * Single source of truth for branding, UI defaults, pagination, localization, and feature flags.
 */
export const APP_CONFIG = {
  platformName: 'CASENO',
  platformTagline: 'Multi-Tier Virtual Gaming Management Platform',
  branding: {
    shortName: 'CASENO',
    supportNotice: 'Virtual coins are non-purchasable and non-redeemable.',
  },
  defaultTheme: 'dark' as 'light' | 'dark' | 'system',
  pagination: {
    defaultPage: 1,
    defaultPageSize: 20,
    maxPageSize: 100,
  },
  supportedLanguages: ['en'] as const,
  defaultLanguage: 'en' as const,
  defaultTimezone: 'UTC',
  featureFlags: {
    authEnabled: true, // Activated in Phase 2
    virtualCoinLedgerEnabled: true, // Activated in Phase 5
    returnRequestsEnabled: true, // Activated in Phase 6
    freePlayGamesEnabled: false, // Enabled in Phase 8
  },
} as const;

export type AppConfig = typeof APP_CONFIG;
