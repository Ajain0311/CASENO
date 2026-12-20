import { createSeededRng, seededShuffle } from '../../../rng.js';
import { defineTickGame, TickSimBase, type TickConfigBase } from '../../tick-core.js';

export const LEOPARD_W = 360;
export const LEOPARD_H = 480;
const SLAB_COUNT = 9;
const GLYPH_COUNT = 6; // 0=Claw, 1=Sun, 2=Fang, 3=Eye, 4=Moon, 5=Leaf
const INPUT_COOLDOWN_MS = 140;

export class LeopardRelicHuntSim extends TickSimBase {
  private readonly rng: () => number;
  glyphs: number[] = [];
  /** 0 = uncovered, 1 = light moss, 2 = thick moss */
  moss: number[] = [];
  scarabs: boolean[] = [];
  targetGlyph = 0;
  /** -1 for single seal, >=0 for twin seal second glyph */
  pairGlyph = -1;
  pairMatchedFirst = false;

  /** Sweeps 0..3000ms across the 3 columns */
  sunPhaseMs = 0;
  sunSpeed = 1;
  floodLevel = 0; // 0..100
  streak = 1;
  bestStreak = 1;
  charmCharge = 0; // 0..3
  charmActiveMs = 0;

  wavesCleared = 0;
  sunLitCount = 0;
  mistakes = 0;
  nextInputMs = 0;

  constructor(seed: string, cfg: TickConfigBase) {
    super(cfg.sessionDurationSeconds);
    this.rng = createSeededRng(`${seed}:leopard-relic-hunt`);
    this.setupWave();
  }

  private rand(n: number): number {
    return Math.floor(this.rng() * n);
  }

  /** Returns active sunbeam column (0..2) */
  get sunColumn(): number {
    const p = (this.sunPhaseMs % 3000) / 3000;
    const tri = p < 0.5 ? p * 2 : (1 - p) * 2; // 0..1..0
    return Math.min(2, Math.floor(tri * 3));
  }

  get sunXNorm(): number {
    const p = (this.sunPhaseMs % 3000) / 3000;
    return p < 0.5 ? p * 2 : (1 - p) * 2;
  }

  private setupWave(): void {
    const wave = this.wavesCleared;
    this.pairMatchedFirst = false;

    const basePool: number[] = [];
    for (let i = 0; i < SLAB_COUNT; i += 1) {
      basePool.push(i % GLYPH_COUNT);
    }
    this.glyphs = seededShuffle(basePool, this.rng);

    this.targetGlyph = this.glyphs[this.rand(SLAB_COUNT)]!;
    if (wave >= 5) {
      const other = this.glyphs.find((g) => g !== this.targetGlyph) ?? ((this.targetGlyph + 1) % GLYPH_COUNT);
      this.pairGlyph = other;
    } else {
      this.pairGlyph = -1;
    }

    const mossIndices = seededShuffle([0, 1, 2, 3, 4, 5, 6, 7, 8], this.rng);
    const coveredCount = Math.min(6, 2 + Math.floor(wave / 2));
    this.moss = Array(SLAB_COUNT).fill(0);
    for (let i = 0; i < coveredCount; i += 1) {
      const idx = mossIndices[i]!;
      this.moss[idx] = wave >= 4 && i < 2 ? 2 : 1;
    }

    this.scarabs = Array(SLAB_COUNT).fill(false);
    if (wave >= 2) {
      const scarabCount = wave >= 6 ? 2 : 1;
      let placed = 0;
      for (const idx of mossIndices) {
        if (placed >= scarabCount) break;
        const g = this.glyphs[idx]!;
        if (g !== this.targetGlyph && g !== this.pairGlyph) {
          this.scarabs[idx] = true;
          placed += 1;
        }
      }
    }

    this.sunSpeed = 1 + Math.min(0.85, wave * 0.08);
  }

  isLitBySun(index: number): boolean {
    if (this.charmActiveMs > 0) return true;
    return index % 3 === this.sunColumn;
  }

  private neededGlyph(): number {
    if (this.pairGlyph >= 0 && !this.pairMatchedFirst) {
      return this.targetGlyph;
    }
    return this.pairGlyph >= 0 ? this.pairGlyph : this.targetGlyph;
  }

