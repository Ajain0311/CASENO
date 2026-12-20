import { createSeededRng } from '../../../rng.js';
import { defineTickGame, TickSimBase, type TickConfigBase } from '../../tick-core.js';

export const ISLAND_W = 960;
export const ISLAND_H = 560;
const SEA_HALF = 7.4;

export interface IslandObj {
  id: number;
  kind: 'crate' | 'sandbar' | 'keg' | 'doubloon' | 'aegis';
  x: number;
  z: number;
  width: number;
  hit: boolean;
}

export class IslandCompassQuestSim extends TickSimBase {
  private readonly rng: () => number;
  objects: IslandObj[] = [];
  nextId = 1;

  shipX = 0;
  targetX = 0;
  shipVx = 0;
  shipY = 0;
  shipVy = 0;
  grounded = true;

  surging = false;
  surgeEnergy = 1000;
  tailwindMs = 0;
  invulnMs = 0;
  hulls = 3;

  speed = 22;
  spawnDist = 0;
  cratesBroken = 0;
  doubloons = 0;
  streak = 1;
  bestStreak = 1;

  constructor(seed: string, cfg: TickConfigBase) {
    super(cfg.sessionDurationSeconds);
    this.rng = createSeededRng(`${seed}:island-compass:3d`);
    for (let z = -34; z >= -96; z -= 16) this.spawnRow(z);
  }

  private randRange(a: number, b: number): number { return a + this.rng() * (b - a); }

  private spawnRow(z: number): void {
    const pat = Math.floor(this.rng() * 4);
    if (pat === 0) {
      const cx = this.randRange(-4.0, 4.0);
      this.objects.push({ id: this.nextId++, kind: 'crate', x: cx, z, width: 3.3, hit: false });
      this.objects.push({ id: this.nextId++, kind: 'doubloon', x: cx > 0 ? cx - 4.4 : cx + 4.4, z: z - 2, width: 2.0, hit: false });
    } else if (pat === 1) {
      const kx = this.randRange(-4.2, 4.2);
      this.objects.push({ id: this.nextId++, kind: 'keg', x: kx, z, width: 2.7, hit: false });
      if (this.nextId % 4 === 0) this.objects.push({ id: this.nextId++, kind: 'aegis', x: -kx * 0.7, z: z - 3, width: 2.0, hit: false });
    } else if (pat === 2) {
      const sx = this.randRange(-3.5, 3.5);
      this.objects.push({ id: this.nextId++, kind: 'sandbar', x: sx, z, width: 4.0, hit: false });
      this.objects.push({ id: this.nextId++, kind: 'doubloon', x: sx, z: z - 1, width: 2.2, hit: false });
    } else {
      this.objects.push({ id: this.nextId++, kind: 'crate', x: -3.4, z, width: 3.0, hit: false });
      this.objects.push({ id: this.nextId++, kind: 'crate', x: 3.4, z, width: 3.0, hit: false });
    }
  }

  /** a: 0=steerX(0..200), 1=waveLeap, 2=tailwindOn, 3=tailwindOff */
  input(a: number, x: number, _y: number): void {
    if (this.over) return;
    if (a === 0) this.targetX = ((Math.max(0, Math.min(200, x)) / 200) * 2 - 1) * (SEA_HALF - 0.8);
    else if (a === 1 && this.grounded) {
      this.grounded = false; this.shipVy = 13.6;
      this.emit('good', Math.round(this.shipX * 30), 220, 12, 'WAVE LEAP!');
    } else if (a === 2 && this.surgeEnergy > 90) this.surging = true;
    else if (a === 3) this.surging = false;
  }

  private damageShip(label: string): void {
    if (this.invulnMs > 0 || this.tailwindMs > 0) return;
    this.hulls -= 1; this.invulnMs = 1400; this.streak = 1;
    this.speed = Math.max(18, this.speed - 5);
    this.emit('bad', Math.round(this.shipX * 30), 260, 0, label);
    if (this.hulls <= 0) this.end();
  }

