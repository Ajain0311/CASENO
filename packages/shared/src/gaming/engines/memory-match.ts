import { createSeededRng, seededShuffle } from '../rng.js';
import type {
  CanonicalDifficulty,
  GameEngineCatalogSeed,
  GameValidationOutcome,
} from '../types.js';

export type MemoryCardTheme = 'symbols' | 'geometric' | 'space' | 'nature';

export interface MemoryMatchConfig {
  pairCount: 4 | 6 | 8 | 10 | 12;
  cardTheme: MemoryCardTheme;
  previewDurationMs: 0 | 1500 | 3000 | 5000;
  timeLimitSeconds: number;
}

export interface MemoryCardItem {
  index: number;
  pairKey: string;
}

export interface MemoryMatchSubmissionPayload {
  turns: Array<[number, number]>;
  reportedScore: number;
  elapsedSeconds: number;
}

export const MEMORY_MATCH_ENGINE_VERSION = '1.0.0';

export const MEMORY_MATCH_CATALOG_SEED: GameEngineCatalogSeed = {
  engineKey: 'memory-match',
  slug: 'memory-match',
  name: 'Memory Match',
  categorySlug: 'memory',
  description:
    'Card-matching challenge with customizable themes, preview windows, and full server-side turn verification.',
  instructions:
    'Flip two cards at a time to locate all matching pairs before the countdown ends. Fewer mismatched turns earn a higher accuracy bonus.',
  accessibilityInfo:
    'Full keyboard tab/enter card selection, high-contrast card labels, ARIA card states, and adjustable preview timing.',
  displayOrder: 4,
  supportedDifficulties: ['easy', 'medium', 'hard', 'expert'],
  engineVersion: MEMORY_MATCH_ENGINE_VERSION,
  validationMode: 'DETERMINISTIC_REPLAY',
};

export const MEMORY_MATCH_DIFFICULTY_PRESETS: Record<CanonicalDifficulty, MemoryMatchConfig> = {
  easy: { pairCount: 4, cardTheme: 'symbols', previewDurationMs: 3000, timeLimitSeconds: 180 },
  medium: { pairCount: 6, cardTheme: 'geometric', previewDurationMs: 1500, timeLimitSeconds: 180 },
  hard: { pairCount: 8, cardTheme: 'space', previewDurationMs: 1500, timeLimitSeconds: 150 },
  expert: { pairCount: 12, cardTheme: 'nature', previewDurationMs: 0, timeLimitSeconds: 180 },
};

const PAIR_TOKEN_BANK = [
  'alpha',
  'beta',
  'gamma',
  'delta',
  'epsilon',
  'zeta',
  'eta',
  'theta',
  'iota',
  'kappa',
  'lambda',
  'omega',
] as const;

export function sanitizeMemoryMatchConfig(
  raw: Record<string, unknown> | undefined | null,
  difficulty: CanonicalDifficulty,
): MemoryMatchConfig {
  const preset = MEMORY_MATCH_DIFFICULTY_PRESETS[difficulty];
  if (!raw || typeof raw !== 'object') return { ...preset };
  const pairCount =
    raw.pairCount === 4 ||
    raw.pairCount === 6 ||
    raw.pairCount === 8 ||
    raw.pairCount === 10 ||
    raw.pairCount === 12
      ? raw.pairCount
      : preset.pairCount;
  const cardTheme =
    raw.cardTheme === 'symbols' ||
    raw.cardTheme === 'geometric' ||
    raw.cardTheme === 'space' ||
    raw.cardTheme === 'nature'
      ? raw.cardTheme
      : preset.cardTheme;
  const previewDurationMs =
    raw.previewDurationMs === 0 ||
    raw.previewDurationMs === 1500 ||
    raw.previewDurationMs === 3000 ||
    raw.previewDurationMs === 5000
      ? raw.previewDurationMs
      : preset.previewDurationMs;
  const timeLimitSeconds =
    typeof raw.timeLimitSeconds === 'number' &&
    Number.isInteger(raw.timeLimitSeconds) &&
    raw.timeLimitSeconds >= 30 &&
    raw.timeLimitSeconds <= 600
      ? raw.timeLimitSeconds
      : preset.timeLimitSeconds;
  return { pairCount, cardTheme, previewDurationMs, timeLimitSeconds };
}

