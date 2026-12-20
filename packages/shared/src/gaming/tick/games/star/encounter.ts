import { createSeededRng, seededShuffle } from '../../../rng.js';
import { TickSimBase, defineTickGame, type TickConfigBase } from '../../tick-core.js';
import { STAR_EXPANSION } from './roster.js';

export abstract class Encounter extends TickSimBase {
  readonly rng: () => number;
  board: number[] = [];
  goal: number[] = [];
  selected: number[] = [];
  nextInputMs = 0;
  cleared = 0;
  mistakes = 0;
  streak = 0;
  count = 3;
  period = 12000;
  start = 0;
  tolerance = 95;
  abstract readonly kind: 'rhythm' | 'cards' | 'poker';
  constructor(seed: string, cfg: TickConfigBase) {
    super(cfg.sessionDurationSeconds);
    this.rng = createSeededRng(seed);
  }
  roll(max: number) {
    return Math.floor(this.rng() * max);
  }
  shuffle(values: number[]) {
    return seededShuffle(values, this.rng);
  }
  get beatPhase() {
    return Math.floor(((this.elapsedMs - this.start) * 1000) / this.period);
  }
  abstract deal(): void;
  abstract accepts(values: number[], positions: number[]): boolean;
  advance() {
    this.start = this.elapsedMs;
    this.selected = [];
    this.deal();
  }
  finish(ok: boolean) {
    if (ok) {
      this.cleared++;
      this.streak++;
      const precision =
        this.kind === 'rhythm' ? 100 - Math.abs(this.beatPhase - 650) : Math.floor((1000 - this.beatPhase) / 10);
      const gain = 80 + precision + Math.min(this.streak, 12) * 5;
      this.score += gain;
      this.emit('good', 200, 147, gain, '+' + gain);
    } else {
      this.mistakes++;
      this.streak = 0;
      this.score = Math.max(0, this.score - 10);
      this.emit('bad', 200, 147, 10, '−10');
    }
    this.advance();
  }
  input(a: number) {
    if (this.over || this.elapsedMs < this.nextInputMs || a < 0 || a >= this.board.length || !Number.isInteger(a))
      return;
    this.nextInputMs = this.elapsedMs + 160;
    if (this.kind === 'rhythm') {
      this.finish(this.accepts([a], [a]));
      return;
    }
    if (this.selected.includes(a)) {
      this.selected = this.selected.filter((i) => i !== a);
      return;
    }
    this.selected.push(a);
    if (this.selected.length === this.count)
      this.finish(
        this.accepts(
          this.selected.map((i) => this.board[i]!),
          this.selected,
        ),
      );
  }
  protected override update() {
    if (this.beatPhase >= 1000) this.finish(false);
  }
  // The reference player searches visible choices only.
  move(): number | null {
    if (this.kind === 'rhythm') return Math.abs(this.beatPhase - 650) <= 65 ? this.goal[0]! : null;
    const search = (p: number[]): number[] | null => {
      if (p.length === this.count)
        return this.accepts(
          p.map((i) => this.board[i]!),
          p,
        )
          ? p
          : null;
      for (let i = 0; i < this.board.length; i++) {
        if (p.includes(i)) continue;
        const hit = search([...p, i]);
        if (hit) return hit;
      }
      return null;
    };
    return search(this.selected)?.[this.selected.length] ?? this.selected[0] ?? null;
  }
  summary() {
    return { cleared: this.cleared, mistakes: this.mistakes };
  }
}

export function encounter(
  id: string,
  instructions: string,
  Game: new (seed: string, cfg: TickConfigBase) => Encounter,
  targets: [number, number, number, number],
) {
  const entry = STAR_EXPANSION.find((e) => e.id === id)!;
  const rhythm = entry.kind === 'rhythm';
  return defineTickGame<TickConfigBase, Encounter>({
    meta: {
      id: entry.id,
      name: entry.name,
      category: rhythm ? 'arcade' : 'strategy',
      engineVersion: '1.0.0',
      description: instructions,
      instructions,
      controls: 'Tap a choice or press its number. Tap again to deselect.',
      displayOrder: 100 + entry.order,
      width: 400,
      height: 540,
      inputBounds: { aMax: rhythm ? 2 : 5, xMax: 0, yMax: 0 },
      session: { def: 180, min: 180, max: 180 },
      maxInputsPerSecond: 6,
      targetScoreByFee: targets,
      params: {},
    },
    create(seed, cfg) {
      const sim = new Game(seed, cfg);
      sim.advance();
      return sim;
    },
    bot(sim, rng) {
      if (sim.elapsedMs % (rhythm ? 80 : 500)) return null;
      const a = sim.move();
      return a === null ? null : [rng() < 0.09 ? Math.floor(rng() * sim.board.length) : a];
    },
  });
}
