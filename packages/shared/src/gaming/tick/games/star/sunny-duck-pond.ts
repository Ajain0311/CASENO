import { createSeededRng } from '../../../rng.js';
import { defineTickGame, TickSimBase, type TickConfigBase } from '../../tick-core.js';

export const SUNNY_W = 960;
export const SUNNY_H = 560;
const CANNON_X = SUNNY_W / 2;
const CANNON_Y = 74;

export interface PondTarget {
  id: number;
  kind: 'duck' | 'koi' | 'lotus' | 'frog';
  x: number;
  y: number;
  r: number;
  vx: number;
  alive: boolean;
}

export class SunnyDuckPondSim extends TickSimBase {
  private readonly rng: () => number;
  targets: PondTarget[] = [];
  floats: Array<{ id: number; x: number; y: number; vx: number; vy: number; bounces: number; alive: boolean }> = [];
  nextId = 1;

  aimAngle = Math.PI / 2;
  fireCdMs = 0;
  strikes = 0;
  maxStrikes = 3;
  ducksPopped = 0;
  streak = 1;
  bestStreak = 1;

  constructor(seed: string, cfg: TickConfigBase) {
    super(cfg.sessionDurationSeconds);
    this.rng = createSeededRng(`${seed}:sunny-duck-pond:ricochet`);
    this.spawnWave();
  }

  private spawnWave(): void {
    // 6 Lotus bumpers + 8 Ducks/Koi + 2 moving Bullfrog hazards
    for (let i = 0; i < 6; i++) {
      const x = 150 + ((i + 0.5) * (SUNNY_W - 300)) / 6;
      const y = 210 + (i % 2) * 85;
      this.targets.push({ id: this.nextId++, kind: 'lotus', x, y, r: 22, vx: 0, alive: true });
    }
    for (let i = 0; i < 8; i++) {
      const x = 120 + this.rng() * (SUNNY_W - 240);
      const y = 250 + this.rng() * 230;
      this.targets.push({ id: this.nextId++, kind: this.rng() < 0.35 ? 'koi' : 'duck', x, y, r: 20, vx: 0, alive: true });
    }
    for (let i = 0; i < 2; i++) {
      const y = 390 + i * 75;
      this.targets.push({ id: this.nextId++, kind: 'frog', x: 240 + i * 440, y, r: 24, vx: i === 0 ? 110 : -110, alive: true });
    }
  }

  /** a: 0=aimDeg(15..165), 1=fireFloat */
  input(a: number, x: number, _y: number): void {
    if (this.over) return;
    const deg = Math.max(15, Math.min(165, x));
    if (a === 0 || a === 1) {
      this.aimAngle = (deg * Math.PI) / 180;
    }
    if (a === 1 && this.fireCdMs <= 0 && this.floats.length < 3) {
      this.fireCdMs = 450;
      const spd = 560;
      this.floats.push({
        id: this.nextId++,
        x: CANNON_X + Math.cos(this.aimAngle) * 32,
        y: CANNON_Y + Math.sin(this.aimAngle) * 32,
        vx: Math.cos(this.aimAngle) * spd,
        vy: Math.sin(this.aimAngle) * spd,
        bounces: 0,
        alive: true,
      });
      this.emit('hit', CANNON_X, CANNON_Y, 0, 'LAUNCH!');
    }
  }

