/**
 * Shared Section 4A competitive configuration fields and sanitizer, reused by every
 * competitive-capable engine. Identical bounds apply to every player; wallet settlement
 * stays gated off by default (`walletSettlementEnabled: false`).
 */
export type CompetitiveGameMode = 'FREE_PRACTICE' | 'COMPETITIVE';
export type FeeQuad = [number, number, number, number];

export interface CompetitiveConfigFields {
  gameMode: CompetitiveGameMode;
  entryFeeOptions: FeeQuad;
  defaultEntryFee: number;
  targetScoreByFee: FeeQuad;
  winMultiplier: 2;
  maxPayoutPerSession: number;
  dailyNetWinCap: number;
  dailyEntryLimit: number;
  sessionCooldown: number;
  walletSettlementEnabled: boolean;
}

export function clampNumber(val: unknown, min: number, max: number, fallback: number): number {
  if (typeof val !== 'number' || !Number.isFinite(val)) return fallback;
  return Math.min(max, Math.max(min, val));
}

export function clampInt(val: unknown, min: number, max: number, fallback: number): number {
  return Math.round(clampNumber(val, min, max, fallback));
}

export function pickBool(val: unknown, fallback: boolean): boolean {
  return typeof val === 'boolean' ? val : fallback;
}

export function sanitizeCompetitiveFields(
  src: Record<string, unknown>,
  defaults: CompetitiveConfigFields,
): CompetitiveConfigFields {
  let entryFeeOptions: FeeQuad = [...defaults.entryFeeOptions];
  if (Array.isArray(src.entryFeeOptions) && src.entryFeeOptions.length === 4) {
    const p = src.entryFeeOptions.map((v) => clampInt(v, 1, 10000, 0));
    if (p[0]! > 0 && p[0]! < p[1]! && p[1]! < p[2]! && p[2]! < p[3]!) {
      entryFeeOptions = [p[0]!, p[1]!, p[2]!, p[3]!];
    }
  }
  const candidate =
    typeof src.defaultEntryFee === 'number' ? Math.round(src.defaultEntryFee) : defaults.defaultEntryFee;
  const defaultEntryFee = entryFeeOptions.includes(candidate) ? candidate : entryFeeOptions[2];

  const winMultiplier = 2 as const;
  const minPayout = entryFeeOptions[3] * winMultiplier;
  const maxPayoutPerSession = Math.max(
    minPayout,
    clampInt(src.maxPayoutPerSession, minPayout, 100000, defaults.maxPayoutPerSession),
  );

  let targetScoreByFee: FeeQuad = [...defaults.targetScoreByFee];
  if (Array.isArray(src.targetScoreByFee) && src.targetScoreByFee.length === 4) {
    const t = src.targetScoreByFee.map((v, i) => clampInt(v, 100, 100000, defaults.targetScoreByFee[i]!));
    targetScoreByFee = [t[0]!, t[1]!, t[2]!, t[3]!];
  }

  return {
    gameMode:
      src.gameMode === 'FREE_PRACTICE' || src.gameMode === 'COMPETITIVE'
        ? src.gameMode
        : defaults.gameMode,
    entryFeeOptions,
    defaultEntryFee,
    targetScoreByFee,
    winMultiplier,
    maxPayoutPerSession,
    dailyNetWinCap: clampInt(src.dailyNetWinCap, 100, 500000, defaults.dailyNetWinCap),
    dailyEntryLimit: clampInt(src.dailyEntryLimit, 1, 200, defaults.dailyEntryLimit),
    sessionCooldown: clampInt(src.sessionCooldown, 0, 300, defaults.sessionCooldown),
    walletSettlementEnabled: pickBool(src.walletSettlementEnabled, defaults.walletSettlementEnabled),
  };
}

export function resolveDefaultTargetScore(cfg: CompetitiveConfigFields): number {
  const idx = Math.max(0, cfg.entryFeeOptions.indexOf(cfg.defaultEntryFee));
  return cfg.targetScoreByFee[idx] ?? cfg.targetScoreByFee[2];
}
