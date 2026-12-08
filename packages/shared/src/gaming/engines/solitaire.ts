import { createSeededRng, seededShuffle } from '../rng.js';
import type {
  CanonicalDifficulty,
  GameEngineCatalogSeed,
  GameValidationOutcome,
} from '../types.js';

export type CardSuit = 'spades' | 'hearts' | 'diamonds' | 'clubs';
export type CardColor = 'black' | 'red';

export interface PlayingCard {
  id: string;
  suit: CardSuit;
  rank: number; // 1 (Ace) .. 13 (King)
  faceUp: boolean;
}

export interface SolitaireConfig {
  drawCount: 1 | 3;
  showTimer: boolean;
  hintEnabled: boolean;
  undoEnabled: boolean;
}

export interface SolitaireState {
  stock: PlayingCard[];
  waste: PlayingCard[];
  foundations: Record<CardSuit, PlayingCard[]>;
  tableau: PlayingCard[][];
  moves: number;
  score: number;
  completed: boolean;
}

export type SolitaireMoveAction =
  | { type: 'DRAW_STOCK' }
  | { type: 'WASTE_TO_FOUNDATION'; suit: CardSuit }
  | { type: 'WASTE_TO_TABLEAU'; column: number }
  | { type: 'TABLEAU_TO_FOUNDATION'; column: number; suit: CardSuit }
  | { type: 'TABLEAU_TO_TABLEAU'; fromColumn: number; cardIndex: number; toColumn: number }
  | { type: 'FOUNDATION_TO_TABLEAU'; suit: CardSuit; toColumn: number };

export interface SolitaireSubmissionPayload {
  moves: SolitaireMoveAction[];
  reportedScore: number;
  elapsedSeconds: number;
  finished: boolean;
}

export const SOLITAIRE_ENGINE_VERSION = '1.0.0';

export const SOLITAIRE_CATALOG_SEED: GameEngineCatalogSeed = {
  engineKey: 'solitaire',
  slug: 'solitaire',
  name: 'Klondike Solitaire',
  categorySlug: 'card',
  description:
    'Classic single-player Klondike Solitaire with configurable draw-1 or draw-3 stock rules, hints, and server-verified move replay.',
  instructions:
    'Build the four suit foundation piles from Ace up to King. In the tableau, stack cards in descending order alternating red and black colors. Empty tableau columns accept only Kings (or stacks led by a King). Click a card or pile to select and place cards.',
  accessibilityInfo:
    'Full click/tap card selection, keyboard Restart/Hint/Undo controls, high-contrast red/black suits, and reduced-motion friendly layout.',
  displayOrder: 1,
  supportedDifficulties: ['easy', 'medium', 'hard', 'expert'],
  engineVersion: SOLITAIRE_ENGINE_VERSION,
  validationMode: 'DETERMINISTIC_REPLAY',
};

export const SOLITAIRE_DIFFICULTY_PRESETS: Record<CanonicalDifficulty, SolitaireConfig> = {
  easy: { drawCount: 1, showTimer: true, hintEnabled: true, undoEnabled: true },
  medium: { drawCount: 1, showTimer: true, hintEnabled: true, undoEnabled: false },
  hard: { drawCount: 3, showTimer: true, hintEnabled: true, undoEnabled: false },
  expert: { drawCount: 3, showTimer: true, hintEnabled: false, undoEnabled: false },
};

export function sanitizeSolitaireConfig(
  raw: Record<string, unknown> | undefined | null,
  difficulty: CanonicalDifficulty,
): SolitaireConfig {
  const preset = SOLITAIRE_DIFFICULTY_PRESETS[difficulty];
  if (!raw || typeof raw !== 'object') return { ...preset };
  const drawCount = raw.drawCount === 1 || raw.drawCount === 3 ? raw.drawCount : preset.drawCount;
  return {
    drawCount,
    showTimer: typeof raw.showTimer === 'boolean' ? raw.showTimer : preset.showTimer,
    hintEnabled: typeof raw.hintEnabled === 'boolean' ? raw.hintEnabled : preset.hintEnabled,
    undoEnabled: typeof raw.undoEnabled === 'boolean' ? raw.undoEnabled : preset.undoEnabled,
  };
}