  protected override update(ms: number): void {
    const dt = ms / 1000;
    if (this.fireCdMs > 0) this.fireCdMs = Math.max(0, this.fireCdMs - ms);

    for (const t of this.targets) {
      if (t.vx !== 0) {
        t.x += t.vx * dt;
        if (t.x < 90 || t.x > SUNNY_W - 90) t.vx *= -1;
      }
    }

    for (const f of this.floats) {
      if (!f.alive) continue;
      f.vy += 410 * dt;
      f.x += f.vx * dt;
      f.y += f.vy * dt;

      if (f.x < 24) { f.x = 24; f.vx = Math.abs(f.vx); }
      if (f.x > SUNNY_W - 24) { f.x = SUNNY_W - 24; f.vx = -Math.abs(f.vx); }
      if (f.y < 24) { f.y = 24; f.vy = Math.abs(f.vy); }
      if (f.y > SUNNY_H + 20) {
        f.alive = false;
        continue;
      }

      for (const t of this.targets) {
        if (!t.alive) continue;
        const dx = f.x - t.x, dy = f.y - t.y, d = Math.hypot(dx, dy);
        if (d < t.r + 12) {
          if (t.kind === 'frog') {
            f.alive = false;
            this.strikes += 1;
            this.streak = 1;
            this.emit('bad', Math.round(t.x), Math.round(t.y), 0, 'BULLFROG CHOMP!');
            if (this.strikes >= this.maxStrikes) { this.end(); return; }
            break;
          }
          // Elastic bounce!
          const nx = dx / Math.max(1, d), ny = dy / Math.max(1, d);
          const dot = f.vx * nx + f.vy * ny;
          if (dot < 0) {
            f.vx -= 1.85 * dot * nx;
            f.vy -= 1.85 * dot * ny;
          }
          f.bounces += 1;
          if (t.kind === 'lotus') {
            const pts = 45 * Math.min(6, f.bounces);
            this.score += pts;
            this.emit('good', Math.round(t.x), Math.round(t.y), pts, `BOUNCE x${f.bounces}!`);
          } else {
            t.alive = false;
            this.ducksPopped += 1;
            this.streak = Math.min(6, this.streak + 1);
            this.bestStreak = Math.max(this.bestStreak, this.streak);
            const pts = (t.kind === 'koi' ? 140 : 90) * Math.min(6, f.bounces) * (this.streak >= 3 ? 2 : 1);
            this.score += pts;
            this.emit('score', Math.round(t.x), Math.round(t.y), pts, t.kind === 'koi' ? `GOLD KOI +${pts}` : `POP +${pts}`);
          }
        }
      }
    }

    this.floats = this.floats.filter((f) => f.alive);
    this.targets = this.targets.filter((t) => t.alive);
    if (this.targets.filter((t) => t.kind === 'duck' || t.kind === 'koi').length <= 2) {
      this.targets = this.targets.filter((t) => t.kind === 'lotus' || t.kind === 'frog');
      // Respawn pond targets cleanly
      for (let i = 0; i < 8; i++) {
        this.targets.push({
          id: this.nextId++,
          kind: this.rng() < 0.35 ? 'koi' : 'duck',
          x: 120 + this.rng() * (SUNNY_W - 240),
          y: 230 + this.rng() * 240,
          r: 20,
          vx: 0,
          alive: true,
        });
      }
      this.score += 200;
      this.emit('clear', SUNNY_W / 2, 180, 200, 'POND WAVE CLEAR! +200');
    }
  }

  botNextAction(rng: () => number): [number, number?, number?] | null {
    if (this.fireCdMs > 0 || this.floats.length >= 2) return null;
    const koi = this.targets.find((t) => t.kind === 'koi' || t.kind === 'duck');
    const aim = koi ? Math.round((Math.atan2(koi.y - CANNON_Y, koi.x - CANNON_X) * 180) / Math.PI) : 90;
    return [1, Math.max(20, Math.min(160, aim + Math.round((rng() - 0.5) * 16))), 0];
  }

  summary(): Record<string, unknown> {
    return { ducksPopped: this.ducksPopped, frogStrikes: this.strikes, bestStreak: this.bestStreak };
  }
}

export const SUNNY_DUCK_POND = defineTickGame<TickConfigBase, SunnyDuckPondSim>({
  meta: {
    id: 'sunny-duck-pond',
    name: 'Sunny Duck Pond',
    category: 'puzzle',
    engineVersion: '1.0.0',
    description: 'Lotus Ricochet Water-Cannon: bank buoyant Gold Floats off rubber Lotus Bumpers to pop Koi & Duckling buoys while avoiding patrolling Bullfrogs.',
    instructions: 'Aim pointer across the pond & Click/Space to fire Golden Floats—stack Lotus bounces before hitting Ducks, and avoid Bullfrogs (3 Strikes = Out)!',
    controls: 'Move pointer to aim water cannon; Click or Space to fire.',
    displayOrder: 150,
    width: SUNNY_W,
    height: SUNNY_H,
    inputBounds: { aMax: 1, xMax: 165, yMax: 0 },
    activityWindowMs: 10000,
    session: { def: 180, min: 180, max: 180 },
    maxInputsPerSecond: 14,
    targetScoreByFee: [74040, 81195, 86151, 93405],
    params: {},
  },
  create: (seed, cfg) => new SunnyDuckPondSim(seed, cfg),
  bot: (sim, rng) => (sim.elapsedMs % 240 === 0 ? sim.botNextAction(rng) : null),
});
