import { createSeededRng } from '../../../rng.js';
import { defineTickGame, TickSimBase, type TickConfigBase } from '../../tick-core.js';

export const RIVER_W = 960;
export const RIVER_H = 560;
const RIVER_HALF = 7.4;

export interface RiverObj {
  id: number;
  kind: 'trout' | 'salmon' | 'ring' | 'log' | 'shoal';
  x: number;
  z: number;
  width: number;
  hit: boolean;
}

export class RiverAnglerChallengeSim extends TickSimBase {
  private readonly rng: () => number;
  objects: RiverObj[] = [];
  nextId = 1;

  boatX = 0;
  targetX = 0;
  boatVx = 0;
  boatY = 0;
  boatVy = 0;
  grounded = true;

  castCdMs = 0;
  castFxMs = 0;
  frenzyMs = 0;
  invulnMs = 0;
  hearts = 3;

  speed = 22;
  spawnDist = 0;
  caught = 0;
  streak = 1;
  bestStreak = 1;

  constructor(seed: string, cfg: TickConfigBase) {
    super(cfg.sessionDurationSeconds);
    this.rng = createSeededRng(`${seed}:river-angler-challenge:3d`);
    for (let z = -34; z >= -96; z -= 16) this.spawnRow(z);
  }

  private randRange(a: number, b: number): number {
    return a + this.rng() * (b - a);
  }

  private spawnRow(z: number): void {
    const pat = Math.floor(this.rng() * 4);
    if (pat === 0) {
      const fx = this.randRange(-4.4, 4.4);
      this.objects.push({ id: this.nextId++, kind: this.rng() < 0.3 ? 'salmon' : 'trout', x: fx, z, width: 2.2, hit: false });
      this.objects.push({ id: this.nextId++, kind: 'shoal', x: fx > 0 ? fx - 4.6 : fx + 4.6, z: z - 2, width: 2.4, hit: false });
    } else if (pat === 1) {
      const lx = this.randRange(-3.5, 3.5);
      this.objects.push({ id: this.nextId++, kind: 'log', x: lx, z, width: 4.2, hit: false });
      this.objects.push({ id: this.nextId++, kind: 'trout', x: lx, z: z - 2, width: 2.2, hit: false });
    } else if (pat === 2) {
      const sx = this.randRange(-4.2, 4.2);
      this.objects.push({ id: this.nextId++, kind: 'ring', x: sx, z, width: 2.4, hit: false });
      this.objects.push({ id: this.nextId++, kind: 'shoal', x: -sx * 0.7, z: z - 3, width: 2.6, hit: false });
    } else {
      this.objects.push({ id: this.nextId++, kind: 'shoal', x: -3.8, z, width: 2.4, hit: false });
      this.objects.push({ id: this.nextId++, kind: 'trout', x: 0, z: z - 1, width: 2.4, hit: false });
      this.objects.push({ id: this.nextId++, kind: 'shoal', x: 3.8, z, width: 2.4, hit: false });
    }
  }

  /** a: 0=steerX(0..200), 1=jumpWake, 2=castSpinnerHook */
  input(a: number, x: number, _y: number): void {
    if (this.over) return;
    if (a === 0) {
      this.targetX = ((Math.max(0, Math.min(200, x)) / 200) * 2 - 1) * (RIVER_HALF - 0.8);
    } else if (a === 1 && this.grounded) {
      this.grounded = false;
      this.boatVy = 13.4;
      this.emit('good', Math.round(this.boatX * 30), 220, 12, 'WAKE JUMP!');
    } else if (a === 2 && this.castCdMs <= 0) {
      this.castCdMs = 1350;
      this.castFxMs = 340;
      let reeled = 0;
      for (const o of this.objects) {
        if (!o.hit && (o.kind === 'trout' || o.kind === 'salmon' || o.kind === 'ring') && o.z < 1 && o.z > -22 && Math.abs(o.x - this.boatX) < 3.6) {
          o.hit = true;
          reeled += 1;
          this.caught += 1;
          if (o.kind === 'ring') this.frenzyMs = 4500;
          this.streak = Math.min(6, this.streak + 1);
          this.bestStreak = Math.max(this.bestStreak, this.streak);
          const pts = (o.kind === 'salmon' ? 140 : 85) * this.streak;
          this.score += pts;
        }
      }
      this.emit('clear', Math.round(this.boatX * 30), 210, reeled * 35, reeled > 0 ? `CAST REEL x${reeled}!` : 'CAST LURE!');
    }
  }

  private damageHull(label: string): void {
    if (this.invulnMs > 0 || this.frenzyMs > 0) return;
    this.hearts -= 1;
    this.invulnMs = 1400;
    this.streak = 1;
    this.speed = Math.max(18, this.speed - 5);
    this.emit('bad', Math.round(this.boatX * 30), 260, 0, label);
    if (this.hearts <= 0) this.end();
  }

