import { createSeededRng } from '../../../rng.js';
import { defineTickGame, TickSimBase, type TickConfigBase } from '../../tick-core.js';

export interface PairFlipConfig extends TickConfigBase {
  matchPoints: number;
  maxStreak: number;
  missPenalty: number;
  peekMs: number;
  levelBonus: number;
}

/** Grid sizes per level as [cols, rows]; the last one repeats. */
export const PAIR_FLIP_LEVELS: readonly [number, number][] = [
  [3, 4],
  [4, 4],
  [4, 5],
  [5, 6],
];
export const PAIR_FLIP_SYMBOLS = 15;
export const PAIR_FLIP_BREAK_MS = 1400;

/** Card states. */
export const PAIR_FLIP_HIDDEN = 0;
export const PAIR_FLIP_UP = 1;
export const PAIR_FLIP_MATCHED = 2;

/**
 * Memory match. Input: a = 0 (flip), x = card index. Two face-up cards that match stay up and
 * score with a streak multiplier; a mismatched pair flips back after `peekMs` (or immediately
 * when the next card is flipped). Clearing a grid deals a bigger one.
 */
export class PairFlipSim extends TickSimBase {
  cols = 3;
  rows = 4;
  cards: number[] = [];
  state: number[] = [];
  level = 0;
  streak = 0;
  bestStreak = 0;
  matches = 0;
  misses = 0;
  levelMisses = 0;
  first = -1;
  second = -1;
  /** >0 while a mismatched pair is still visible. */
  hideMs = 0;
  /** >0 between levels. */
  breakMs = 0;
  lastLevelBonus = 0;
  private readonly rng: () => number;

  constructor(seed: string, private readonly cfg: PairFlipConfig) {
    super(cfg.sessionDurationSeconds);
    this.rng = createSeededRng(`${seed}:pair-flip`);
    this.deal();
  }

  get pairsLeft(): number {
    let n = 0;
    for (const s of this.state) if (s !== PAIR_FLIP_MATCHED) n += 1;
    return n / 2;
  }

  private deal(): void {
    const lv = PAIR_FLIP_LEVELS[Math.min(this.level, PAIR_FLIP_LEVELS.length - 1)]!;
    this.level += 1;
    this.cols = lv[0];
    this.rows = lv[1];
    const pairs = (this.cols * this.rows) / 2;
    // pick `pairs` distinct symbols, then shuffle the doubled deck
    const pool = Array.from({ length: PAIR_FLIP_SYMBOLS }, (_, i) => i);
    for (let k = pool.length - 1; k > 0; k -= 1) {
      const j = Math.floor(this.rng() * (k + 1));
      const t = pool[k]!;
      pool[k] = pool[j]!;
      pool[j] = t;
    }
    const deck: number[] = [];
    for (let i = 0; i < pairs; i += 1) deck.push(pool[i]!, pool[i]!);
    for (let k = deck.length - 1; k > 0; k -= 1) {
      const j = Math.floor(this.rng() * (k + 1));
      const t = deck[k]!;
      deck[k] = deck[j]!;
      deck[j] = t;
    }
    this.cards = deck;
    this.state = deck.map(() => PAIR_FLIP_HIDDEN);
    this.first = -1;
    this.second = -1;
    this.hideMs = 0;
    this.levelMisses = 0;
    this.emit('deal', this.level, deck.length);
  }

  private flipBack(): void {
    if (this.first >= 0) this.state[this.first] = PAIR_FLIP_HIDDEN;
    if (this.second >= 0) this.state[this.second] = PAIR_FLIP_HIDDEN;
    this.first = -1;
    this.second = -1;
    this.hideMs = 0;
  }

  input(a: number, x: number): void {
    if (this.over || this.breakMs > 0 || a !== 0) return;
    if (x < 0 || x >= this.cards.length) return;
    if (this.hideMs > 0) this.flipBack();
    if (this.state[x] !== PAIR_FLIP_HIDDEN) return;
    this.state[x] = PAIR_FLIP_UP;
    this.emit('flip', x, 0, this.cards[x]);
    if (this.first < 0) {
      this.first = x;
      return;
    }
    this.second = x;
    const f = this.first;
    if (this.cards[f] === this.cards[x]) {
      this.state[f] = PAIR_FLIP_MATCHED;
      this.state[x] = PAIR_FLIP_MATCHED;
      this.streak += 1;
      this.bestStreak = Math.max(this.bestStreak, this.streak);
      this.matches += 1;
      const mult = Math.min(this.streak, this.cfg.maxStreak);
      const pts = this.cfg.matchPoints * mult;
      this.score += pts;
      this.emit('match', f, x, pts, `x${mult}`);
      this.first = -1;
      this.second = -1;
      if (this.pairsLeft === 0) {
        const perfect = this.levelMisses === 0 ? 2 : 1;
        const bonus = Math.floor(((this.cfg.levelBonus * this.cards.length) / 2) * perfect);
        this.score += bonus;
        this.lastLevelBonus = bonus;
        this.emit('clear', this.level, 0, bonus, perfect === 2 ? 'perfect' : '');
        this.breakMs = PAIR_FLIP_BREAK_MS;
      }
    } else {
      this.streak = 0;
      this.misses += 1;
      this.levelMisses += 1;
      this.score = Math.max(0, this.score - this.cfg.missPenalty);
      this.hideMs = this.cfg.peekMs;
      this.emit('miss', f, x);
    }
  }

