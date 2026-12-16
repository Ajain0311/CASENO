import type { FreePlayDifficulty } from '@caseno/shared';
import { isInsufficientBalanceError } from '@/lib/wallet-balance';
import { ApiClientError } from '@/services/api-client';

export type LaunchPhase =
  | 'IDLE'
  | 'SELECTING'
  | 'AUTHORIZING_AND_LOADING'
  | 'PLAYING'
  | 'FINALIZING'
  | 'RESULT';

export interface AuthorizedGameSessionBoundary {
  sessionId: string;
  referenceCode?: string;
  engineKey: string;
  configVersion: number;
  difficulty: FreePlayDifficulty;
  initSeed: string;
  configSnapshot: Record<string, unknown>;
  expiresAt: string;
  entryFee: number;
  targetScore: number;
  potentialPayout: number;
}

export interface ResolvedGameFeeConfig {
  isCompetitive: boolean;
  feeOptions: number[];
  targetScores: number[];
  defaultFeeIndex: number;
  winMultiplier: number;
  maxPayoutPerSession: number | null;
}

/**
 * Extracts competitive entry fee tiers, target scores, and payout rules
 * strictly from the server-provided gameConfig snapshot.
 */
export function resolveGameFeeConfig(
  rawConfig: Record<string, unknown> | null | undefined,
): ResolvedGameFeeConfig {
  const cfg = (rawConfig ?? {}) as Record<string, unknown>;
  const isCompetitive = cfg.gameMode === 'COMPETITIVE' && cfg.walletSettlementEnabled === true;

  const feeOptions = Array.isArray(cfg.entryFeeOptions)
    ? cfg.entryFeeOptions.filter((v): v is number => typeof v === 'number' && v > 0)
    : [];

  const targetScores = Array.isArray(cfg.targetScoreByFee)
    ? cfg.targetScoreByFee.filter((v): v is number => typeof v === 'number' && v >= 0)
    : [];

  const defaultFee = typeof cfg.defaultEntryFee === 'number' ? cfg.defaultEntryFee : undefined;
  const idx = defaultFee !== undefined ? feeOptions.indexOf(defaultFee) : -1;
  const defaultFeeIndex = idx >= 0 ? idx : feeOptions.length > 2 ? 2 : 0;

  const winMultiplier = 2; // Match the authoritative competitive payout rule.
  const maxPayoutPerSession =
    typeof cfg.maxPayoutPerSession === 'number' && cfg.maxPayoutPerSession > 0
      ? cfg.maxPayoutPerSession
      : null;

  return {
    isCompetitive: isCompetitive && feeOptions.length > 0,
    feeOptions,
    targetScores,
    defaultFeeIndex,
    winMultiplier,
    maxPayoutPerSession,
  };
}

export function computeTierPayout(
  entryFee: number,
  winMultiplier: number,
  maxPayoutPerSession: number | null,
): { grossPayout: number; netProfit: number } {
  const raw = Math.round(entryFee * winMultiplier);
  const grossPayout = maxPayoutPerSession !== null ? Math.min(raw, maxPayoutPerSession) : raw;
  const netProfit = Math.max(0, grossPayout - entryFee);
  return { grossPayout, netProfit };
}

/**
 * Converts any API or runtime error into a friendly, actionable player message
 * without exposing raw stack traces, session IDs, engine keys, or DB errors.
 */
export function friendlyLaunchError(err: unknown): string {
  if (isInsufficientBalanceError(err as { code?: string; message?: string })) {
    return 'Your available coin balance is not enough for this entry. Choose a lower coin tier or ask your admin for coins.';
  }
  if (err instanceof ApiClientError) {
    if (err.code === 'GAME_POOL_UNAVAILABLE') return 'This round is temporarily unavailable. Your coins are safe.';
    if (err.code === 'SESSION_COOLDOWN_ACTIVE') return 'Give it a few seconds before the next round.';
    if (err.code === 'DAILY_ENTRY_LIMIT_REACHED') return 'You’ve played all your rounds for today.';
    if (err.statusCode === 401 || err.statusCode === 403) {
      return 'Your session expired. Please sign in again to play.';
    }
    if (err.statusCode === 429) {
      return 'Too many requests right now. Wait a few seconds and try again.';
    }
    if (err.statusCode >= 500) {
      return 'We could not reach the game server. Please try again in a moment.';
    }
    return 'Unable to start this round right now. Please try again.';
  }
  return 'Connection interrupted. Check your network and try again.';
}

export function createSessionIdempotencyKey(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `gs-${crypto.randomUUID()}`;
  }
  return `gs-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}