export function createMemoryMatchDeck(
  seed: string,
  pairCount: number,
): MemoryCardItem[] {
  const tokens = PAIR_TOKEN_BANK.slice(0, pairCount);
  const rawDeck: string[] = [];
  for (const t of tokens) {
    rawDeck.push(t, t);
  }
  const rng = createSeededRng(seed);
  const shuffled = seededShuffle(rawDeck, rng);
  return shuffled.map((pairKey, index) => ({ index, pairKey }));
}

export function validateAndScoreMemoryMatch(
  seed: string,
  config: MemoryMatchConfig,
  submission: MemoryMatchSubmissionPayload,
  authoritativeElapsedSeconds: number,
): GameValidationOutcome {
  const deck = createMemoryMatchDeck(seed, config.pairCount);
  const matchedIndices = new Set<number>();
  let matchedPairs = 0;
  let mismatches = 0;

  for (let i = 0; i < submission.turns.length; i += 1) {
    const [a, b] = submission.turns[i]!;
    if (
      !Number.isInteger(a) ||
      !Number.isInteger(b) ||
      a === b ||
      a < 0 ||
      b < 0 ||
      a >= deck.length ||
      b >= deck.length
    ) {
      return {
        valid: false,
        validationStatus: 'REJECTED',
        outcome: 'LOSS',
        validatedScore: 0,
        reportedScore: Math.max(0, Math.trunc(submission.reportedScore)),
        movesCount: submission.turns.length,
        notes: `Invalid card pair indices [${a}, ${b}] at turn ${i + 1}.`,
        payloadSummary: { failedTurn: i + 1 },
      };
    }

    if (matchedIndices.has(a) || matchedIndices.has(b)) {
      return {
        valid: false,
        validationStatus: 'REJECTED',
        outcome: 'LOSS',
        validatedScore: 0,
        reportedScore: Math.max(0, Math.trunc(submission.reportedScore)),
        movesCount: submission.turns.length,
        notes: `Turn ${i + 1} attempted to flip already matched card index.`,
        payloadSummary: { failedTurn: i + 1 },
      };
    }

    if (deck[a]!.pairKey === deck[b]!.pairKey) {
      matchedIndices.add(a);
      matchedIndices.add(b);
      matchedPairs += 1;
    } else {
      mismatches += 1;
    }
  }

  const allMatched = matchedPairs === config.pairCount;
  const withinTime = authoritativeElapsedSeconds <= config.timeLimitSeconds + 10;
  const accuracyBonus = allMatched ? Math.max(0, config.pairCount * 50 - mismatches * 15) : 0;
  const timeBonus =
    allMatched && withinTime
      ? Math.max(0, config.timeLimitSeconds - authoritativeElapsedSeconds) * 2
      : 0;
  const validatedScore = matchedPairs * 100 + accuracyBonus + timeBonus;

  return {
    valid: true,
    validationStatus: 'VERIFIED',
    outcome: allMatched && withinTime ? 'WIN' : 'COMPLETED',
    validatedScore,
    reportedScore: Math.max(0, Math.trunc(submission.reportedScore)),
    movesCount: submission.turns.length,
    notes: allMatched
      ? 'All pairs verified via deterministic deck replay.'
      : 'Partial Memory Match session verified via deck replay.',
    payloadSummary: {
      matchedPairs,
      totalPairs: config.pairCount,
      mismatches,
      turns: submission.turns.length,
      withinTime,
      elapsedSeconds: authoritativeElapsedSeconds,
    },
  };
}
