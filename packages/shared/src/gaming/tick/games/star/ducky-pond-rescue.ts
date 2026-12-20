import { createSeededRng } from '../../../rng.js';
import { defineTickGame, TickSimBase, type TickConfigBase } from '../../tick-core.js';

export const DUCKY_W = 960;
export const DUCKY_H = 560;
export const DOCK_X = DUCKY_W / 2;
export const DOCK_Y = DUCKY_H / 2;

export class DuckyPondRescueSim extends TickSimBase {
  private readonly rng: () => number;
  ducks: Array<{ id: number; x: number; y: number; vx: number; vy: number; gold: boolean; rescued: boolean }> = [];
  turtles: Array<{ id: number; x: number; y: number; stunMs: number; alive: boolean }> = [];
  nextId = 1;

  rx = DOCK_X + 120;
  ry = DOCK_Y;
  dirX = 0;
  dirY = 0;
  waveCdMs = 0;
  waveFxMs = 0;
  lost = 0;
  maxLost = 3;
  spawnCdMs = 650;
  turtleCdMs = 1500;

  rescuedCount = 0;
  turtlesSpashed = 0;
  streak = 1;
  bestStreak = 1;

  constructor(seed: string, cfg: TickConfigBase) {
    super(cfg.sessionDurationSeconds);
    this.rng = createSeededRng(`${seed}:ducky-pond-rescue:wave`);
    this.spawnDuck();
    this.spawnDuck();
  }

  private spawnDuck(): void {
    const ang = this.rng() * Math.PI * 2;
    const dist = 210 + this.rng() * 140;
    this.ducks.push({
      id: this.nextId++,
      x: Math.max(70, Math.min(DUCKY_W - 70, DOCK_X + Math.cos(ang) * dist)),
      y: Math.max(70, Math.min(DUCKY_H - 70, DOCK_Y + Math.sin(ang) * dist * 0.7)),
      vx: (this.rng() - 0.5) * 40,
      vy: (this.rng() - 0.5) * 40,
      gold: this.rng() < 0.25,
      rescued: false,
    });
  }

  private spawnTurtle(): void {
    const ang = this.rng() * Math.PI * 2;
    this.turtles.push({
      id: this.nextId++,
      x: DOCK_X + Math.cos(ang) * 510,
      y: DOCK_Y + Math.sin(ang) * 320,
      stunMs: 0,
      alive: true,
    });
  }

  /** a: 0=steerTarget(x,y), 1=waveBlast(x,y), 2=steerVec(x:0..200,y:0..200) */
  input(a: number, x: number, y: number): void {
    if (this.over) return;
    if (a === 0) {
      const dx = x - this.rx, dy = y - this.ry, d = Math.hypot(dx, dy);
      this.dirX = d > 10 ? dx / d : 0;
      this.dirY = d > 10 ? dy / d : 0;
    } else if (a === 1 && this.waveCdMs <= 0) {
      this.waveCdMs = 950;
      this.waveFxMs = 340;
      for (const dk of this.ducks) {
        const d = Math.hypot(dk.x - this.rx, dk.y - this.ry);
        if (d < 210) {
          const toDock = Math.atan2(DOCK_Y - dk.y, DOCK_X - dk.x);
          dk.vx += Math.cos(toDock) * 260;
          dk.vy += Math.sin(toDock) * 260;
        }
      }
      for (const t of this.turtles) {
        if (Math.hypot(t.x - this.rx, t.y - this.ry) < 200) {
          t.stunMs = 1500;
          t.alive = false;
          this.turtlesSpashed += 1;
          this.score += 55 * this.streak;
        }
      }
      this.emit('power', Math.round(this.rx), Math.round(this.ry), 40, 'TIDAL WAVE!');
    } else if (a === 2) {
      this.dirX = Math.max(-1, Math.min(1, (x - 100) / 100));
      this.dirY = Math.max(-1, Math.min(1, (y - 100) / 100));
    }
  }

