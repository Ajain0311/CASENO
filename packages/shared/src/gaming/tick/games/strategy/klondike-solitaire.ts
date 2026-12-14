import { createSeededRng } from '../../../rng.js';
import { defineTickGame, TickSimBase, type TickConfigBase } from '../../tick-core.js';

export interface KlondikeSolitaireConfig extends TickConfigBase {
  /** How many times the waste may be turned back into the stock per deal. */
  stockRecycles: number;
}

/** Pile ids: 0 waste, 1..4 foundations, 5..11 tableau. The stock is drawn with a = 0. */
export const KLONDIKE_WASTE = 0;
export const KLONDIKE_FOUNDATION0 = 1;
export const KLONDIKE_TABLEAU0 = 5;
export const KLONDIKE_PILES = 12;

export const KLONDIKE_POINTS = {
  toFoundation: 20,
  reveal: 10,
  dealClear: 500,
  speedMax: 400,
  speedPerSecond: 2,
} as const;

export type KlondikePhase = 'play' | 'auto' | 'won';

export const klondikeSuit = (card: number): number => Math.floor(card / 13);
export const klondikeRank = (card: number): number => card % 13;
export const klondikeRed = (card: number): boolean => klondikeSuit(card) === 1 || klondikeSuit(card) === 2;

const AUTO_STEP_MS = 110;
const WON_PAUSE_MS = 2600;

/**
 * Klondike Solitaire (draw 1). Seeded deals; deals repeat until the timer ends.
 * Inputs: a = 0 draw / recycle stock; a = 1 move, x = source pile * 32 + card index, y = target pile;
 * a = 2 start auto-complete (only when every card is face up and stock/waste are empty);
 * a = 3 abandon this deal and deal a new one.
 */
export class KlondikeSolitaireSim extends TickSimBase {
  stock: number[] = [];
  /** Piles 0..11 (see pile ids). */
  piles: number[][] = [];
  /** Number of face-down cards at the bottom of each tableau pile (index = pile id). */
  hidden: number[] = new Array(KLONDIKE_PILES).fill(0);
  recyclesLeft = 0;
  phase: KlondikePhase = 'play';
  dealIndex = 0;
  dealMs = 0;
  dealsCleared = 0;
  moves = 0;
  reveals = 0;
  lastGain = 0;
  /** Bumped on every state change (client animation key). */
  version = 0;
  private timerMs = 0;
  private readonly rng: () => number;

  constructor(seed: string, private readonly cfg: KlondikeSolitaireConfig) {
    super(cfg.sessionDurationSeconds);
    this.rng = createSeededRng(`${seed}:klondike-solitaire`);
    this.deal();
  }

  private deal(): void {
    const deck = Array.from({ length: 52 }, (_, i) => i);
    for (let i = deck.length - 1; i > 0; i -= 1) {
      const j = Math.floor(this.rng() * (i + 1));
      const t = deck[i]!;
      deck[i] = deck[j]!;
      deck[j] = t;
    }
    this.piles = Array.from({ length: KLONDIKE_PILES }, () => []);
    this.hidden.fill(0);
    for (let t = 0; t < 7; t += 1) {
      for (let k = 0; k <= t; k += 1) this.piles[KLONDIKE_TABLEAU0 + t]!.push(deck.pop()!);
      this.hidden[KLONDIKE_TABLEAU0 + t] = t;
    }
    this.stock = deck;
    this.recyclesLeft = this.cfg.stockRecycles;
    this.phase = 'play';
    this.dealMs = 0;
    this.version += 1;
    this.emit('deal', this.dealIndex);
  }

  top(pile: number): number {
    const p = this.piles[pile]!;
    return p.length > 0 ? p[p.length - 1]! : -1;
  }

  /** Can `card` be placed on pile `dst` (as the base of the moved run)? */
  accepts(dst: number, card: number, runLength: number): boolean {
    if (dst >= KLONDIKE_FOUNDATION0 && dst < KLONDIKE_TABLEAU0) {
      if (runLength !== 1) return false;
      const t = this.top(dst);
      if (t < 0) return klondikeRank(card) === 0;
      return klondikeSuit(t) === klondikeSuit(card) && klondikeRank(card) === klondikeRank(t) + 1;
    }
    if (dst >= KLONDIKE_TABLEAU0 && dst < KLONDIKE_PILES) {
      const t = this.top(dst);
      if (t < 0) return klondikeRank(card) === 12;
      return klondikeRed(t) !== klondikeRed(card) && klondikeRank(card) + 1 === klondikeRank(t);
    }
    return false;
  }

