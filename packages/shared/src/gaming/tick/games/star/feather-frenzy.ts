import { createSeededRng } from '../../../rng.js';
import { defineTickGame, TickSimBase, type TickConfigBase } from '../../tick-core.js';

export const FEATHER_W = 960;
export const FEATHER_H = 560;
const X_BOUND = 9.0;
const Y_MIN = 1.6;
const Y_MAX = 12.0;

export class FeatherFrenzySim extends TickSimBase {
  private readonly rng: () => number;
  items: Array<{ id: number; kind: 'balloon' | 'spark' | 'hoop' | 'windmill'; x: number; y: number; z: number; hit: boolean }> = [];
  nextId = 1;

  birdX = 0;
  birdY = 6.5;
  targetX = 0;
  targetY = 6.5;
  vx = 0;
  vy = 0;

  speed = 24;
  armor = 3;
  swoopMs = 0;
  swoopCdMs = 0;
  invulnMs = 0;

  popped = 0;
  hoops = 0;
  streak = 1;
  bestStreak = 1;

  constructor(seed: string, cfg: TickConfigBase) {
    super(cfg.sessionDurationSeconds);
    this.rng = createSeededRng(`${seed}:feather-frenzy:3d`);
    for (let z = -28; z >= -98; z -= 17) this.spawnCluster(z);
  }

  private randRange(a: number, b: number): number {
    return a + this.rng() * (b - a);
  }

  private spawnCluster(z: number): void {
    const cx = this.randRange(-5.8, 5.8);
    const cy = this.randRange(3.2, 10.2);
    // Spark piñata balloon surrounded by 2 cluster balloons + hoop!
    this.items.push({ id: this.nextId++, kind: 'spark', x: cx, y: cy, z, hit: false });
    this.items.push({ id: this.nextId++, kind: 'balloon', x: cx - 1.5, y: cy + 0.9, z: z - 0.5, hit: false });
    this.items.push({ id: this.nextId++, kind: 'balloon', x: cx + 1.5, y: cy - 0.9, z: z - 0.5, hit: false });
    if (this.nextId % 2 === 0) {
      this.items.push({ id: this.nextId++, kind: 'hoop', x: this.randRange(-5, 5), y: this.randRange(3.5, 9.5), z: z - 8, hit: false });
    }
    const wx = cx > 0 ? this.randRange(-7.2, -2.5) : this.randRange(2.5, 7.2);
    this.items.push({ id: this.nextId++, kind: 'windmill', x: wx, y: this.randRange(3.5, 9.0), z: z - 4, hit: false });
  }

  /** a: 0=steer(x:0..200, y:0..200), 1=swoopBurst */
  input(a: number, x: number, y: number): void {
    if (this.over) return;
    if (a === 0) {
      this.targetX = ((Math.max(0, Math.min(200, x)) / 200) * 2 - 1) * (X_BOUND - 0.8);
      this.targetY = Y_MAX - (Math.max(0, Math.min(200, y)) / 200) * (Y_MAX - Y_MIN);
    } else if (a === 1 && this.swoopCdMs <= 0) {
      this.swoopMs = 480;
      this.swoopCdMs = 1400;
      this.invulnMs = Math.max(this.invulnMs, 500);
      this.emit('power', Math.round(this.birdX * 30), Math.round(this.birdY * 30), 25, 'FIESTA SWOOP!');
    }
  }

