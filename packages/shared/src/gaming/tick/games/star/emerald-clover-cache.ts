import { createSeededRng } from '../../../rng.js';
import { defineTickGame, TickSimBase, type TickConfigBase } from '../../tick-core.js';

export const EMERALD_W = 960;
export const EMERALD_H = 560;
const GLADE_HALF = 7.4;

export interface CloverObj {
  id: number;
  kind: 'rune' | 'ring' | 'thorn' | 'clover' | 'prism';
  x: number;
  z: number;
  width: number;
  hit: boolean;
}

export class EmeraldCloverCacheSim extends TickSimBase {
  private readonly rng: () => number;
  objects: CloverObj[] = [];
  nextId = 1;

  stagX = 0;
  targetX = 0;
  stagVx = 0;
  stagY = 0;
  stagVy = 0;
  grounded = true;

  surging = false;
  surgeEnergy = 1000;
  luckyMs = 0;
  invulnMs = 0;
  hearts = 3;

  speed = 22;
  spawnDist = 0;
  gatesSmashed = 0;
  clovers = 0;
  streak = 1;
  bestStreak = 1;

  constructor(seed: string, cfg: TickConfigBase) {
    super(cfg.sessionDurationSeconds);
    this.rng = createSeededRng(`${seed}:emerald-clover-cache:3d`);
    for (let z = -34; z >= -96; z -= 16) this.spawnRow(z);
  }

  private randRange(a: number, b: number): number { return a + this.rng() * (b - a); }

  private spawnRow(z: number): void {
    const pat = Math.floor(this.rng() * 4);
    if (pat === 0) {
      const rx = this.randRange(-4.0, 4.0);
      this.objects.push({ id: this.nextId++, kind: 'rune', x: rx, z, width: 3.3, hit: false });
      this.objects.push({ id: this.nextId++, kind: 'clover', x: rx > 0 ? rx - 4.4 : rx + 4.4, z: z - 2, width: 2.0, hit: false });
    } else if (pat === 1) {
      const tx = this.randRange(-4.2, 4.2);
      this.objects.push({ id: this.nextId++, kind: 'thorn', x: tx, z, width: 2.7, hit: false });
      if (this.nextId % 4 === 0) this.objects.push({ id: this.nextId++, kind: 'prism', x: -tx * 0.7, z: z - 3, width: 2.0, hit: false });
    } else if (pat === 2) {
      const gx = this.randRange(-3.6, 3.6);
      this.objects.push({ id: this.nextId++, kind: 'ring', x: gx, z, width: 3.6, hit: false });
      this.objects.push({ id: this.nextId++, kind: 'clover', x: gx, z, width: 2.1, hit: false });
    } else {
      const c = this.randRange(-4.0, 4.0);
      this.objects.push({ id: this.nextId++, kind: 'clover', x: c, z, width: 2.2, hit: false });
      this.objects.push({ id: this.nextId++, kind: 'rune', x: c > 0 ? -3.4 : 3.4, z: z - 2, width: 3.0, hit: false });
    }
  }

  /** a: 0=steer(x:0..200), 1=leap, 2=startSurge, 3=stopSurge */
  input(a: number, x: number, _y: number): void {
    if (this.over) return;
    if (a === 0) {
      this.targetX = ((x - 100) / 100) * (GLADE_HALF - 0.8);
    } else if (a === 1 && this.grounded) {
      this.stagVy = 13.5; this.grounded = false;
      this.emit('hit', Math.round(this.stagX * 30), 280, 0, 'ANTLER VAULT!');
    } else if (a === 2 && this.surgeEnergy > 110) {
      this.surging = true;
    } else if (a === 3) {
      this.surging = false;
    }
  }

  private damageStag(label: string): void {
    if (this.invulnMs > 0 || this.luckyMs > 0) return;
    this.hearts -= 1; this.invulnMs = 1500; this.streak = 1;
    this.emit('bad', Math.round(this.stagX * 30), 260, 0, label);
    if (this.hearts <= 0) this.end();
  }