export const CARD_SUITS: readonly CardSuit[] = ['spades', 'hearts', 'diamonds', 'clubs'];

export function getCardColor(suit: CardSuit): CardColor {
  return suit === 'hearts' || suit === 'diamonds' ? 'red' : 'black';
}

export function formatCardRank(rank: number): string {
  switch (rank) {
    case 1:
      return 'A';
    case 11:
      return 'J';
    case 12:
      return 'Q';
    case 13:
      return 'K';
    default:
      return String(rank);
  }
}

export function createSolitaireInitialState(seed: string): SolitaireState {
  const rng = createSeededRng(seed);
  const deck: PlayingCard[] = [];
  for (const suit of CARD_SUITS) {
    for (let rank = 1; rank <= 13; rank += 1) {
      deck.push({ id: `${suit}-${rank}`, suit, rank, faceUp: false });
    }
  }
  const shuffled = seededShuffle(deck, rng);
  const tableau: PlayingCard[][] = [[], [], [], [], [], [], []];
  let cursor = 0;
  for (let col = 0; col < 7; col += 1) {
    for (let row = 0; row <= col; row += 1) {
      const card = { ...shuffled[cursor]!, faceUp: row === col };
      tableau[col]!.push(card);
      cursor += 1;
    }
  }
  const stock = shuffled.slice(cursor).map((c) => ({ ...c, faceUp: false }));
  return {
    stock,
    waste: [],
    foundations: { spades: [], hearts: [], diamonds: [], clubs: [] },
    tableau,
    moves: 0,
    score: 0,
    completed: false,
  };
}

export function canPlaceOnFoundation(
  card: PlayingCard,
  foundationPile: readonly PlayingCard[],
  targetSuit: CardSuit,
): boolean {
  if (card.suit !== targetSuit) return false;
  if (foundationPile.length === 0) return card.rank === 1;
  const top = foundationPile[foundationPile.length - 1]!;
  return card.rank === top.rank + 1;
}

export function canPlaceOnTableau(
  card: PlayingCard,
  targetColumn: readonly PlayingCard[],
): boolean {
  if (targetColumn.length === 0) return card.rank === 13;
  const top = targetColumn[targetColumn.length - 1]!;
  if (!top.faceUp) return false;
  return getCardColor(card.suit) !== getCardColor(top.suit) && card.rank === top.rank - 1;
}

function cloneState(s: SolitaireState): SolitaireState {
  return {
    stock: s.stock.map((c) => ({ ...c })),
    waste: s.waste.map((c) => ({ ...c })),
    foundations: {
      spades: s.foundations.spades.map((c) => ({ ...c })),
      hearts: s.foundations.hearts.map((c) => ({ ...c })),
      diamonds: s.foundations.diamonds.map((c) => ({ ...c })),
      clubs: s.foundations.clubs.map((c) => ({ ...c })),
    },
    tableau: s.tableau.map((col) => col.map((c) => ({ ...c }))),
    moves: s.moves,
    score: s.score,
    completed: s.completed,
  };
}

function isSolitaireCompleted(state: SolitaireState): boolean {
  return CARD_SUITS.every((s) => state.foundations[s].length === 13);
}

