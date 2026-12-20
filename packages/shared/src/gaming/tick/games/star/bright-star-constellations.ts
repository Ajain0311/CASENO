import { createSeededRng } from '../../../rng.js';
import { defineTickGame, TickSimBase, type TickConfigBase } from '../../tick-core.js';

export const BRIGHT_W = 960;
export const BRIGHT_H = 560;
const WARP_X = 8.4;
const WARP_MIN_Y = 1.6;
const WARP_MAX_Y = 11.4;

export interface WarpObj {
  id: number;
  kind: 'gate' | 'quasar' | 'overdrive' | 'asteroid';
  x: number;
  y: number;
  z: number;
  hit: boolean;
}

export class BrightStarConstellationsSim extends TickSimBase {
  private readonly rng: () => number;
  items: WarpObj[] = [];
  nextId = 1;

  shipX = 0;
  shipY = 6.2;
  targetX = 0;
  targetY = 6.2;
  vx = 0;
  vy = 0;

  speed = 24;
  hull = 3;
  ionCdMs = 0;
  ionFxMs = 0;
  overdriveMs = 0;
  invulnMs = 0;

  gates = 0;
  rocksBlasted = 0;
  streak = 1;
  bestStreak = 1;

  constructor(seed: string, cfg: TickConfigBase) {
    super(cfg.sessionDurationSeconds);
    this.rng = createSeededRng(`${seed}:bright-star:3d`);
    for (let z = -30; z >= -98; z -= 16) this.spawnRow(z);
  }

  private randRange(a: number, b: number): number {
    return a + this.rng() * (b - a);
  }

  private spawnRow(z: number): void {
    const gx = this.randRange(-5.4, 5.4);
    const gy = this.randRange(3.0, 9.8);
    this.items.push({ id: this.nextId++, kind: this.rng() < 0.3 ? 'quasar' : 'gate', x: gx, y: gy, z, hit: false });
    if (this.nextId % 4 === 0) {
      this.items.push({ id: this.nextId++, kind: 'overdrive', x: this.randRange(-4.5, 4.5), y: this.randRange(3.5, 9.5), z: z - 6, hit: false });
    }
    const ax = gx > 0 ? this.randRange(-6.8, -1.8) : this.randRange(1.8, 6.8);
    this.items.push({ id: this.nextId++, kind: 'asteroid', x: ax, y: this.randRange(3.0, 9.5), z: z - 3, hit: false });
  }

  /** a: 0=steerXY(x:0..200,y:0..200), 1=twinIonCannon */
  input(a: number, x: number, y: number): void {
    if (this.over) return;
    if (a === 0) {
      this.targetX = ((Math.max(0, Math.min(200, x)) / 200) * 2 - 1) * (WARP_X - 0.8);
      this.targetY = WARP_MAX_Y - (Math.max(0, Math.min(200, y)) / 200) * (WARP_MAX_Y - WARP_MIN_Y);
    } else if (a === 1 && this.ionCdMs <= 0) {
      this.ionCdMs = 1300;
      this.ionFxMs = 300;
      let blasted = 0;
      for (const it of this.items) {
        if (!it.hit && it.kind === 'asteroid' && it.z < 1 && it.z > -32 && Math.hypot(it.x - this.shipX, it.y - this.shipY) < 3.5) {
          it.hit = true;
          blasted += 1;
          this.rocksBlasted += 1;
          this.score += 75 * this.streak;
        }
      }
      this.emit('power', Math.round(this.shipX * 30), Math.round(this.shipY * 30), blasted * 30, blasted > 0 ? `ION SHATTER x${blasted}!` : 'ION PULSE!');
    }
  }

