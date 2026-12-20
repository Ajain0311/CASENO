import { createSeededRng } from '../../../rng.js';
import { defineTickGame, TickSimBase, type TickConfigBase } from '../../tick-core.js';

export const WYRM3D_W = 960;
export const WYRM3D_H = 560;
const CAVE_HALF = 7.4;

export interface WyrmObj {
  id: number;
  kind: 'obsidian' | 'lava' | 'stalag' | 'hoard' | 'crown';
  x: number;
  z: number;
  width: number;
  hit: boolean;
}

export class GoldenWyrmQuestSim extends TickSimBase {
  private readonly rng: () => number;
  objects: WyrmObj[] = [];
  nextId = 1;

  wyrmX = 0;
  targetX = 0;
  wyrmVx = 0;
  wyrmY = 0;
  wyrmVy = 0;
  grounded = true;

  breathing = false;
  breathEnergy = 1000;
  feverMs = 0;
  invulnMs = 0;
  scales = 3;

  speed = 22;
  spawnDist = 0;
  gatesMelted = 0;
  hoards = 0;
  streak = 1;
  bestStreak = 1;

  constructor(seed: string, cfg: TickConfigBase) {
    super(cfg.sessionDurationSeconds);
    this.rng = createSeededRng(`${seed}:golden-wyrm:3d`);
    for (let z = -34; z >= -96; z -= 16) this.spawnRow(z);
  }

  private randRange(a: number, b: number): number { return a + this.rng() * (b - a); }

  private spawnRow(z: number): void {
    const pat = Math.floor(this.rng() * 4);
    if (pat === 0) {
      const gx = this.randRange(-4.0, 4.0);
      this.objects.push({ id: this.nextId++, kind: 'obsidian', x: gx, z, width: 3.3, hit: false });
      this.objects.push({ id: this.nextId++, kind: 'hoard', x: gx > 0 ? gx - 4.4 : gx + 4.4, z: z - 2, width: 2.0, hit: false });
    } else if (pat === 1) {
      const sx = this.randRange(-4.2, 4.2);
      this.objects.push({ id: this.nextId++, kind: 'stalag', x: sx, z, width: 2.7, hit: false });
      if (this.nextId % 4 === 0) this.objects.push({ id: this.nextId++, kind: 'crown', x: -sx * 0.7, z: z - 3, width: 2.0, hit: false });
    } else if (pat === 2) {
      const lx = this.randRange(-3.6, 3.6);
      this.objects.push({ id: this.nextId++, kind: 'lava', x: lx, z, width: 3.6, hit: false });
      this.objects.push({ id: this.nextId++, kind: 'hoard', x: lx, z, width: 2.1, hit: false });
    } else {
      const g = this.randRange(-4.0, 4.0);
      this.objects.push({ id: this.nextId++, kind: 'hoard', x: g, z, width: 2.2, hit: false });
      this.objects.push({ id: this.nextId++, kind: 'obsidian', x: g > 0 ? -3.4 : 3.4, z: z - 2, width: 3.0, hit: false });
    }
  }

  /** a: 0=steer(x:0..200), 1=climb, 2=startWyrmfire, 3=stopWyrmfire */
  input(a: number, x: number, _y: number): void {
    if (this.over) return;
    if (a === 0) {
      this.targetX = ((x - 100) / 100) * (CAVE_HALF - 0.8);
    } else if (a === 1 && this.grounded) {
      this.wyrmVy = 13.5; this.grounded = false;
      this.emit('hit', Math.round(this.wyrmX * 30), 280, 0, 'SOAR!');
    } else if (a === 2 && this.breathEnergy > 110) {
      this.breathing = true;
    } else if (a === 3) {
      this.breathing = false;
    }
  }

  private damageWyrm(label: string): void {
    if (this.invulnMs > 0 || this.feverMs > 0) return;
    this.scales -= 1; this.invulnMs = 1500; this.streak = 1;
    this.emit('bad', Math.round(this.wyrmX * 30), 260, 0, label);
    if (this.scales <= 0) this.end();
  }

