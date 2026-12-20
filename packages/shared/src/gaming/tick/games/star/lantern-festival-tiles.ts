import { createSeededRng } from '../../../rng.js';
import { defineTickGame, TickSimBase, type TickConfigBase } from '../../tick-core.js';

export const LANTERN_W = 960;
export const LANTERN_H = 560;

export type LanternHue = 0 | 1 | 2; // 0: Crimson, 1: Gold, 2: Jade

export class LanternFestivalTilesSim extends TickSimBase {
  private readonly rng: () => number;
  lanterns: Array<{ id: number; hue: LanternHue; x: number; y: number; vx: number; taken: boolean }> = [];
  barges: Array<{ id: number; x: number; y: number; vx: number; vy: number; stunMs: number }> = [];
  tray: LanternHue[] = [];
  nextId = 1;

  px = LANTERN_W / 2;
  py = LANTERN_H / 2;
  dirX = 0;
  dirY = 0;
  wakeCdMs = 0;
  wakeFxMs = 0;
  invulnMs = 0;
  hulls = 3;

  salvos = 0;
  streak = 1;
  bestStreak = 1;
  spawnCdMs = 550;
  bargeCdMs = 1500;

  constructor(seed: string, cfg: TickConfigBase) {
    super(cfg.sessionDurationSeconds);
    this.rng = createSeededRng(`${seed}:lantern-festival:river`);
    for (let i = 0; i < 6; i++) this.spawnLantern();
    this.spawnBarge();
  }

  private spawnLantern(): void {
    this.lanterns.push({
      id: this.nextId++,
      hue: Math.floor(this.rng() * 3) as LanternHue,
      x: 75 + this.rng() * (LANTERN_W - 150),
      y: 75 + this.rng() * (LANTERN_H - 150),
      vx: (this.rng() < 0.5 ? 1 : -1) * (25 + this.rng() * 30),
      taken: false,
    });
  }

  private spawnBarge(): void {
    const left = this.rng() < 0.5;
    this.barges.push({
      id: this.nextId++,
      x: left ? -24 : LANTERN_W + 24,
      y: 80 + this.rng() * (LANTERN_H - 160),
      vx: (left ? 1 : -1) * (105 + this.rng() * 60),
      vy: (this.rng() - 0.5) * 45,
      stunMs: 0,
    });
  }

  /** a: 0=steerTarget(x,y), 1=hydroWake, 2=steerVec(x:0..200,y:0..200) */
  input(a: number, x: number, y: number): void {
    if (this.over) return;
    if (a === 0) {
      const dx = x - this.px, dy = y - this.py, d = Math.hypot(dx, dy);
      this.dirX = d > 10 ? dx / d : 0;
      this.dirY = d > 10 ? dy / d : 0;
    } else if (a === 1 && this.wakeCdMs <= 0) {
      this.wakeCdMs = 1250;
      this.wakeFxMs = 340;
      let knocked = 0;
      for (const b of this.barges) {
        if (Math.hypot(b.x - this.px, b.y - this.py) < 200) {
          b.stunMs = 1800;
          b.vx *= -1;
          knocked += 1;
        }
      }
      this.emit('power', Math.round(this.px), Math.round(this.py), knocked * 45, knocked > 0 ? 'HYDRO WAKE!' : 'SPLASH!');
    } else if (a === 2) {
      this.dirX = Math.max(-1, Math.min(1, (x - 100) / 100));
      this.dirY = Math.max(-1, Math.min(1, (y - 100) / 100));
    }
  }