  protected override update(ms: number): void {
    const dt = ms / 1000;
    const diff = Math.min(1, this.elapsedMs / this.limitMs);
    if (this.invulnMs > 0) this.invulnMs = Math.max(0, this.invulnMs - ms);
    if (this.luckyMs > 0) {
      this.luckyMs = Math.max(0, this.luckyMs - ms);
      this.surgeEnergy = 1000;
    } else if (this.surging) {
      this.surgeEnergy = Math.max(0, this.surgeEnergy - ms * 0.42);
      if (this.surgeEnergy <= 0) this.surging = false;
    } else {
      this.surgeEnergy = Math.min(1000, this.surgeEnergy + ms * 0.30);
    }

    const wantSpd = 22 + diff * 16 + (this.surging || this.luckyMs > 0 ? 7 : 0);
    this.speed += (wantSpd - this.speed) * Math.min(1, dt * 4.5);
    this.stagVx += ((this.targetX - this.stagX) * 21 - this.stagVx * 9.0) * dt;
    this.stagX = Math.max(-(GLADE_HALF - 0.7), Math.min(GLADE_HALF - 0.7, this.stagX + this.stagVx * dt));

    if (!this.grounded) {
      this.stagY += this.stagVy * dt; this.stagVy -= 32 * dt;
      if (this.stagY <= 0) { this.stagY = 0; this.stagVy = 0; this.grounded = true; }
    }

    const dz = this.speed * dt;
    this.spawnDist += dz; this.score += Math.round(dz);
    while (this.spawnDist >= 15 - diff * 3) { this.spawnDist -= 15 - diff * 3; this.spawnRow(-96); }

    for (const o of this.objects) {
      o.z += dz;
      if (o.hit) continue;
      if (o.z >= -1.2 && o.z <= 1.2 && Math.abs(o.x - this.stagX) <= o.width * 0.5 + 0.7) {
        if (o.kind === 'clover') {
          o.hit = true; this.clovers += 1;
          this.streak = Math.min(6, this.streak + 1); this.bestStreak = Math.max(this.bestStreak, this.streak);
          const pts = 75 * this.streak; this.score += pts;
          this.emit('score', Math.round(o.x * 30), 220, pts, `CLOVER +${pts}`);
        } else if (o.kind === 'prism') {
          o.hit = true; this.luckyMs = 4500; this.score += 120;
          this.emit('power', Math.round(o.x * 30), 220, 120, 'LUCKY SURGE!');
        } else if (o.kind === 'rune') {
          if (this.stagY > 2.3) continue;
          o.hit = true;
          if (this.surging || this.luckyMs > 0) {
            this.gatesSmashed += 1;
            this.streak = Math.min(6, this.streak + 1); this.bestStreak = Math.max(this.bestStreak, this.streak);
            const pts = 95 * this.streak; this.score += pts;
            this.emit('clear', Math.round(o.x * 30), 240, pts, `SHATTER +${pts}`);
          } else this.damageStag('RUNE GATE!');
        } else {
          if (this.stagY > 1.05) continue;
          o.hit = true;
          this.damageStag(o.kind === 'thorn' ? 'THORN BRIAR!' : 'FAIRY RING!');
        }
      }
    }
    this.objects = this.objects.filter((o) => o.z < 12);
  }

  botNextAction(rng: () => number): [number, number?, number?] | null {
    const ahead = this.objects.filter((o) => !o.hit && o.z < -0.2 && o.z > -24).sort((a, b) => b.z - a.z);
    if (ahead.length === 0) return this.surging ? [3] : null;
    for (const o of ahead) {
      if ((o.kind === 'ring' || o.kind === 'thorn') && o.z > -7.5 && Math.abs(o.x - this.stagX) < o.width * 0.5 + 0.65 && this.grounded) return [1];
      if (o.kind === 'rune' && o.z > -8.5 && Math.abs(o.x - this.stagX) < o.width * 0.5 + 0.65 && !this.surging && this.surgeEnergy > 140) return [2];
    }
    let bestX = this.stagX, bestScore = -1e9, wantSurge = false;
    for (let cx = -5.6; cx <= 5.6; cx += 0.7) {
      let sc = -Math.abs(cx - this.stagX) * 1.6, laneSurge = false;
      for (const o of ahead) {
        if (Math.abs(cx - o.x) <= o.width * 0.5 + 0.9) {
          const w = o.z > -10 ? 2.6 : 1.0;
          if (o.kind === 'clover' || o.kind === 'prism') sc += 65 * w;
          else if (o.kind === 'rune' && this.surgeEnergy > 280) { sc += 65 * w; if (o.z > -12) laneSurge = true; }
          else sc -= 250 * w;
        }
      }
      if (sc > bestScore) { bestScore = sc; bestX = cx; wantSurge = laneSurge; }
    }
    if (rng() < 0.04) bestX = Math.max(-5.8, Math.min(5.8, bestX + (rng() - 0.5) * 2.5));
    const qx = Math.max(0, Math.min(200, Math.round(((bestX / (GLADE_HALF - 0.8)) + 1) * 100)));
    if (wantSurge && !this.surging && this.surgeEnergy > 180) return [2];
    if (!wantSurge && this.surging && ahead.every((o) => o.kind !== 'rune' || Math.abs(bestX - o.x) > o.width * 0.5 + 1.0)) return [3];
    if (Math.abs(bestX - this.stagX) > 0.3) return [0, qx, 0];
    return null;
  }

  summary(): Record<string, unknown> {
    return { gatesSmashed: this.gatesSmashed, clovers: this.clovers, heartsLeft: this.hearts, bestStreak: this.bestStreak };
  }
}

export const EMERALD_CLOVER_CACHE = defineTickGame<TickConfigBase, EmeraldCloverCacheSim>({
  meta: {
    id: 'emerald-clover-cache',
    name: 'Emerald Clover Cache',
    category: 'racing',
    engineVersion: '1.0.0',
    description: '3D Enchanted Glade Runner: smash Rune Gates with Clover Surge, leap Fairy Rings & harvest 4-Leaf Clovers.',
    instructions: 'Carve the emerald glade! Hold Space/touch for Clover Surge smashing Gates; W/Up leaps Fairy Rings & Thorns.',
    controls: 'Pointer or A/D to steer; W/Up to Antler Vault; Space/Hold for Clover Surge.',
    displayOrder: 177,
    width: EMERALD_W,
    height: EMERALD_H,
    inputBounds: { aMax: 3, xMax: 200, yMax: 0 },
    activityWindowMs: 10000,
    session: { def: 180, min: 180, max: 180 },
    maxInputsPerSecond: 18,
    targetScoreByFee: [85295, 87113, 90495, 97709],
    params: {},
  },
  create: (seed, cfg) => new EmeraldCloverCacheSim(seed, cfg),
  bot: (sim, rng) => (sim.elapsedMs % 150 === 0 ? sim.botNextAction(rng) : null),
});