  input(a: number, _x: number, _y: number): void {
    if (this.over || !Number.isInteger(a) || a < 0 || a > 9 || this.elapsedMs < this.nextInputMs) return;
    this.nextInputMs = this.elapsedMs + INPUT_COOLDOWN_MS;

    if (a === 9) {
      if (this.charmCharge >= 3 && this.charmActiveMs <= 0) {
        this.charmCharge = 0;
        this.charmActiveMs = 4200;
        for (let i = 0; i < SLAB_COUNT; i += 1) {
          this.moss[i] = 0;
        }
        this.floodLevel = Math.max(0, this.floodLevel - 25);
        this.score += 30;
        this.emit('power', 180, 120, 30, 'SUN CHARM!');
      }
      return;
    }

    // Brush moss first if covered
    if ((this.moss[a] ?? 0) > 0) {
      this.moss[a] = (this.moss[a] ?? 1) - 1;
      this.score += 5;
      this.emit('brush', a, undefined, 5, '+5');
      return;
    }

    if (this.scarabs[a]) {
      this.applyMistake(a, 'SCARAB!');
      return;
    }

    const wanted = this.neededGlyph();
    if (this.glyphs[a] === wanted) {
      const sunLit = this.isLitBySun(a);
      if (sunLit) {
        this.sunLitCount += 1;
        this.streak = Math.min(5, this.streak + (this.streak < 3 ? 2 : 1));
        this.charmCharge = Math.min(3, this.charmCharge + 1);
      } else {
        this.streak = Math.min(5, this.streak + 1);
      }
      this.bestStreak = Math.max(this.bestStreak, this.streak);
      this.floodLevel = Math.max(0, this.floodLevel - (sunLit ? 12 : 6));

      const base = 24 + Math.min(24, this.wavesCleared * 3);
      const pts = Math.round((sunLit ? base * 1.5 : base) * (1 + (this.streak - 1) * 0.25));
      this.score += pts;
      this.emit(sunLit ? 'sunlit' : 'good', a, undefined, pts, sunLit ? `SUN +${pts}` : `+${pts}`);

      if (this.pairGlyph >= 0 && !this.pairMatchedFirst) {
        this.pairMatchedFirst = true;
        // Pick a fresh position or keep board and highlight second glyph
        this.glyphs[a] = (wanted + 1) % GLYPH_COUNT;
      } else {
        this.wavesCleared += 1;
        this.setupWave();
      }
    } else {
      this.applyMistake(a, 'WRONG');
    }
  }

  private applyMistake(tile: number, label: string): void {
    this.score = Math.max(0, this.score - 10);
    this.mistakes += 1;
    this.streak = 1;
    this.floodLevel = Math.min(100, this.floodLevel + 16);
    this.emit('bad', tile, undefined, 10, label);
    if (this.floodLevel >= 100) {
      // Flood drains after a reset penalty rather than ending early so round stays competitive
      this.floodLevel = 45;
      this.setupWave();
    }
  }

  protected override update(ms: number): void {
    this.sunPhaseMs += ms * this.sunSpeed;
    if (this.charmActiveMs > 0) {
      this.charmActiveMs = Math.max(0, this.charmActiveMs - ms);
    }
    // Gentle rising rainwater pressure
    this.floodLevel = Math.min(100, this.floodLevel + (ms / 1000) * 1.4);
  }

  /** Verification bot only: never shipped as player logic. */
  botNextAction(rng: () => number): number | null {
    if (this.elapsedMs < this.nextInputMs) return null;
    if (this.charmCharge >= 3 && this.charmActiveMs <= 0) return 9;
    const wanted = this.neededGlyph();
    const candidates: number[] = [];
    for (let i = 0; i < SLAB_COUNT; i += 1) {
      if (!this.scarabs[i] && this.glyphs[i] === wanted) {
        candidates.push(i);
      }
    }
    if (candidates.length === 0) return null;
    // Prefer sunlit candidate if uncovered
    const best = candidates.find((i) => this.moss[i] === 0 && this.isLitBySun(i))
      ?? candidates.find((i) => this.isLitBySun(i))
      ?? candidates[0]!;
    return rng() > 0.07 ? best : Math.floor(rng() * 9);
  }

  summary(): Record<string, unknown> {
    return {
      wavesCleared: this.wavesCleared,
      sunLitCount: this.sunLitCount,
      bestStreak: this.bestStreak,
      mistakes: this.mistakes,
    };
  }
}

export const LEOPARD_RELIC_HUNT = defineTickGame<TickConfigBase, LeopardRelicHuntSim>({
  meta: {
    id: 'leopard-relic-hunt',
    name: 'Leopard Relic Hunt',
    category: 'puzzle',
    engineVersion: '1.0.0',
    description: 'Brush courtyard moss off carved leopard glyphs and match them inside the sweeping sunbeam.',
    instructions: 'Tap mossy slabs to brush them clean, then tap the target glyph—strike inside the golden sunbeam for bonus streak points.',
    controls: 'Tap slabs (or press 1–9) to brush & match; press Space/0 for Golden Paw Charm when charged.',
    displayOrder: 101,
    width: LEOPARD_W,
    height: LEOPARD_H,
    inputBounds: { aMax: 9, xMax: 0, yMax: 0 },
    session: { def: 45, min: 30, max: 60 },
    maxInputsPerSecond: 8,
    targetScoreByFee: [6450, 6850, 7200, 7650],
    params: {},
  },
  create: (seed, cfg) => new LeopardRelicHuntSim(seed, cfg),
  bot: (sim, rng) => {
    if (sim.elapsedMs % 520 !== 0) return null;
    const act = sim.botNextAction(rng);
    return act === null ? null : [act];
  },
});
