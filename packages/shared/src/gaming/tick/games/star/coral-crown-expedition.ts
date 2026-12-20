import { createSeededRng } from '../../../rng.js';
import { defineTickGame, TickSimBase, type TickConfigBase } from '../../tick-core.js';

export const CORAL_W = 960;
export const CORAL_H = 560;
const TRENCH_X = 8.4;
const TRENCH_MIN_Y = 1.6;
const TRENCH_MAX_Y = 11.4;

export interface ReefObj {
  id: number;
  kind: 'pearl' | 'crown' | 'ring' | 'mine' | 'pillar';
  x: number;
  y: number;
  z: number;
  hit: boolean;
}

export class CoralCrownExpeditionSim extends TickSimBase {
  private readonly rng: () => number;
  items: ReefObj[] = [];
  nextId = 1;

  subX = 0;
  subY = 6.2;
  targetX = 0;
  targetY = 6.2;
  vx = 0;
  vy = 0;

  speed = 23;
  hull = 3;
  sonarCdMs = 0;
  sonarFxMs = 0;
  turboMs = 0;
  invulnMs = 0;

  crowns = 0;
  pearls = 0;
  streak = 1;
  bestStreak = 1;

  constructor(seed: string, cfg: TickConfigBase) {
    super(cfg.sessionDurationSeconds);
    this.rng = createSeededRng(`${seed}:coral-crown:3d`);
    for (let z = -30; z >= -98; z -= 16) this.spawnRow(z);
  }

  private randRange(a: number, b: number): number {
    return a + this.rng() * (b - a);
  }

  private spawnRow(z: number): void {
    const cx = this.randRange(-5.4, 5.4);
    const cy = this.randRange(3.2, 9.6);
    this.items.push({ id: this.nextId++, kind: this.rng() < 0.3 ? 'crown' : 'pearl', x: cx, y: cy, z, hit: false });
    if (this.nextId % 3 === 0) {
      this.items.push({ id: this.nextId++, kind: 'ring', x: this.randRange(-4.5, 4.5), y: this.randRange(3.5, 9.5), z: z - 6, hit: false });
    }
    const mx = cx > 0 ? this.randRange(-6.8, -1.8) : this.randRange(1.8, 6.8);
    this.items.push({ id: this.nextId++, kind: this.rng() < 0.5 ? 'mine' : 'pillar', x: mx, y: this.randRange(3.0, 9.5), z: z - 3, hit: false });
  }

  /** a: 0=steerXY(x:0..200,y:0..200), 1=sonarPulse */
  input(a: number, x: number, y: number): void {
    if (this.over) return;
    if (a === 0) {
      this.targetX = ((Math.max(0, Math.min(200, x)) / 200) * 2 - 1) * (TRENCH_X - 0.8);
      this.targetY = TRENCH_MAX_Y - (Math.max(0, Math.min(200, y)) / 200) * (TRENCH_MAX_Y - TRENCH_MIN_Y);
    } else if (a === 1 && this.sonarCdMs <= 0) {
      this.sonarCdMs = 1500;
      this.sonarFxMs = 360;
      let cleared = 0;
      for (const it of this.items) {
        if (!it.hit && it.z < 1 && it.z > -26 && it.kind === 'mine') {
          it.hit = true;
          cleared += 1;
          this.score += 65;
        }
      }
      this.emit('power', Math.round(this.subX * 30), Math.round(this.subY * 30), cleared * 25, cleared > 0 ? `SONAR BLAST x${cleared}!` : 'SONAR PING!');
    }
  }

