import { createSeededRng, seededShuffle } from '../../../rng.js';
import { defineTickGame, TickSimBase, type TickConfigBase, type TickGameMeta } from '../../tick-core.js';
import type { StarGameId } from './ids.js';
import { STAR_EXPANSION_GAMES } from './expansion.js';
export * from './expansion.js';

export { STAR_GAME_IDS, isStarGameId, type StarGameId } from './ids.js';

export const STAR_W = 360;
export const STAR_H = 480;
const ALL = [1, 2, 3, 4, 5, 6, 7, 8, 9] as const;
const INPUT_COOLDOWN_MS = 260;

type StarConfig = TickConfigBase;
export class StarPuzzleSim extends TickSimBase {
  board: number[] = [];
  goal = 0;
  selected: number[] = [];
  cleared = 0;
  mistakes = 0;
  nextInputMs = 0;
  private readonly rng: () => number;

  constructor(seed: string, cfg: StarConfig, readonly kind: StarGameId) {
    super(cfg.sessionDurationSeconds);
    this.rng = createSeededRng(seed + ':' + kind);
    this.newBoard();
  }

  private newBoard(): void {
    this.board = seededShuffle(ALL, this.rng);
    this.selected = [];
    const first = this.board[Math.floor(this.rng() * 9)]!;
    if (this.kind === 'leopard-relic-hunt') {
      this.goal = first;
    } else if (this.kind === 'moonwolf-trail') {
      // Three consecutive tracks; the first is always 1..7.
      this.goal = 1 + Math.floor(this.rng() * 7);
    } else {
      const second = this.board.find((n) => n !== first)!;
      this.goal = first + second;
    }
  }

  private success(points: number): void {
    this.score += points;
    this.cleared += 1;
    this.emit('good', undefined, undefined, points, '+' + points);
    this.newBoard();
  }

  private mistake(): void {
    this.score = Math.max(0, this.score - 10);
    this.mistakes += 1;
    this.emit('bad', undefined, undefined, undefined, 'Try again');
    this.newBoard();
  }

  input(a: number, _x: number, _y: number): void {
    if (this.over || !Number.isInteger(a) || a < 0 || a >= 9 || this.elapsedMs < this.nextInputMs) return;
    this.nextInputMs = this.elapsedMs + INPUT_COOLDOWN_MS;
    const value = this.board[a]!;
    if (this.kind === 'leopard-relic-hunt') {
      if (value === this.goal) this.success(20 + value * 2);
      else this.mistake();
      return;
    }
    if (this.kind === 'moonwolf-trail') {
      if (value !== this.goal + this.selected.length) { this.mistake(); return; }
      this.selected.push(a);
      if (this.selected.length === 3) this.success(50 + this.goal * 5);
      return;
    }
    // Piggy vault: choose any two different tiles that add up to the shown amount.
    if (this.selected.includes(a)) return;
    this.selected.push(a);
    if (this.selected.length === 2) {
      const sum = this.board[this.selected[0]!]! + value;
      if (sum === this.goal) this.success(35 + this.goal * 2);
      else this.mistake();
    }
  }

  correctIndex(): number {
    if (this.kind === 'leopard-relic-hunt') return this.board.indexOf(this.goal);
    if (this.kind === 'moonwolf-trail') return this.board.indexOf(this.goal + this.selected.length);
    if (this.selected.length) return this.board.indexOf(this.goal - this.board[this.selected[0]!]!);
    return this.board.findIndex((n) => this.goal - n !== n && this.board.includes(this.goal - n));
  }

  summary(): Record<string, unknown> {
    return { boardsCleared: this.cleared, mistakes: this.mistakes };
  }
}

function game(meta: Pick<TickGameMeta, 'id' | 'name' | 'description' | 'instructions' | 'displayOrder' | 'targetScoreByFee'>) {
  const kind = meta.id as StarGameId;
  return defineTickGame<StarConfig, StarPuzzleSim>({
    meta: {
      ...meta, category: 'puzzle', engineVersion: '1.0.0', width: STAR_W, height: STAR_H,
      controls: 'Tap a tile or press 1–9 by its position. Numbers and selection outlines identify the tiles.',
      inputBounds: { aMax: 8, xMax: 0, yMax: 0 },
      session: { def: 45, min: 30, max: 60 }, maxInputsPerSecond: 4, params: {},
    },
    create: (seed, cfg) => new StarPuzzleSim(seed, cfg, kind),
    bot: (sim, rng) => {
      // Verification only: imperfect 600ms response; never used during player gameplay.
      if (sim.elapsedMs % 600 !== 0) return null;
      const correct = sim.correctIndex();
      return [correct >= 0 && rng() > 0.09 ? correct : Math.floor(rng() * 9)];
    },
  });
}

export const LEOPARD_RELIC_HUNT = game({
  id: 'leopard-relic-hunt', name: 'Leopard Relic Hunt', displayOrder: 101,
  description: 'Scan a jungle relic grid and identify the matching numbered seal.',
  instructions: 'Tap the displayed relic number. Correct relics award 20 + twice the number; mistakes cost 10 points.',
  targetScoreByFee: [1250, 1500, 1750, 2000],
});

export const MOONWOLF_TRAIL = game({
  id: 'moonwolf-trail', name: 'Moonwolf Trail', displayOrder: 102,
  description: 'Navigate a moonlit forest by completing three consecutive numbered tracks.',
  instructions: 'Select the shown track, then the next two numbers in order. A completed trail awards 50 + five times its starting number; mistakes cost 10 points.',
  targetScoreByFee: [700, 950, 1150, 1450],
});

export const PIGGY_VAULT_PUZZLE = game({
  id: 'piggy-vault-puzzle', name: 'Piggy Vault Puzzle', displayOrder: 103,
  description: 'Unlock colorful savings vaults with quick mental arithmetic.',
  instructions: 'Choose two distinct tiles that add up to the displayed amount. A correct pair awards 35 + twice the amount; mistakes cost 10 points.',
  targetScoreByFee: [1150, 1450, 1700, 2000],
});

export const STAR_GAMES = [LEOPARD_RELIC_HUNT, MOONWOLF_TRAIL, PIGGY_VAULT_PUZZLE, ...STAR_EXPANSION_GAMES];
