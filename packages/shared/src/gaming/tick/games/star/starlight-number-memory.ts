import { createSeededRng } from '../../../rng.js';
import { defineTickGame, TickSimBase, type TickConfigBase } from '../../tick-core.js';

export const STARLIGHT_W = 960;
export const STARLIGHT_H = 560;

export class StarlightNumberMemorySim extends TickSimBase {
  private readonly rng: () => number;
  orbs: Array<{ id: number; kind: 'star' | 'comet' | 'bomb'; x: number; y: number; vx: number; vy: number; alive: boolean }> = [];
  nextId = 1;

  bladeX = STARLIGHT_W / 2;
  bladeY = STARLIGHT_H / 2;
  prevBladeX = STARLIGHT_W / 2;
  prevBladeY = STARLIGHT_H / 2;

  strikes = 0;
  maxStrikes = 3;
  frenzyMs = 0;
  spawnCdMs = 550;
  sliced = 0;
  streak = 1;
  bestStreak = 1;

  constructor(seed: string, cfg: TickConfigBase) {
    super(cfg.sessionDurationSeconds);
    this.rng = createSeededRng(`${seed}:starlight-number:blade`);
    this.spawnVolley(2);
  }

  private spawnVolley(count: number): void {
    for (let i = 0; i < count; i++) {
      const r = this.rng();
      const kind: 'star' | 'comet' | 'bomb' = r < 0.2 ? 'bomb' : r < 0.42 ? 'comet' : 'star';
      const x = 130 + this.rng() * (STARLIGHT_W - 260);
      this.orbs.push({
        id: this.nextId++,
        kind,
        x,
        y: STARLIGHT_H + 24,
        vx: (STARLIGHT_W / 2 - x) * (0.28 + this.rng() * 0.28),
        vy: -(540 + this.rng() * 145),
        alive: true,
      });
    }
  }

  /** a: 0=bladePos(x,y), 1=slashSweep(x,y) */
  input(a: number, x: number, y: number): void {
    if (this.over) return;
    if (a === 0 || a === 1) {
      this.prevBladeX = this.bladeX;
      this.prevBladeY = this.bladeY;
      this.bladeX = Math.max(20, Math.min(STARLIGHT_W - 20, x));
      this.bladeY = Math.max(20, Math.min(STARLIGHT_H - 20, y));
      const swipeLen = Math.hypot(this.bladeX - this.prevBladeX, this.bladeY - this.prevBladeY);
      const radius = a === 1 ? 76 : swipeLen > 6 ? 48 : 34;

      let cutCount = 0;
      for (const o of this.orbs) {
        if (!o.alive) continue;
        const d = Math.hypot(o.x - this.bladeX, o.y - this.bladeY);
        if (d <= radius) {
          o.alive = false;
          if (o.kind === 'bomb') {
            this.strikes += 1;
            this.streak = 1;
            this.emit('bad', Math.round(o.x), Math.round(o.y), 0, 'VOID BOMB!');
            if (this.strikes >= this.maxStrikes) { this.end(); return; }
          } else {
            cutCount += 1;
            this.sliced += 1;
            if (o.kind === 'comet') this.frenzyMs = 3600;
            this.streak = Math.min(6, this.streak + 1);
            this.bestStreak = Math.max(this.bestStreak, this.streak);
            const pts = (o.kind === 'comet' ? 145 : 85) * this.streak + (cutCount >= 2 ? 60 * cutCount : 0);
            this.score += pts;
            this.emit(o.kind === 'comet' ? 'clear' : 'score', Math.round(o.x), Math.round(o.y), pts, cutCount >= 2 ? `COMBO x${cutCount}! +${pts}` : `+${pts}`);
          }
        }
      }
    }
  }

  protected override update(ms: number): void {
    const dt = ms / 1000;
    const diff = Math.min(1, this.elapsedMs / this.limitMs);
    if (this.frenzyMs > 0) this.frenzyMs = Math.max(0, this.frenzyMs - ms);

    this.spawnCdMs -= ms;
    if (this.spawnCdMs <= 0 && this.orbs.length < 12) {
      this.spawnCdMs = this.frenzyMs > 0 ? 480 : Math.max(620, 1250 - diff * 500);
      this.spawnVolley(this.frenzyMs > 0 ? 3 : diff > 0.4 ? 2 : 1);
    }

    for (const o of this.orbs) {
      if (!o.alive) continue;
      o.vy += 490 * dt;
      o.x += o.vx * dt;
      o.y += o.vy * dt;
      if (o.y > STARLIGHT_H + 55) o.alive = false;
    }
    this.orbs = this.orbs.filter((o) => o.alive);
  }

  botNextAction(rng: () => number): [number, number?, number?] | null {
    const star = this.orbs.find((o) => o.kind !== 'bomb' && o.y < STARLIGHT_H - 60);
    if (!star) return null;
    const err = rng() < 0.14 ? 42 : 0;
    return [1, Math.round(star.x + err), Math.round(star.y)];
  }

  summary(): Record<string, unknown> {
    return { sliced: this.sliced, strikes: this.strikes, bestStreak: this.bestStreak };
  }
}

export const STARLIGHT_NUMBER_MEMORY = defineTickGame<TickConfigBase, StarlightNumberMemorySim>({
  meta: {
    id: 'starlight-number-memory',
    name: 'Starlight Number Memory',
    category: 'arcade',
    engineVersion: '1.0.0',
    description: 'Quantum Starlight Blade Slicer: arc curved sweeps across flying Astral Orbs & Golden Comets while dodging spiked Void Bombs.',
    instructions: 'Swipe cursor cleanly through flying Star Orbs & Golden Comets—cleaving 2+ per stroke adds huge Multi-Cut bonuses! Avoid Red Void Bombs (3 = Out).',
    controls: 'Move / drag cursor across Orbs; Click or Space to execute a wide Starlight Cleave.',
    displayOrder: 195,
    width: STARLIGHT_W,
    height: STARLIGHT_H,
    inputBounds: { aMax: 1, xMax: STARLIGHT_W, yMax: STARLIGHT_H },
    activityWindowMs: 10000,
    session: { def: 180, min: 180, max: 180 },
    maxInputsPerSecond: 20,
    scorePercent: 30,
    targetScoreByFee: [85074, 90408, 93508, 98666],
    params: {},
  },
  create: (seed, cfg) => new StarlightNumberMemorySim(seed, cfg),
  bot: (sim, rng) => (sim.elapsedMs % 150 === 0 ? sim.botNextAction(rng) : null),
});