export function applySolitaireMove(
  current: SolitaireState,
  action: SolitaireMoveAction,
  config: SolitaireConfig,
): { ok: true; state: SolitaireState } | { ok: false; reason: string } {
  const next = cloneState(current);

  switch (action.type) {
    case 'DRAW_STOCK': {
      if (next.stock.length === 0) {
        if (next.waste.length === 0) {
          return { ok: false, reason: 'Stock and waste piles are both empty.' };
        }
        next.stock = next.waste.reverse().map((c) => ({ ...c, faceUp: false }));
        next.waste = [];
        next.score = Math.max(0, next.score - 20);
      } else {
        const count = Math.min(config.drawCount, next.stock.length);
        for (let i = 0; i < count; i += 1) {
          const drawn = next.stock.pop()!;
          next.waste.push({ ...drawn, faceUp: true });
        }
      }
      next.moves += 1;
      break;
    }

    case 'WASTE_TO_FOUNDATION': {
      const card = next.waste[next.waste.length - 1];
      if (!card) return { ok: false, reason: 'Waste pile is empty.' };
      if (!canPlaceOnFoundation(card, next.foundations[action.suit], action.suit)) {
        return { ok: false, reason: 'Illegal waste-to-foundation placement.' };
      }
      next.waste.pop();
      next.foundations[action.suit].push({ ...card, faceUp: true });
      next.score += 15;
      next.moves += 1;
      break;
    }

    case 'WASTE_TO_TABLEAU': {
      if (action.column < 0 || action.column >= 7) {
        return { ok: false, reason: 'Invalid tableau column index.' };
      }
      const card = next.waste[next.waste.length - 1];
      if (!card) return { ok: false, reason: 'Waste pile is empty.' };
      if (!canPlaceOnTableau(card, next.tableau[action.column]!)) {
        return { ok: false, reason: 'Illegal waste-to-tableau placement.' };
      }
      next.waste.pop();
      next.tableau[action.column]!.push({ ...card, faceUp: true });
      next.score += 5;
      next.moves += 1;
      break;
    }

    case 'TABLEAU_TO_FOUNDATION': {
      if (action.column < 0 || action.column >= 7) {
        return { ok: false, reason: 'Invalid tableau column index.' };
      }
      const col = next.tableau[action.column]!;
      const card = col[col.length - 1];
      if (!card || !card.faceUp) {
        return { ok: false, reason: 'No face-up card available at bottom of column.' };
      }
      if (!canPlaceOnFoundation(card, next.foundations[action.suit], action.suit)) {
        return { ok: false, reason: 'Illegal tableau-to-foundation placement.' };
      }
      col.pop();
      if (col.length > 0 && !col[col.length - 1]!.faceUp) {
        col[col.length - 1]!.faceUp = true;
        next.score += 5;
      }
      next.foundations[action.suit].push({ ...card, faceUp: true });
      next.score += 15;
      next.moves += 1;
      break;
    }

    case 'TABLEAU_TO_TABLEAU': {
      if (
        action.fromColumn < 0 ||
        action.fromColumn >= 7 ||
        action.toColumn < 0 ||
        action.toColumn >= 7 ||
        action.fromColumn === action.toColumn
      ) {
        return { ok: false, reason: 'Invalid tableau columns for move.' };
      }
      const source = next.tableau[action.fromColumn]!;
      if (action.cardIndex < 0 || action.cardIndex >= source.length) {
        return { ok: false, reason: 'Invalid card index in source column.' };
      }
      const leadCard = source[action.cardIndex]!;
      if (!leadCard.faceUp) {
        return { ok: false, reason: 'Cannot move face-down tableau cards.' };
      }
      const dest = next.tableau[action.toColumn]!;
      if (!canPlaceOnTableau(leadCard, dest)) {
        return { ok: false, reason: 'Illegal tableau-to-tableau stack placement.' };
      }
      const movedStack = source.splice(action.cardIndex);
      dest.push(...movedStack);
      if (source.length > 0 && !source[source.length - 1]!.faceUp) {
        source[source.length - 1]!.faceUp = true;
        next.score += 5;
      }
      next.moves += 1;
      break;
    }

    case 'FOUNDATION_TO_TABLEAU': {
      if (action.toColumn < 0 || action.toColumn >= 7) {
        return { ok: false, reason: 'Invalid tableau target column.' };
      }
      const pile = next.foundations[action.suit];
      const card = pile[pile.length - 1];
      if (!card) return { ok: false, reason: 'Foundation pile is empty.' };
      if (!canPlaceOnTableau(card, next.tableau[action.toColumn]!)) {
        return { ok: false, reason: 'Illegal foundation-to-tableau placement.' };
      }
      pile.pop();
      next.tableau[action.toColumn]!.push({ ...card, faceUp: true });
      next.score = Math.max(0, next.score - 15);
      next.moves += 1;
      break;
    }

    default:
      return { ok: false, reason: 'Unsupported move action.' };
  }

  next.completed = isSolitaireCompleted(next);
  if (next.completed) {
    next.score += 500;
  }
  return { ok: true, state: next };
}