  protected override update(ms: number): void {
    if (this.hideMs > 0) {
      this.hideMs -= ms;
      if (this.hideMs <= 0) this.flipBack();
    }
    if (this.breakMs > 0) {
      this.breakMs -= ms;
      if (this.breakMs <= 0) {
        this.breakMs = 0;
        this.deal();
      }
    }
  }

  summary(): Record<string, unknown> {
    return { level: this.level, matches: this.matches, misses: this.misses, bestStreak: this.bestStreak };
  }
}

interface PairFlipBotMemo {
  level: number;
  nextAt: number;
  known: Map<number, number>;
  seen: Set<number>;
}
const pairFlipMemo = new WeakMap<PairFlipSim, PairFlipBotMemo>();

export const PAIR_FLIP = defineTickGame<PairFlipConfig, PairFlipSim>({
  meta: {
    id: 'pair-flip',
    name: 'Pair Flip',
    category: 'puzzle',
    description: 'A memory match against the clock. Flip two cards, remember every symbol, and chain matches for a growing streak multiplier.',
    instructions:
      'Tap a card to flip it, then flip a second one. Matching symbols stay face up and score points multiplied by your current streak; a mismatch flips back and resets the streak. Clear the grid to earn a level bonus (doubled with no mistakes) and move on to a bigger grid.',
    controls: 'Tap or click cards, or arrows/WASD to move and Enter/Space to flip.',
    displayOrder: 22,
    engineVersion: '1.0.0',
    width: 480,
    height: 640,
    inputBounds: { aMax: 0, xMax: 29, yMax: 0 },
    session: { def: 180, min: 180, max: 180 },
    targetScoreByFee: [2420, 2565, 2679, 2925],
    params: {
      matchPoints: { kind: 'int', min: 1, max: 200, def: 20, label: 'Points per match (before streak)' },
      maxStreak: { kind: 'int', min: 1, max: 10, def: 5, label: 'Highest streak multiplier' },
      missPenalty: { kind: 'int', min: 0, max: 50, def: 5, label: 'Points lost per mismatch' },
      peekMs: { kind: 'int', min: 300, max: 2000, def: 800, label: 'Mismatch visible time (ms)' },
      levelBonus: { kind: 'int', min: 0, max: 200, def: 20, label: 'Grid-clear bonus per pair' },
    },
  },
  create: (seed, cfg) => new PairFlipSim(seed, cfg),
  bot: (sim, rng) => {
    let m = pairFlipMemo.get(sim);
    if (!m) {
      m = { level: sim.level, nextAt: 900, known: new Map(), seen: new Set() };
      pairFlipMemo.set(sim, m);
    }
    if (m.level !== sim.level) {
      m.level = sim.level;
      m.known.clear();
      m.seen.clear();
      m.nextAt = sim.elapsedMs + 900;
    }
    // Observe face-up cards (a fair player sees exactly these); memory is imperfect.
    for (let i = 0; i < sim.state.length; i += 1) {
      if (sim.state[i] === PAIR_FLIP_UP && !m.seen.has(i)) {
        m.seen.add(i);
        if (rng() < 0.7) m.known.set(i, sim.cards[i]!);
      }
      if (sim.state[i] === PAIR_FLIP_MATCHED) m.known.delete(i);
      if (sim.state[i] === PAIR_FLIP_HIDDEN && sim.hideMs <= 0) m.seen.delete(i);
    }
    if (sim.breakMs > 0 || sim.hideMs > 0 || sim.elapsedMs < m.nextAt) return null;
    const hidden: number[] = [];
    for (let i = 0; i < sim.state.length; i += 1) if (sim.state[i] === PAIR_FLIP_HIDDEN) hidden.push(i);
    if (hidden.length === 0) return null;
    const unknown = hidden.filter((i) => !m!.known.has(i));
    const pickUnknown = () => (unknown.length ? unknown : hidden)[Math.floor(rng() * (unknown.length || hidden.length))]!;
    let pick = -1;
    if (sim.first < 0) {
      const bySym = new Map<number, number>();
      for (const [pos, s] of m.known) {
        if (sim.state[pos] !== PAIR_FLIP_HIDDEN) continue;
        if (bySym.has(s)) {
          pick = bySym.get(s)!;
          break;
        }
        bySym.set(s, pos);
      }
      if (pick < 0) pick = pickUnknown();
    } else {
      const s = sim.cards[sim.first]!;
      for (const [pos, ks] of m.known) if (ks === s && pos !== sim.first && sim.state[pos] === PAIR_FLIP_HIDDEN) pick = pos;
      if (pick < 0) pick = pickUnknown();
    }
    m.nextAt = sim.elapsedMs + Math.round(650 + rng() * 650);
    return [0, pick];
  },
});
