import { createSeededRng } from '../../../rng.js';
import { defineTickGame, TickSimBase, type TickConfigBase } from '../../tick-core.js';

export const CHROMA_W = 960;
export const CHROMA_H = 560;

export type ChromaPolarity = 0 | 1 | 2; // 0: Cyan, 1: Amber, 2: Magenta

export class ColorOrbitPrecisionSim extends TickSimBase {
  private readonly rng: () => number;
  orbs: Array<{ id: number; color: ChromaPolarity; x: number; y: number; vx: number; vy: number; alive: boolean }> = [];
  nextId = 1;

  px = CHROMA_W / 2;
  py = CHROMA_H / 2;
  dirX = 0;
  dirY = 0;
  polarity: ChromaPolarity = 0;
  flipCdMs = 0;
  novaFxMs = 0;
  invulnMs = 0;
  shields = 3;

  matched = 0;
  streak = 1;
  bestStreak = 1;
  spawnCdMs = 550;

  constructor(seed: string, cfg: TickConfigBase) {
    super(cfg.sessionDurationSeconds);
    this.rng = createSeededRng(`${seed}:color-orbit-precision:chroma`);
    for (let i = 0; i < 6; i++) this.spawnOrb();
  }

  private spawnOrb(): void {
    const color = Math.floor(this.rng() * 3) as ChromaPolarity;
    this.orbs.push({
      id: this.nextId++,
      color,
      x: 75 + this.rng() * (CHROMA_W - 150),
      y: 75 + this.rng() * (CHROMA_H - 150),
      vx: (this.rng() - 0.5) * 115,
      vy: (this.rng() - 0.5) * 115,
      alive: true,
    });
  }

  /** a: 0=steerTarget(x,y), 1=cyclePolarity, 2=steerVec(x:0..200,y:0..200) */
  input(a: number, x: number, y: number): void {
    if (this.over) return;
    if (a === 0) {
      const dx = x - this.px, dy = y - this.py, d = Math.hypot(dx, dy);
      this.dirX = d > 10 ? dx / d : 0;
      this.dirY = d > 10 ? dy / d : 0;
    } else if (a === 1 && this.flipCdMs <= 0) {
      this.flipCdMs = 200;
      this.polarity = ((this.polarity + 1) % 3) as ChromaPolarity;
      this.novaFxMs = 260;
      let hit = 0;
      for (const o of this.orbs) {
        if (o.alive && o.color === this.polarity && Math.hypot(o.x - this.px, o.y - this.py) < 160) {
          o.alive = false;
          hit += 1;
          this.matched += 1;
          this.streak = Math.min(6, this.streak + 1);
          this.bestStreak = Math.max(this.bestStreak, this.streak);
          this.score += 110 * this.streak;
        }
      }
      this.emit('power', Math.round(this.px), Math.round(this.py), hit * 30, hit > 0 ? `PRISM SYNC x${hit}!` : 'POLARITY SHIFT!');
    } else if (a === 2) {
      this.dirX = Math.max(-1, Math.min(1, (x - 100) / 100));
      this.dirY = Math.max(-1, Math.min(1, (y - 100) / 100));
    }
  }

  protected override update(ms: number): void {
    const dt = ms / 1000;
    const diff = Math.min(1, this.elapsedMs / this.limitMs);
    if (this.flipCdMs > 0) this.flipCdMs = Math.max(0, this.flipCdMs - ms);
    if (this.novaFxMs > 0) this.novaFxMs = Math.max(0, this.novaFxMs - ms);
    if (this.invulnMs > 0) this.invulnMs = Math.max(0, this.invulnMs - ms);

    this.px = Math.max(38, Math.min(CHROMA_W - 38, this.px + this.dirX * 285 * dt));
    this.py = Math.max(38, Math.min(CHROMA_H - 38, this.py + this.dirY * 285 * dt));

    this.spawnCdMs -= ms;
    if (this.spawnCdMs <= 0 && this.orbs.length < 11) {
      this.spawnCdMs = Math.max(380, 820 - diff * 360);
      this.spawnOrb();
    }

    for (const o of this.orbs) {
      if (!o.alive) continue;
      o.x += o.vx * (1 + diff * 0.45) * dt;
      o.y += o.vy * (1 + diff * 0.45) * dt;
      if (o.x < 45 || o.x > CHROMA_W - 45) o.vx *= -1;
      if (o.y < 45 || o.y > CHROMA_H - 45) o.vy *= -1;

      if (Math.hypot(o.x - this.px, o.y - this.py) < 34) {
        o.alive = false;
        if (o.color === this.polarity) {
          this.matched += 1;
          this.streak = Math.min(6, this.streak + 1);
          this.bestStreak = Math.max(this.bestStreak, this.streak);
          const pts = 95 * this.streak;
          this.score += pts;
          this.emit('score', Math.round(o.x), Math.round(o.y), pts, `SYNC +${pts}`);
        } else if (this.invulnMs <= 0) {
          this.shields -= 1;
          this.invulnMs = 1350;
          this.streak = 1;
          this.emit('bad', Math.round(this.px), Math.round(this.py), 0, 'COLOR CLASH!');
          if (this.shields <= 0) { this.end(); return; }
        }
      }
    }
    this.orbs = this.orbs.filter((o) => o.alive);
  }

  botNextAction(rng: () => number): [number, number?, number?] | null {
    let near: typeof this.orbs[number] | null = null;
    let nearD = Infinity;
    for (const o of this.orbs) {
      const d = Math.hypot(o.x - this.px, o.y - this.py);
      if (d < nearD) { nearD = d; near = o; }
    }
    if (!near) return null;
    if (nearD < 95 && near.color !== this.polarity && this.flipCdMs <= 0 && rng() < 0.88) {
      return [1, Math.round(this.px), Math.round(this.py)];
    }
    const matching = this.orbs.find((o) => o.color === this.polarity) ?? near;
    return [0, Math.round(matching.x), Math.round(matching.y)];
  }

  summary(): Record<string, unknown> {
    return { matched: this.matched, shieldsLeft: this.shields, bestStreak: this.bestStreak };
  }
}

export const COLOR_ORBIT_PRECISION = defineTickGame<TickConfigBase, ColorOrbitPrecisionSim>({
  meta: {
    id: 'color-orbit-precision',
    name: 'Color Orbit Precision',
    category: 'arcade',
    engineVersion: '1.0.0',
    description: 'Phaser 360° Chromatic Fighter: cycle between Cyan, Amber & Magenta shields (Space) to absorb matching Chroma Orbs in chain resonance.',
    instructions: 'Fly with WASD/drag and tap Space/Shift to cycle Shield Polarity matching nearby Orbs—wrong colors break 1 Shield!',
    controls: 'WASD/Arrows or drag to move; Space/Click to Cycle Shield Color.',
    displayOrder: 166,
    width: CHROMA_W,
    height: CHROMA_H,
    inputBounds: { aMax: 2, xMax: CHROMA_W, yMax: CHROMA_H },
    activityWindowMs: 10000,
    session: { def: 180, min: 180, max: 180 },
    maxInputsPerSecond: 18,
    scorePercent: 85,
    targetScoreByFee: [85761, 88447, 91981, 97890],
    params: {},
  },
  create: (seed, cfg) => new ColorOrbitPrecisionSim(seed, cfg),
  bot: (sim, rng) => (sim.elapsedMs % 160 === 0 ? sim.botNextAction(rng) : null),
});