  protected override update(ms: number): void {
    const dt = ms / 1000;
    const diff = Math.min(1, this.elapsedMs / this.limitMs);
    if (this.waveCdMs > 0) this.waveCdMs = Math.max(0, this.waveCdMs - ms);
    if (this.waveFxMs > 0) this.waveFxMs = Math.max(0, this.waveFxMs - ms);

    this.rx = Math.max(40, Math.min(DUCKY_W - 40, this.rx + this.dirX * 290 * dt));
    this.ry = Math.max(40, Math.min(DUCKY_H - 40, this.ry + this.dirY * 290 * dt));

    this.spawnCdMs -= ms;
    if (this.spawnCdMs <= 0 && this.ducks.length < 7) {
      this.spawnCdMs = Math.max(950, 1750 - diff * 650);
      this.spawnDuck();
    }
    this.turtleCdMs -= ms;
    if (this.turtleCdMs <= 0 && this.turtles.length < 5) {
      this.turtleCdMs = Math.max(1500, 3200 - diff * 1400);
      this.spawnTurtle();
    }

    for (const dk of this.ducks) {
      dk.vx *= 1 - Math.min(1, dt * 1.8);
      dk.vy *= 1 - Math.min(1, dt * 1.8);
      // Gentle tow pull when raft passes near
      const dr = Math.hypot(this.rx - dk.x, this.ry - dk.y);
      if (dr < 95 && dr > 1) {
        const toDock = Math.atan2(DOCK_Y - dk.y, DOCK_X - dk.x);
        dk.vx += Math.cos(toDock) * 190 * dt;
        dk.vy += Math.sin(toDock) * 190 * dt;
      }
      dk.x = Math.max(36, Math.min(DUCKY_W - 36, dk.x + dk.vx * dt));
      dk.y = Math.max(36, Math.min(DUCKY_H - 36, dk.y + dk.vy * dt));

      if (Math.hypot(dk.x - DOCK_X, dk.y - DOCK_Y) < 48) {
        dk.rescued = true;
        this.rescuedCount += 1;
        this.streak = Math.min(6, this.streak + 1);
        this.bestStreak = Math.max(this.bestStreak, this.streak);
        const pts = (dk.gold ? 180 : 105) * this.streak;
        this.score += pts;
        this.emit('score', DOCK_X, DOCK_Y, pts, dk.gold ? `GOLD DUCK +${pts}` : `DOCKED +${pts}`);
      }
    }

    for (const t of this.turtles) {
      if (!t.alive) continue;
      if (t.stunMs > 0) { t.stunMs -= ms; continue; }
      let target: { x: number; y: number } | undefined = this.ducks[0];
      if (!target) target = { x: DOCK_X, y: DOCK_Y };
      const ang = Math.atan2(target.y - t.y, target.x - t.x);
      const spd = 75 + diff * 55;
      t.x += Math.cos(ang) * spd * dt;
      t.y += Math.sin(ang) * spd * dt;

      for (const dk of this.ducks) {
        if (!dk.rescued && Math.hypot(dk.x - t.x, dk.y - t.y) < 24) {
          dk.rescued = true;
          t.alive = false;
          this.lost += 1;
          this.streak = 1;
          this.emit('bad', Math.round(dk.x), Math.round(dk.y), 0, 'DUCKLING SNAPPED!');
          if (this.lost >= this.maxLost) { this.end(); return; }
          break;
        }
      }
    }

    this.ducks = this.ducks.filter((d) => !d.rescued);
    this.turtles = this.turtles.filter((t) => t.alive);
  }

  botNextAction(rng: () => number): [number, number?, number?] | null {
    const threat = this.turtles.find((t) => Math.hypot(t.x - this.rx, t.y - this.ry) < 165);
    if (threat && this.waveCdMs <= 0) return [1, Math.round(this.rx), Math.round(this.ry)];
    const duck = this.ducks[0];
    if (duck) {
      const d = Math.hypot(duck.x - this.rx, duck.y - this.ry);
      if (d < 140 && this.waveCdMs <= 0 && rng() < 0.65) return [1, Math.round(this.rx), Math.round(this.ry)];
      return [0, Math.round(duck.x), Math.round(duck.y)];
    }
    return null;
  }

  summary(): Record<string, unknown> {
    return { rescuedCount: this.rescuedCount, turtlesSpashed: this.turtlesSpashed, ducksSafe: 3 - this.lost, bestStreak: this.bestStreak };
  }
}

export const DUCKY_POND_RESCUE = defineTickGame<TickConfigBase, DuckyPondRescueSim>({
  meta: {
    id: 'ducky-pond-rescue',
    name: 'Ducky Pond Rescue',
    category: 'arcade',
    engineVersion: '1.0.0',
    description: 'Harbor Rescue Raft: tow wandering Rubber Ducklings and blast Tidal Ripples to surf convoys safely into the Sanctuary Dock before Turtles strike.',
    instructions: 'Steer raft close to Ducklings or press Click/Space for Tidal Wave surfing them into center Dock—splash Snapping Turtles away!',
    controls: 'WASD/Arrows or pointer drag to pilot raft; Click/Space for Tidal Wave.',
    displayOrder: 113,
    width: DUCKY_W,
    height: DUCKY_H,
    inputBounds: { aMax: 2, xMax: DUCKY_W, yMax: DUCKY_H },
    activityWindowMs: 10000,
    session: { def: 180, min: 180, max: 180 },
    maxInputsPerSecond: 18,
    scorePercent: 99,
    targetScoreByFee: [91491, 94887, 96366, 98950],
    params: {},
  },
  create: (seed, cfg) => new DuckyPondRescueSim(seed, cfg),
  bot: (sim, rng) => (sim.elapsedMs % 180 === 0 ? sim.botNextAction(rng) : null),
});