  /** Is the card at (pile, index) the start of a movable run? */
  canLift(pile: number, index: number): boolean {
    const p = this.piles[pile];
    if (!p || index < 0 || index >= p.length) return false;
    if (pile === KLONDIKE_WASTE || pile < KLONDIKE_TABLEAU0) return index === p.length - 1;
    if (index < this.hidden[pile]!) return false;
    for (let k = index + 1; k < p.length; k += 1) {
      const a = p[k - 1]!;
      const b = p[k]!;
      if (klondikeRed(a) === klondikeRed(b) || klondikeRank(a) !== klondikeRank(b) + 1) return false;
    }
    return true;
  }

  canMove(src: number, index: number, dst: number): boolean {
    if (src === dst || !this.canLift(src, index) || dst === KLONDIKE_WASTE) return false;
    const p = this.piles[src]!;
    return this.accepts(dst, p[index]!, p.length - index);
  }

  /** Legal targets for the run starting at (pile, index), foundations first. */
  targets(src: number, index: number): number[] {
    const out: number[] = [];
    for (let d = 1; d < KLONDIKE_PILES; d += 1) if (this.canMove(src, index, d)) out.push(d);
    return out;
  }

  canAutoComplete(): boolean {
    if (this.stock.length > 0 || this.piles[KLONDIKE_WASTE]!.length > 0) return false;
    for (let t = KLONDIKE_TABLEAU0; t < KLONDIKE_PILES; t += 1) if (this.hidden[t]! > 0) return false;
    return true;
  }

  foundationCount(): number {
    let n = 0;
    for (let f = KLONDIKE_FOUNDATION0; f < KLONDIKE_TABLEAU0; f += 1) n += this.piles[f]!.length;
    return n;
  }

  private doMove(src: number, index: number, dst: number): void {
    const p = this.piles[src]!;
    const run = p.splice(index);
    this.piles[dst]!.push(...run);
    this.moves += 1;
    let gain = 0;
    if (dst >= KLONDIKE_FOUNDATION0 && dst < KLONDIKE_TABLEAU0) gain += KLONDIKE_POINTS.toFoundation;
    if (src >= KLONDIKE_FOUNDATION0 && src < KLONDIKE_TABLEAU0) gain -= KLONDIKE_POINTS.toFoundation;
    if (src >= KLONDIKE_TABLEAU0 && p.length > 0 && this.hidden[src]! >= p.length) {
      this.hidden[src] = p.length - 1;
      this.reveals += 1;
      gain += KLONDIKE_POINTS.reveal;
      this.emit('reveal', src, p.length - 1, KLONDIKE_POINTS.reveal);
    }
    if (src >= KLONDIKE_TABLEAU0 && p.length === 0) this.hidden[src] = 0;
    this.score = Math.max(0, this.score + gain);
    this.version += 1;
    this.emit(dst < KLONDIKE_TABLEAU0 ? 'foundation' : 'move', dst, run[0], gain);
    if (this.foundationCount() === 52) this.win();
  }

  private win(): void {
    const P = KLONDIKE_POINTS;
    const gain = P.dealClear + Math.max(0, P.speedMax - Math.floor(this.dealMs / 1000) * P.speedPerSecond);
    this.score += gain;
    this.lastGain = gain;
    this.dealsCleared += 1;
    this.phase = 'won';
    this.timerMs = WON_PAUSE_MS;
    this.emit('won', this.dealIndex, 0, gain);
  }

  private nextDeal(): void {
    this.dealIndex += 1;
    this.deal();
  }

  input(a: number, x: number, y: number): void {
    if (this.over || this.phase !== 'play') return;
    if (a === 0) {
      if (this.stock.length > 0) {
        this.piles[KLONDIKE_WASTE]!.push(this.stock.pop()!);
        this.version += 1;
        this.emit('draw');
      } else if (this.recyclesLeft > 0 && this.piles[KLONDIKE_WASTE]!.length > 0) {
        this.recyclesLeft -= 1;
        this.stock = this.piles[KLONDIKE_WASTE]!.reverse();
        this.piles[KLONDIKE_WASTE] = [];
        this.version += 1;
        this.emit('recycle');
      }
    } else if (a === 1) {
      const src = Math.floor(x / 32);
      const index = x % 32;
      if (src >= KLONDIKE_PILES || y >= KLONDIKE_PILES || !this.canMove(src, index, y)) return;
      this.doMove(src, index, y);
    } else if (a === 2) {
      if (!this.canAutoComplete()) return;
      this.phase = 'auto';
      this.timerMs = 0;
      this.emit('auto');
    } else if (a === 3) {
      this.emit('redeal');
      this.nextDeal();
    }
  }