  protected override update(ms: number): void {
    const dt = ms / 1000;
    const diff = Math.min(1, this.elapsedMs / this.limitMs);
    if (this.sonarCdMs > 0) this.sonarCdMs = Math.max(0, this.sonarCdMs - ms);
    if (this.sonarFxMs > 0) this.sonarFxMs = Math.max(0, this.sonarFxMs - ms);
    if (this.turboMs > 0) this.turboMs = Math.max(0, this.turboMs - ms);
    if (this.invulnMs > 0) this.invulnMs = Math.max(0, this.invulnMs - ms);

    this.speed = 23 + diff * 14 + (this.turboMs > 0 ? 10 : 0);
    this.vx += ((this.targetX - this.subX) * 16 - this.vx * 8) * dt;
    this.vy += ((this.targetY - this.subY) * 16 - this.vy * 8) * dt;
    this.subX = Math.max(-(TRENCH_X - 0.6), Math.min(TRENCH_X - 0.6, this.subX + this.vx * dt));
    this.subY = Math.max(TRENCH_MIN_Y, Math.min(TRENCH_MAX_Y, this.subY + this.vy * dt));

    const dz = this.speed * dt;
    this.score += Math.round(dz);

    for (const it of this.items) {
      it.z += dz;
      if (it.hit) continue;
      if (it.z >= -1.3 && it.z <= 1.3 && Math.hypot(it.x - this.subX, it.y - this.subY) < (it.kind === 'ring' ? 2.5 : 2.0)) {
        it.hit = true;
        if (it.kind === 'crown' || it.kind === 'pearl') {
          if (it.kind === 'crown') this.crowns += 1;
          else this.pearls += 1;
          this.streak = Math.min(6, this.streak + 1);
          this.bestStreak = Math.max(this.bestStreak, this.streak);
          const pts = (it.kind === 'crown' ? 160 : 80) * this.streak;
          this.score += pts;
          this.emit('score', Math.round(it.x * 30), Math.round(it.y * 30), pts, it.kind === 'crown' ? `CROWN +${pts}` : `PEARL +${pts}`);
        } else if (it.kind === 'ring') {
          this.turboMs = 3600;
          this.score += 110;
          this.emit('power', Math.round(it.x * 30), Math.round(it.y * 30), 110, 'HYDRO TURBO!');
        } else {
          if (this.invulnMs <= 0 && this.turboMs <= 0) {
            this.hull -= 1;
            this.invulnMs = 1400;
            this.streak = 1;
            this.emit('bad', Math.round(this.subX * 30), Math.round(this.subY * 30), 0, it.kind === 'mine' ? 'SEA MINE!' : 'CORAL SCRAPE!');
            if (this.hull <= 0) { this.end(); return; }
          }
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
    const ahead = this.items.filter((i) => !i.hit && i.z < 0 && i.z > -24).sort((a, b) => b.z - a.z);
    const mine = ahead.find((i) => i.kind === 'mine' && Math.hypot(i.x - this.subX, i.y - this.subY) < 2.8 && i.z > -12);
    if (mine && this.sonarCdMs <= 0) return [1, 0, 0];
    const good = ahead.find((i) => i.kind === 'crown' || i.kind === 'pearl' || i.kind === 'ring');
    if (good && rng() < 0.8) {
      const qx = Math.max(0, Math.min(200, Math.round(((good.x / (TRENCH_X - 0.8)) + 1) * 100)));
      const qy = Math.max(0, Math.min(200, Math.round(((TRENCH_MAX_Y - good.y) / (TRENCH_MAX_Y - TRENCH_MIN_Y)) * 200)));
      return [0, qx, qy];
    }
    return null;
  }

  summary(): Record<string, unknown> {
    return { crowns: this.crowns, pearls: this.pearls, hullLeft: this.hull, bestStreak: this.bestStreak };
  }
}

export const CORAL_CROWN_EXPEDITION = defineTickGame<TickConfigBase, CoralCrownExpeditionSim>({
  meta: {
    id: 'coral-crown-expedition',
    name: 'Coral Crown Expedition',
    category: 'arcade',
    engineVersion: '1.0.0',
    description: '3D Abyssal Bathysphere Dive: scoop sunken Royal Crowns & Pearls, blast mines with Sonar Shockwave, and ride Hydro-Turbo currents.',
    instructions: 'Pilot the 3D Sub in XY with pointer/WASD! Scoop Crowns & Pearls and Click/Space for Sonar Blast clearing Sea Mines.',
    controls: 'Pointer / WASD to pilot submarine; Click / Space for Sonar Mine-Blast.',
    displayOrder: 126,
    width: CORAL_W,
    height: CORAL_H,
    inputBounds: { aMax: 1, xMax: 200, yMax: 200 },
    activityWindowMs: 10000,
    session: { def: 180, min: 180, max: 180 },
    maxInputsPerSecond: 18,
    scorePercent: 82,
    targetScoreByFee: [87528, 92860, 95102, 98661],
    params: {},
  },
  create: (seed, cfg) => new CoralCrownExpeditionSim(seed, cfg),
  bot: (sim, rng) => (sim.elapsedMs % 160 === 0 ? sim.botNextAction(rng) : null),
});