  protected override update(ms: number): void {
    const dt = ms / 1000;
    const diff = Math.min(1, this.elapsedMs / this.limitMs);
    if (this.ionCdMs > 0) this.ionCdMs = Math.max(0, this.ionCdMs - ms);
    if (this.ionFxMs > 0) this.ionFxMs = Math.max(0, this.ionFxMs - ms);
    if (this.overdriveMs > 0) this.overdriveMs = Math.max(0, this.overdriveMs - ms);
    if (this.invulnMs > 0) this.invulnMs = Math.max(0, this.invulnMs - ms);

    this.speed = 24 + diff * 15 + (this.overdriveMs > 0 ? 11 : 0);
    this.vx += ((this.targetX - this.shipX) * 16 - this.vx * 8) * dt;
    this.vy += ((this.targetY - this.shipY) * 16 - this.vy * 8) * dt;
    this.shipX = Math.max(-(WARP_X - 0.6), Math.min(WARP_X - 0.6, this.shipX + this.vx * dt));
    this.shipY = Math.max(WARP_MIN_Y, Math.min(WARP_MAX_Y, this.shipY + this.vy * dt));

    const dz = this.speed * dt;
    this.score += Math.round(dz);

    for (const it of this.items) {
      it.z += dz;
      if (it.hit) continue;
      if (it.z >= -1.3 && it.z <= 1.3 && Math.hypot(it.x - this.shipX, it.y - this.shipY) < (it.kind === 'overdrive' ? 2.5 : 2.1)) {
        it.hit = true;
        if (it.kind === 'gate' || it.kind === 'quasar') {
          this.gates += 1;
          this.streak = Math.min(6, this.streak + 1);
          this.bestStreak = Math.max(this.bestStreak, this.streak);
          const pts = (it.kind === 'quasar' ? 160 : 85) * this.streak;
          this.score += pts;
          this.emit('score', Math.round(it.x * 30), Math.round(it.y * 30), pts, it.kind === 'quasar' ? `QUASAR +${pts}` : `WARP GATE +${pts}`);
        } else if (it.kind === 'overdrive') {
          this.overdriveMs = 3600;
          this.score += 120;
          this.emit('power', Math.round(it.x * 30), Math.round(it.y * 30), 120, 'STARLIGHT OVERDRIVE!');
        } else if (this.invulnMs <= 0 && this.overdriveMs <= 0) {
          this.hull -= 1;
          this.invulnMs = 1400;
          this.streak = 1;
          this.emit('bad', Math.round(this.shipX * 30), Math.round(this.shipY * 30), 0, 'ASTEROID HIT!');
          if (this.hull <= 0) { this.end(); return; }
        }
      }
    }
    this.items = this.items.filter((i) => i.z < 12);
    while (this.items.length < 18) {
      const minZ = this.items.reduce((m, i) => Math.min(m, i.z), -20);
      this.spawnRow(minZ - 16);
    }
  }

  botNextAction(rng: () => number): [number, number?, number?] | null {
    const ahead = this.items.filter((i) => !i.hit && i.z < 0 && i.z > -26).sort((a, b) => b.z - a.z);
    const rock = ahead.find((i) => i.kind === 'asteroid' && Math.hypot(i.x - this.shipX, i.y - this.shipY) < 2.9 && i.z > -16);
    if (rock && this.ionCdMs <= 0) return [1, 0, 0];
    const good = ahead.find((i) => i.kind === 'quasar' || i.kind === 'gate' || i.kind === 'overdrive');
    if (good && rng() < 0.85) {
      const qx = Math.max(0, Math.min(200, Math.round(((good.x / (WARP_X - 0.8)) + 1) * 100)));
      const qy = Math.max(0, Math.min(200, Math.round(((WARP_MAX_Y - good.y) / (WARP_MAX_Y - WARP_MIN_Y)) * 200)));
      return [0, qx, qy];
    }
    return null;
  }

  summary(): Record<string, unknown> {
    return { gates: this.gates, rocksBlasted: this.rocksBlasted, hullLeft: this.hull, bestStreak: this.bestStreak };
  }
}

export const BRIGHT_STAR_CONSTELLATIONS = defineTickGame<TickConfigBase, BrightStarConstellationsSim>({
  meta: {
    id: 'bright-star-constellations',
    name: 'Bright Star Constellations',
    category: 'arcade',
    engineVersion: '1.0.0',
    description: '3D Hyperspace Starfighter: weave through Quasar Warp Gates, blast Rogue Asteroids with Twin Ion Cannons, and ignite Overdrive.',
    instructions: 'Pilot the 3D Starfighter in XY through Constellation Warp Gates! Click/Space fires Twin Ion Pulse shattering Asteroids ahead.',
    controls: 'Pointer / WASD to steer; Click / Space for Twin Ion Cannon.',
    displayOrder: 173,
    width: BRIGHT_W,
    height: BRIGHT_H,
    inputBounds: { aMax: 1, xMax: 200, yMax: 200 },
    activityWindowMs: 10000,
    session: { def: 180, min: 180, max: 180 },
    maxInputsPerSecond: 18,
    scorePercent: 65,
    targetScoreByFee: [91134, 93711, 95880, 98157],
    params: {},
  },
  create: (seed, cfg) => new BrightStarConstellationsSim(seed, cfg),
  bot: (sim, rng) => (sim.elapsedMs % 150 === 0 ? sim.botNextAction(rng) : null),
});