  /** One automatic move to a foundation (lowest rank first); returns false if none. */
  private autoStep(): boolean {
    let bestPile = -1;
    let bestRank = 99;
    let bestDst = -1;
    for (let s = KLONDIKE_TABLEAU0; s < KLONDIKE_PILES; s += 1) {
      const c = this.top(s);
      if (c < 0 || klondikeRank(c) >= bestRank) continue;
      for (let f = KLONDIKE_FOUNDATION0; f < KLONDIKE_TABLEAU0; f += 1) {
        if (this.accepts(f, c, 1)) {
          bestPile = s;
          bestRank = klondikeRank(c);
          bestDst = f;
          break;
        }
      }
    }
    if (bestPile < 0) return false;
    this.doMove(bestPile, this.piles[bestPile]!.length - 1, bestDst);
    return true;
  }

  protected override update(ms: number): void {
    if (this.phase === 'play') {
      this.dealMs += ms;
      return;
    }
    if (this.phase === 'auto') {
      this.dealMs += ms;
      this.timerMs -= ms;
      if (this.timerMs <= 0) {
        this.timerMs = AUTO_STEP_MS;
        if (!this.autoStep() && this.phase === 'auto') this.phase = 'play';
      }
      return;
    }
    this.timerMs -= ms;
    if (this.timerMs <= 0) this.nextDeal();
  }

  summary(): Record<string, unknown> {
    return { deals: this.dealIndex + 1, cleared: this.dealsCleared, moves: this.moves, reveals: this.reveals, foundation: this.foundationCount() };
  }
}

/** Verification bot planner: a sensible move or null. */
function klondikeBotMove(sim: KlondikeSolitaireSim): [number, number?, number?] {
  if (sim.canAutoComplete()) return [2];
  const T0 = KLONDIKE_TABLEAU0;
  // 1. Aces/low cards to foundations (from waste or tableau tops).
  for (const s of [KLONDIKE_WASTE, 5, 6, 7, 8, 9, 10, 11]) {
    const p = sim.piles[s]!;
    if (p.length === 0) continue;
    for (let f = 1; f < T0; f += 1) if (sim.canMove(s, p.length - 1, f)) return [1, s * 32 + p.length - 1, f];
  }
  // 2. Tableau runs that uncover a hidden card (or move a non-king base off a pile).
  for (let s = T0; s < KLONDIKE_PILES; s += 1) {
    const p = sim.piles[s]!;
    const h = sim.hidden[s]!;
    if (p.length === 0 || h >= p.length) continue;
    if (h === 0 && klondikeRank(p[0]!) === 12) continue;
    for (let d = T0; d < KLONDIKE_PILES; d += 1) {
      if (sim.canMove(s, h, d) && (h > 0 || sim.piles[d]!.length > 0)) return [1, s * 32 + h, d];
    }
  }
  // 3. Waste to tableau.
  const w = sim.piles[KLONDIKE_WASTE]!;
  if (w.length > 0) for (let d = T0; d < KLONDIKE_PILES; d += 1) if (sim.canMove(KLONDIKE_WASTE, w.length - 1, d)) return [1, w.length - 1, d];
  // 4. Draw, or give up on a dead deal.
  if (sim.stock.length > 0 || (sim.recyclesLeft > 0 && w.length > 0)) return [0];
  return [3];
}

export const KLONDIKE_SOLITAIRE = defineTickGame<KlondikeSolitaireConfig, KlondikeSolitaireSim>({
  meta: {
    id: 'klondike-solitaire',
    name: 'Klondike Solitaire',
    category: 'strategy',
    description:
      'The classic patience game with seeded deals. Build the four suit piles from Ace to King, uncover hidden cards and finish with auto-complete. Clear deals fast for big bonuses.',
    instructions:
      'Tap the stock to turn one card. Tap a card (or a face-up run) to select it, then tap a glowing pile to move it; tap a selected card again to send it to its best spot. Tableau runs go down in alternating colours; only Kings fill empty columns. Foundation card = 20, uncovering a card = 10, clearing a deal = 500 + up to 400 speed bonus. The waste can be recycled a limited number of times; New deal starts over.',
    controls: 'Tap/click cards and piles. Keyboard: Space draws, A auto-completes, N new deal.',
    displayOrder: 54,
    engineVersion: '1.0.0',
    width: 480,
    height: 720,
    inputBounds: { aMax: 3, xMax: KLONDIKE_PILES * 32 - 1, yMax: KLONDIKE_PILES - 1 },
    session: { def: 300, min: 120, max: 900 },
    targetScoreByFee: [1300, 2000, 2700, 3400],
    maxInputsPerSecond: 12,
    params: {
      stockRecycles: { kind: 'int', min: 0, max: 5, def: 2, label: 'Waste recycles per deal' },
    },
  },
  create: (seed, cfg) => new KlondikeSolitaireSim(seed, cfg),
  bot: (sim) => {
    if (sim.phase !== 'play' || sim.elapsedMs % 900 !== 0) return null;
    return klondikeBotMove(sim);
  },
});