  protected override update(ms: number): void {
    const dt = ms / 1000;
    const diff = Math.min(1, this.elapsedMs / this.limitMs);
    if (this.swoopMs > 0) this.swoopMs = Math.max(0, this.swoopMs - ms);
    if (this.swoopCdMs > 0) this.swoopCdMs = Math.max(0, this.swoopCdMs - ms);
    if (this.invulnMs > 0) this.invulnMs = Math.max(0, this.invulnMs - ms);

    this.speed = 24 + diff * 14 + (this.swoopMs > 0 ? 12 : 0);
    this.vx += ((this.targetX - this.birdX) * 16 - this.vx * 8) * dt;
    this.vy += ((this.targetY - this.birdY) * 16 - this.vy * 8) * dt;
    this.birdX = Math.max(-(X_BOUND - 0.5), Math.min(X_BOUND - 0.5, this.birdX + this.vx * dt));
    this.birdY = Math.max(Y_MIN, Math.min(Y_MAX, this.birdY + this.vy * dt));

    const dz = this.speed * dt;
    this.score += Math.round(dz);

    for (const it of this.items) {
      it.z += dz;
      if (it.hit) continue;
      if (it.z >= -1.4 && it.z <= 1.4 && Math.hypot(it.x - this.birdX, it.y - this.birdY) < (it.kind === 'hoop' ? 2.6 : 2.1)) {
        it.hit = true;
        if (it.kind === 'spark') {
          let chain = 1;
          for (const other of this.items) {
            if (!other.hit && other.kind === 'balloon' && Math.hypot(other.x - it.x, other.y - it.y) < 4.5 && Math.abs(other.z - it.z) < 4) {
              other.hit = true;
              chain += 1;
            }
          }
          this.popped += chain;
          this.streak = Math.min(6, this.streak + 1);
          this.bestStreak = Math.max(this.bestStreak, this.streak);
          const pts = 70 * chain * this.streak;
          this.score += pts;
          this.emit('clear', Math.round(it.x * 30), Math.round(it.y * 30), pts, `PINATA x${chain}! +${pts}`);
        } else if (it.kind === 'balloon' || it.kind === 'hoop') {
          if (it.kind === 'hoop') this.hoops += 1; else this.popped += 1;
          this.streak = Math.min(6, this.streak + 1);
          this.bestStreak = Math.max(this.bestStreak, this.streak);
          const pts = (it.kind === 'hoop' ? 85 : 55) * this.streak;
          this.score += pts;
          this.emit('score', Math.round(it.x * 30), Math.round(it.y * 30), pts, `+${pts}`);
        } else if (it.kind === 'windmill') {
          if (this.invulnMs <= 0 && this.swoopMs <= 0) {
            this.armor -= 1;
            this.invulnMs = 1400;
            this.streak = 1;
            this.emit('bad', Math.round(it.x * 30), Math.round(it.y * 30), 0, 'WINDMILL HIT!');
            if (this.armor <= 0) this.end();
          }
        }
      }
    }

    const backZ = this.items.reduce((m, e) => Math.min(m, e.z), 0);
    if (backZ > -92) this.spawnCluster(backZ - 17);
    this.items = this.items.filter((e) => !e.hit && e.z < 10);
  }

  botNextAction(rng: () => number): [number, number?, number?] | null {
    const goal = this.items.filter((e) => !e.hit && e.kind !== 'windmill' && e.z < 0 && e.z > -22).sort((a, b) => b.z - a.z)[0];
    let gx = goal ? goal.x : 0, gy = goal ? goal.y : 6.5;
    if (rng() < 0.06) gx += (rng() - 0.5) * 3;
    const qx = Math.max(0, Math.min(200, Math.round(((gx / (X_BOUND - 0.8)) + 1) * 100)));
    const qy = Math.max(0, Math.min(200, Math.round(((Y_MAX - gy) / (Y_MAX - Y_MIN)) * 200)));
    return [0, qx, qy];
  }

  summary(): Record<string, unknown> {
    return { popped: this.popped, hoops: this.hoops, armorLeft: this.armor, bestStreak: this.bestStreak };
  }
}

export const FEATHER_FRENZY = defineTickGame<TickConfigBase, FeatherFrenzySim>({
  meta: {
    id: 'feather-frenzy',
    name: 'Feather Frenzy',
    category: 'racing',
    engineVersion: '1.0.0',
    description: '3D Fiesta Canopy Macaw flight: dive into Spark Piñatas to chain-pop entire balloon clusters, bank through Golden Hoops, and weave Windmills.',
    instructions: 'Steer Pluma freely in 3D sky space! Hit Spark Piñatas to chain-detonate balloon clusters, fly through Golden Hoops, and avoid Windmill blades.',
    controls: 'Move mouse/drag or WASD to soar; Click / Space for Fiesta Swoop Boost.',
    displayOrder: 167,
    width: FEATHER_W,
    height: FEATHER_H,
    inputBounds: { aMax: 1, xMax: 200, yMax: 200 },
    activityWindowMs: 10000,
    session: { def: 180, min: 180, max: 180 },
    maxInputsPerSecond: 18,
    scorePercent: 35,
    targetScoreByFee: [92839, 94832, 96664, 98026],
    params: {},
  },
  create: (seed, cfg) => new FeatherFrenzySim(seed, cfg),
  bot: (sim, rng) => (sim.elapsedMs % 150 === 0 ? sim.botNextAction(rng) : null),
});