  protected override update(ms: number): void {
    const dt = ms / 1000;
    const diff = Math.min(1, this.elapsedMs / this.limitMs);
    if (this.castCdMs > 0) this.castCdMs = Math.max(0, this.castCdMs - ms);
    if (this.castFxMs > 0) this.castFxMs = Math.max(0, this.castFxMs - ms);
    if (this.frenzyMs > 0) this.frenzyMs = Math.max(0, this.frenzyMs - ms);
    if (this.invulnMs > 0) this.invulnMs = Math.max(0, this.invulnMs - ms);

    const wantSpd = 22 + diff * 15 + (this.frenzyMs > 0 ? 7 : 0);
    this.speed += (wantSpd - this.speed) * Math.min(1, dt * 4.5);
    this.boatVx += ((this.targetX - this.boatX) * 20 - this.boatVx * 8.5) * dt;
    this.boatX = Math.max(-(RIVER_HALF - 0.7), Math.min(RIVER_HALF - 0.7, this.boatX + this.boatVx * dt));

    if (!this.grounded) {
      this.boatY += this.boatVy * dt;
      this.boatVy -= 32 * dt;
      if (this.boatY <= 0) {
        this.boatY = 0;
        this.boatVy = 0;
        this.grounded = true;
      }
    }

    const dz = this.speed * dt;
    this.spawnDist += dz;
    this.score += Math.round(dz);
    while (this.spawnDist >= 15 - diff * 3) {
      this.spawnDist -= 15 - diff * 3;
      this.spawnRow(-96);
    }

    for (const o of this.objects) {
      o.z += dz;
      if (o.hit) continue;
      if (o.z >= -1.2 && o.z <= 1.2 && Math.abs(o.x - this.boatX) <= o.width * 0.5 + 0.7) {
        if (o.kind === 'trout' || o.kind === 'salmon') {
          o.hit = true;
          this.caught += 1;
          this.streak = Math.min(6, this.streak + 1);
          this.bestStreak = Math.max(this.bestStreak, this.streak);
          const pts = (o.kind === 'salmon' ? 140 : 80) * this.streak;
          this.score += pts;
          this.emit('score', Math.round(o.x * 30), 220, pts, o.kind === 'salmon' ? `KING SALMON +${pts}` : `TROUT +${pts}`);
        } else if (o.kind === 'ring') {
          o.hit = true;
          this.frenzyMs = 4500;
          this.score += 120;
          this.emit('power', Math.round(o.x * 30), 220, 120, 'GOLDEN LURE FRENZY!');
        } else if (o.kind === 'log') {
          if (this.boatY > 1.0) continue;
          o.hit = true;
          this.damageHull('DRIFTWOOD SNAG!');
        } else if (o.kind === 'shoal') {
          if (this.boatY > 1.2) continue;
          o.hit = true;
          this.damageHull('BOULDER SHOAL!');
        }
      }
    }
    this.objects = this.objects.filter((o) => o.z < 12);
  }

  botNextAction(rng: () => number): [number, number?, number?] | null {
    const ahead = this.objects.filter((o) => !o.hit && o.z < -0.2 && o.z > -22).sort((a, b) => b.z - a.z);
    if (ahead.length === 0) return null;

    for (const o of ahead) {
      if ((o.kind === 'log' || o.kind === 'shoal') && o.z > -7.5 && Math.abs(o.x - this.boatX) < o.width * 0.5 + 0.65 && this.grounded) {
        return [1];
      }
      if ((o.kind === 'salmon' || o.kind === 'ring') && o.z > -16 && Math.abs(o.x - this.boatX) < 3.2 && this.castCdMs <= 0) {
        return [2];
      }
    }

    let bestX = this.boatX, bestScore = -1e9;
    for (let cx = -5.6; cx <= 5.6; cx += 0.7) {
      let sc = -Math.abs(cx - this.boatX) * 1.5;
      for (const o of ahead) {
        if (Math.abs(cx - o.x) <= o.width * 0.5 + 0.9) {
          const w = o.z > -10 ? 2.6 : 1.0;
          if (o.kind === 'trout' || o.kind === 'salmon' || o.kind === 'ring') sc += 65 * w;
          else sc -= 240 * w;
        }
      }
      if (sc > bestScore) { bestScore = sc; bestX = cx; }
    }

    if (rng() < 0.05) bestX = Math.max(-5.8, Math.min(5.8, bestX + (rng() - 0.5) * 2.4));
    const qx = Math.max(0, Math.min(200, Math.round(((bestX / (RIVER_HALF - 0.8)) + 1) * 100)));
    if (Math.abs(bestX - this.targetX) > 0.4) return [0, qx, 0];
    return null;
  }

  summary(): Record<string, unknown> {
    return { caught: this.caught, heartsLeft: this.hearts, bestStreak: this.bestStreak };
  }
}

export const RIVER_ANGLER_CHALLENGE = defineTickGame<TickConfigBase, RiverAnglerChallengeSim>({
  meta: {
    id: 'river-angler-challenge',
    name: 'River Angler Challenge',
    category: 'racing',
    engineVersion: '1.0.0',
    description: '3D Canyon Rapid Skiff: cast forward spinner lures to reel jumping King Salmon & Trout, and leap drifting timber logs.',
    instructions: 'Steer continuously down the canyon river! Click/Space to Cast Spinner Hook ahead and W/Up to Jump over Driftwood Logs.',
    controls: 'Move pointer or A/D to steer; W/Up to Wake Jump; Click/Space to Cast Spinner Hook.',
    displayOrder: 110,
    width: RIVER_W,
    height: RIVER_H,
    inputBounds: { aMax: 2, xMax: 200, yMax: 0 },
    activityWindowMs: 10000,
    session: { def: 180, min: 180, max: 180 },
    maxInputsPerSecond: 18,
    scorePercent: 66,
    targetScoreByFee: [91724, 94349, 96062, 98847],
    params: {},
  },
  create: (seed, cfg) => new RiverAnglerChallengeSim(seed, cfg),
  bot: (sim, rng) => (sim.elapsedMs % 150 === 0 ? sim.botNextAction(rng) : null),
});