  protected override update(ms: number): void {
    const dt = ms / 1000;
    const diff = Math.min(1, this.elapsedMs / this.limitMs);
    if (this.invulnMs > 0) this.invulnMs = Math.max(0, this.invulnMs - ms);
    if (this.feverMs > 0) {
      this.feverMs = Math.max(0, this.feverMs - ms);
      this.breathEnergy = 1000;
    } else if (this.breathing) {
      this.breathEnergy = Math.max(0, this.breathEnergy - ms * 0.42);
      if (this.breathEnergy <= 0) this.breathing = false;
    } else {
      this.breathEnergy = Math.min(1000, this.breathEnergy + ms * 0.30);
    }

    const wantSpd = 22 + diff * 16 + (this.breathing || this.feverMs > 0 ? 7 : 0);
    this.speed += (wantSpd - this.speed) * Math.min(1, dt * 4.5);
    this.wyrmVx += ((this.targetX - this.wyrmX) * 21 - this.wyrmVx * 9.0) * dt;
    this.wyrmX = Math.max(-(CAVE_HALF - 0.7), Math.min(CAVE_HALF - 0.7, this.wyrmX + this.wyrmVx * dt));

    if (!this.grounded) {
      this.wyrmY += this.wyrmVy * dt; this.wyrmVy -= 32 * dt;
      if (this.wyrmY <= 0) { this.wyrmY = 0; this.wyrmVy = 0; this.grounded = true; }
    }

    const dz = this.speed * dt;
    this.spawnDist += dz; this.score += Math.round(dz);
    while (this.spawnDist >= 15 - diff * 3) { this.spawnDist -= 15 - diff * 3; this.spawnRow(-96); }

    for (const o of this.objects) {
      o.z += dz;
      if (o.hit) continue;
      if (o.z >= -1.2 && o.z <= 1.2 && Math.abs(o.x - this.wyrmX) <= o.width * 0.5 + 0.7) {
        if (o.kind === 'hoard') {
          o.hit = true; this.hoards += 1;
          this.streak = Math.min(6, this.streak + 1); this.bestStreak = Math.max(this.bestStreak, this.streak);
          const pts = 75 * this.streak; this.score += pts;
          this.emit('score', Math.round(o.x * 30), 220, pts, `HOARD +${pts}`);
        } else if (o.kind === 'crown') {
          o.hit = true; this.feverMs = 4500; this.score += 120;
          this.emit('power', Math.round(o.x * 30), 220, 120, 'WYRMFEVER!');
        } else if (o.kind === 'obsidian') {
          if (this.wyrmY > 2.3) continue;
          o.hit = true;
          if (this.breathing || this.feverMs > 0) {
            this.gatesMelted += 1;
            this.streak = Math.min(6, this.streak + 1); this.bestStreak = Math.max(this.bestStreak, this.streak);
            const pts = 95 * this.streak; this.score += pts;
            this.emit('clear', Math.round(o.x * 30), 240, pts, `MELT +${pts}`);
          } else this.damageWyrm('OBSIDIAN GATE!');
        } else {
          if (this.wyrmY > 1.05) continue;
          o.hit = true;
          this.damageWyrm(o.kind === 'stalag' ? 'CRYSTAL SPIRE!' : 'MAGMA FLOW!');
        }
      }
    }
    this.objects = this.objects.filter((o) => o.z < 12);
  }

  botNextAction(rng: () => number): [number, number?, number?] | null {
    const ahead = this.objects.filter((o) => !o.hit && o.z < -0.2 && o.z > -24).sort((a, b) => b.z - a.z);
    if (ahead.length === 0) return this.breathing ? [3] : null;
    for (const o of ahead) {
      if ((o.kind === 'lava' || o.kind === 'stalag') && o.z > -7.5 && Math.abs(o.x - this.wyrmX) < o.width * 0.5 + 0.65 && this.grounded) return [1];
      if (o.kind === 'obsidian' && o.z > -8.5 && Math.abs(o.x - this.wyrmX) < o.width * 0.5 + 0.65 && !this.breathing && this.breathEnergy > 140) return [2];
    }
    let bestX = this.wyrmX, bestScore = -1e9, wantFire = false;
    for (let cx = -5.6; cx <= 5.6; cx += 0.7) {
      let sc = -Math.abs(cx - this.wyrmX) * 1.6, laneFire = false;
      for (const o of ahead) {
        if (Math.abs(cx - o.x) <= o.width * 0.5 + 0.9) {
          const w = o.z > -10 ? 2.6 : 1.0;
          if (o.kind === 'hoard' || o.kind === 'crown') sc += 65 * w;
          else if (o.kind === 'obsidian' && this.breathEnergy > 280) { sc += 65 * w; if (o.z > -12) laneFire = true; }
          else sc -= 250 * w;
        }
      }
      if (sc > bestScore) { bestScore = sc; bestX = cx; wantFire = laneFire; }
    }
    if (rng() < 0.04) bestX = Math.max(-5.8, Math.min(5.8, bestX + (rng() - 0.5) * 2.5));
    const qx = Math.max(0, Math.min(200, Math.round(((bestX / (CAVE_HALF - 0.8)) + 1) * 100)));
    if (wantFire && !this.breathing && this.breathEnergy > 180) return [2];
    if (!wantFire && this.breathing && ahead.every((o) => o.kind !== 'obsidian' || Math.abs(bestX - o.x) > o.width * 0.5 + 1.0)) return [3];
    if (Math.abs(bestX - this.wyrmX) > 0.3) return [0, qx, 0];
    return null;
  }

  summary(): Record<string, unknown> {
    return { gatesMelted: this.gatesMelted, hoards: this.hoards, scalesLeft: this.scales, bestStreak: this.bestStreak };
  }
}

export const GOLDEN_WYRM_QUEST = defineTickGame<TickConfigBase, GoldenWyrmQuestSim>({
  meta: {
    id: 'golden-wyrm-quest',
    name: 'Golden Wyrm Quest',
    category: 'racing',
    engineVersion: '1.0.0',
    description: '3D Volcanic Dragonflight Cavern: melt Obsidian Gates with Wyrmfire, soar Magma Flows & scoop Gold Hoard Clusters.',
    instructions: 'Bank the Golden Wyrm down volcanic vaults! Hold Space/touch for Wyrmfire smashing Obsidian Gates; W/Up soars Lava.',
    controls: 'Pointer or A/D to steer; W/Up to Soar; Space/Hold for Wyrmfire.',
    displayOrder: 125,
    width: WYRM3D_W,
    height: WYRM3D_H,
    inputBounds: { aMax: 3, xMax: 200, yMax: 0 },
    activityWindowMs: 10000,
    session: { def: 180, min: 180, max: 180 },
    maxInputsPerSecond: 18,
    targetScoreByFee: [81296, 90958, 92889, 97693],
    params: {},
  },
  create: (seed, cfg) => new GoldenWyrmQuestSim(seed, cfg),
  bot: (sim, rng) => (sim.elapsedMs % 150 === 0 ? sim.botNextAction(rng) : null),
});