  protected override update(ms: number): void {
    const dt = ms / 1000;
    const diff = Math.min(1, this.elapsedMs / this.limitMs);
    if (this.invulnMs > 0) this.invulnMs = Math.max(0, this.invulnMs - ms);
    if (this.tailwindMs > 0) {
      this.tailwindMs = Math.max(0, this.tailwindMs - ms);
      this.surgeEnergy = 1000;
    } else if (this.surging) {
      this.surgeEnergy = Math.max(0, this.surgeEnergy - ms * 0.42);
      if (this.surgeEnergy <= 0) this.surging = false;
    } else {
      this.surgeEnergy = Math.min(1000, this.surgeEnergy + ms * 0.30);
    }

    const wantSpd = 22 + diff * 15 + (this.surging || this.tailwindMs > 0 ? 7 : 0);
    this.speed += (wantSpd - this.speed) * Math.min(1, dt * 4.5);
    this.shipVx += ((this.targetX - this.shipX) * 21 - this.shipVx * 9.0) * dt;
    this.shipX = Math.max(-(SEA_HALF - 0.7), Math.min(SEA_HALF - 0.7, this.shipX + this.shipVx * dt));

    if (!this.grounded) {
      this.shipY += this.shipVy * dt; this.shipVy -= 32 * dt;
      if (this.shipY <= 0) { this.shipY = 0; this.shipVy = 0; this.grounded = true; }
    }

    const dz = this.speed * dt;
    this.spawnDist += dz; this.score += Math.round(dz);
    while (this.spawnDist >= 15 - diff * 3) { this.spawnDist -= 15 - diff * 3; this.spawnRow(-96); }

    for (const o of this.objects) {
      o.z += dz;
      if (o.hit) continue;
      if (o.z >= -1.2 && o.z <= 1.2 && Math.abs(o.x - this.shipX) <= o.width * 0.5 + 0.7) {
        if (o.kind === 'doubloon') {
          o.hit = true; this.doubloons += 1;
          this.streak = Math.min(6, this.streak + 1); this.bestStreak = Math.max(this.bestStreak, this.streak);
          const pts = 75 * this.streak; this.score += pts;
          this.emit('score', Math.round(o.x * 30), 220, pts, `DOUBLOON +${pts}`);
        } else if (o.kind === 'aegis') {
          o.hit = true; this.tailwindMs = 4500; this.score += 120;
          this.emit('power', Math.round(o.x * 30), 220, 120, 'TAILWIND COMPASS!');
        } else if (o.kind === 'crate') {
          if (this.shipY > 2.3) continue;
          o.hit = true;
          if (this.surging || this.tailwindMs > 0) {
            this.cratesBroken += 1;
            this.streak = Math.min(6, this.streak + 1); this.bestStreak = Math.max(this.bestStreak, this.streak);
            const pts = 95 * this.streak; this.score += pts;
            this.emit('clear', Math.round(o.x * 30), 240, pts, `SMASH +${pts}`);
          } else this.damageShip('CARGO CRASH!');
        } else {
          if (this.shipY > 1.05) continue;
          o.hit = true;
          this.damageShip(o.kind === 'keg' ? 'POWDER KEG!' : 'CORAL SANDBAR!');
        }
      }
    }
    this.objects = this.objects.filter((o) => o.z < 12);
  }

  botNextAction(rng: () => number): [number, number?, number?] | null {
    const ahead = this.objects.filter((o) => !o.hit && o.z < -0.2 && o.z > -24).sort((a, b) => b.z - a.z);
    if (ahead.length === 0) return this.surging ? [3] : null;
    for (const o of ahead) {
      if ((o.kind === 'sandbar' || o.kind === 'keg') && o.z > -7.5 && Math.abs(o.x - this.shipX) < o.width * 0.5 + 0.65 && this.grounded) return [1];
      if (o.kind === 'crate' && o.z > -8.5 && Math.abs(o.x - this.shipX) < o.width * 0.5 + 0.65 && !this.surging && this.surgeEnergy > 140) return [2];
    }
    let bestX = this.shipX, bestScore = -1e9, wantSurge = false;
    for (let cx = -5.6; cx <= 5.6; cx += 0.7) {
      let sc = -Math.abs(cx - this.shipX) * 1.6, laneSurge = false;
      for (const o of ahead) {
        if (Math.abs(cx - o.x) <= o.width * 0.5 + 0.9) {
          const w = o.z > -10 ? 2.6 : 1.0;
          if (o.kind === 'doubloon' || o.kind === 'aegis') sc += 65 * w;
          else if (o.kind === 'crate' && this.surgeEnergy > 280) { sc += 65 * w; if (o.z > -12) laneSurge = true; }
          else sc -= 250 * w;
        }
      }
      if (sc > bestScore) { bestScore = sc; bestX = cx; wantSurge = laneSurge; }
    }
    if (rng() < 0.04) bestX = Math.max(-5.8, Math.min(5.8, bestX + (rng() - 0.5) * 2.5));
    const qx = Math.max(0, Math.min(200, Math.round(((bestX / (SEA_HALF - 0.8)) + 1) * 100)));
    if (wantSurge && !this.surging && this.surgeEnergy > 180) return [2];
    if (!wantSurge && this.surging) return [3];
    if (Math.abs(bestX - this.targetX) > 0.4) return [0, qx, 0];
    return null;
  }

  summary(): Record<string, unknown> {
    return { cratesBroken: this.cratesBroken, doubloons: this.doubloons, hullsLeft: this.hulls, bestStreak: this.bestStreak };
  }
}

export const ISLAND_COMPASS_QUEST = defineTickGame<TickConfigBase, IslandCompassQuestSim>({
  meta: {
    id: 'island-compass-quest',
    name: 'Island Compass Quest',
    category: 'racing',
    engineVersion: '1.0.0',
    description: '3D Caribbean Brigantine Slalom: shatter floating Supply Crates with Tailwind Surge, leap Sandbars, and claim Doubloons.',
    instructions: 'Helm Sloop down the turquoise channel! Hold Space/touch for Tailwind Surge smashing Crates; W/Up leaps Powder Kegs & Sandbars.',
    controls: 'Pointer or A/D to steer; W/Up to Wave Leap; Space/Hold for Tailwind Surge.',
    displayOrder: 147,
    width: ISLAND_W,
    height: ISLAND_H,
    inputBounds: { aMax: 3, xMax: 200, yMax: 0 },
    activityWindowMs: 10000,
    session: { def: 180, min: 180, max: 180 },
    maxInputsPerSecond: 18,
    targetScoreByFee: [83269, 85993, 88500, 96468],
    params: {},
  },
  create: (seed, cfg) => new IslandCompassQuestSim(seed, cfg),
  bot: (sim, rng) => (sim.elapsedMs % 150 === 0 ? sim.botNextAction(rng) : null),
});