export function findSolitaireHint(state: SolitaireState): SolitaireMoveAction | null {
  const wasteTop = state.waste[state.waste.length - 1];
  if (wasteTop && canPlaceOnFoundation(wasteTop, state.foundations[wasteTop.suit], wasteTop.suit)) {
    return { type: 'WASTE_TO_FOUNDATION', suit: wasteTop.suit };
  }
  for (let col = 0; col < 7; col += 1) {
    const pile = state.tableau[col]!;
    const bottom = pile[pile.length - 1];
    if (
      bottom &&
      bottom.faceUp &&
      canPlaceOnFoundation(bottom, state.foundations[bottom.suit], bottom.suit)
    ) {
      return { type: 'TABLEAU_TO_FOUNDATION', column: col, suit: bottom.suit };
    }
  }
  for (let fromCol = 0; fromCol < 7; fromCol += 1) {
    const pile = state.tableau[fromCol]!;
    const firstFaceUpIndex = pile.findIndex((c) => c.faceUp);
    if (firstFaceUpIndex < 0) continue;
    const lead = pile[firstFaceUpIndex]!;
    for (let toCol = 0; toCol < 7; toCol += 1) {
      if (fromCol === toCol) continue;
      // Avoid moving a King back and forth between empty columns
      if (lead.rank === 13 && firstFaceUpIndex === 0 && state.tableau[toCol]!.length === 0) {
        continue;
      }
      if (canPlaceOnTableau(lead, state.tableau[toCol]!)) {
        return {
          type: 'TABLEAU_TO_TABLEAU',
          fromColumn: fromCol,
          cardIndex: firstFaceUpIndex,
          toColumn: toCol,
        };
      }
    }
  }
  if (wasteTop) {
    for (let toCol = 0; toCol < 7; toCol += 1) {
      if (canPlaceOnTableau(wasteTop, state.tableau[toCol]!)) {
        return { type: 'WASTE_TO_TABLEAU', column: toCol };
      }
    }
  }
  if (state.stock.length > 0 || state.waste.length > 0) {
    return { type: 'DRAW_STOCK' };
  }
  return null;
}

export function validateAndScoreSolitaire(
  seed: string,
  config: SolitaireConfig,
  submission: SolitaireSubmissionPayload,
  authoritativeElapsedSeconds: number,
): GameValidationOutcome {
  let state = createSolitaireInitialState(seed);

  for (let i = 0; i < submission.moves.length; i += 1) {
    const step = applySolitaireMove(state, submission.moves[i]!, config);
    if (!step.ok) {
      return {
        valid: false,
        validationStatus: 'REJECTED',
        outcome: 'LOSS',
        validatedScore: 0,
        reportedScore: Math.max(0, Math.trunc(submission.reportedScore)),
        movesCount: submission.moves.length,
        notes: `Illegal move at step ${i + 1}: ${step.reason}`,
        payloadSummary: { failedStep: i + 1, reason: step.reason },
      };
    }
    state = step.state;
  }

  const timeBonus = state.completed
    ? Math.max(0, Math.round(600 - authoritativeElapsedSeconds))
    : 0;
  const validatedScore = Math.max(0, state.score + timeBonus);
  const foundationsCards = CARD_SUITS.reduce(
    (sum, s) => sum + state.foundations[s].length,
    0,
  );

  return {
    valid: true,
    validationStatus: 'VERIFIED',
    outcome: state.completed ? 'WIN' : 'COMPLETED',
    validatedScore,
    reportedScore: Math.max(0, Math.trunc(submission.reportedScore)),
    movesCount: state.moves,
    notes: state.completed
      ? 'All 52 cards verified on foundations via server move replay.'
      : 'Partial Solitaire move sequence verified via server replay.',
    payloadSummary: {
      completed: state.completed,
      foundationsCards,
      moves: state.moves,
      drawCount: config.drawCount,
      elapsedSeconds: authoritativeElapsedSeconds,
    },
  };
}