  protected override update(ms: number): void {
    const dt = ms / 1000;
    const diff = Math.min(1, this.elapsedMs / this.limitMs);
    if (this.wakeCdMs > 0) this.wakeCdMs = Math.max(0, this.wakeCdMs - ms);
    if (this.wakeFxMs > 0) this.wakeFxMs = Math.max(0, this.wakeFxMs - ms);
    if (this.invulnMs > 0) this.invulnMs = Math.max(0, this.invulnMs - ms);

    this.px = Math.max(36, Math.min(LANTERN_W - 36, this.px + this.dirX * 275 * dt));
    this.py = Math.max(36, Math.min(LANTERN_H - 36, this.py + this.dirY * 275 * dt));

    this.spawnCdMs -= ms;
    if (this.spawnCdMs <= 0 && this.lanterns.length < 8) {
      this.spawnCdMs = 650;
      this.spawnLantern();
    }
    this.bargeCdMs -= ms;
    if (this.bargeCdMs <= 0 && this.barges.length < 6) {
      this.bargeCdMs = Math.max(1150, 2400 - diff * 1050);
      this.spawnBarge();
    }

    for (const l of this.lanterns) {
      l.x += l.vx * dt;
      if (l.x < 50 || l.x > LANTERN_W - 50) l.vx *= -1;
      if (Math.hypot(l.x - this.px, l.y - this.py) < 38) {
        l.taken = true;
        this.tray.push(l.hue);
        if (this.tray.length > 3) this.tray.shift();
        if (this.tray.length === 3 && this.tray[0] === this.tray[1] && this.tray[1] === this.tray[2]) {
          this.tray = [];
          this.salvos += 1;
          this.streak = Math.min(6, this.streak + 1);
          this.bestStreak = Math.max(this.bestStreak, this.streak);
          const pts = 260 * this.streak;
          this.score += pts;
          this.emit('clear', Math.round(l.x), Math.round(l.y), pts, `SKY SALVO! +${pts}`);
        } else {
          const pts = 65 * this.streak;
          this.score += pts;
          this.emit('score', Math.round(l.x), Math.round(l.y), pts, `+${pts}`);
        }
      }
    }
    this.lanterns = this.lanterns.filter((l) => !l.taken);

    for (const b of this.barges) {
      if (b.stunMs > 0) { b.stunMs = Math.max(0, b.stunMs - ms); continue; }
      b.x += b.vx * (1 + diff * 0.45) * dt;
      b.y += b.vy * dt;
      if (b.x < 40 || b.x > LANTERN_W - 40) b.vx *= -1;
      if (b.y < 50 || b.y > LANTERN_H - 50) b.vy *= -1;
      if (this.invulnMs <= 0 && Math.hypot(b.x - this.px, b.y - this.py) < 34) {
        this.hulls -= 1;
        this.invulnMs = 1400;
        this.streak = 1;
        this.emit('bad', Math.round(this.px), Math.round(this.py), 0, 'BARGE COLLISION!');
        if (this.hulls <= 0) { this.end(); return; }
      }
    }
  }

  botNextAction(rng: () => number): [number, number?, number?] | null {
    const danger = this.barges.find((b) => b.stunMs <= 0 && Math.hypot(b.x - this.px, b.y - this.py) < 120);
    if (danger && this.wakeCdMs <= 0) return [1, Math.round(this.px), Math.round(this.py)];
    const wantHue = this.tray.length > 0 ? this.tray[this.tray.length - 1] : undefined;
    const match = wantHue !== undefined ? this.lanterns.find((l) => l.hue === wantHue) : undefined;
    const target = match ?? this.lanterns[0];
    if (target && rng() < 0.85) return [0, Math.round(target.x), Math.round(target.y)];
    return null;
  }

  summary(): Record<string, unknown> {
    return { salvos: this.salvos, hullsLeft: this.hulls, bestStreak: this.bestStreak };
  }
}

export const LANTERN_FESTIVAL_TILES = defineTickGame<TickConfigBase, LanternFestivalTilesSim>({
  meta: {
    id: 'lantern-festival-tiles',
    name: 'Lantern Festival Tiles',
    category: 'arcade',
    engineVersion: '1.0.0',
    description: 'Phaser River Festival Weaver: scoop 3 matching-color Floating Lanterns for explosive Sky Salvos while knocking Firecracker Barges away.',
    instructions: 'Steer Dragon Skiff with WASD/drag scooping matching Lantern Trios into your 3-slot tray! Space blasts Firecracker Barges backward.',
    controls: 'WASD/Arrows or drag to move; Space/Shift for Hydro Wake.',
    displayOrder: 172,
    width: LANTERN_W,
    height: LANTERN_H,
    inputBounds: { aMax: 2, xMax: LANTERN_W, yMax: LANTERN_H },
    activityWindowMs: 10000,
    session: { def: 180, min: 180, max: 180 },
    maxInputsPerSecond: 18,
    scorePercent: 86,
    targetScoreByFee: [87372, 90782, 92928, 98496],
    params: {},
  },
  create: (seed, cfg) => new LanternFestivalTilesSim(seed, cfg),
  bot: (sim, rng) => (sim.elapsedMs % 170 === 0 ? sim.botNextAction(rng) : null),
});
