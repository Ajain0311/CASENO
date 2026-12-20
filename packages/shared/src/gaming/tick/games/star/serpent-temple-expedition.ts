import { createSeededRng } from '../../../rng.js';
import { defineTickGame, TickSimBase, type TickConfigBase } from '../../tick-core.js';

export const SERP3D_W = 960;
export const SERP3D_H = 560;
const CANYON_HALF = 7.4;

export interface ScarabObj {
  id: number;
  kind: 'seal' | 'magma' | 'saw' | 'ankh' | 'orb';
  x: number;
  z: number;
  width: number;
  hit: boolean;
}

export class SerpentTempleExpeditionSim extends TickSimBase {
  private readonly rng: () => number;
  objects: ScarabObj[] = [];
  nextId = 1;

  scarabX = 0;
  targetX = 0;
  scarabVx = 0;
  scarabY = 0;
  scarabVy = 0;
  grounded = true;

  dashing = false;
  dashEnergy = 1000;
  solarMs = 0;
  invulnMs = 0;
  shields = 3;

  speed = 22;
  spawnDist = 0;
  sealsSmashed = 0;
  ankhs = 0;
  streak = 1;
  bestStreak = 1;

  constructor(seed: string, cfg: TickConfigBase) {
    super(cfg.sessionDurationSeconds);
    this.rng = createSeededRng(`${seed}:serpent-temple-expedition:3d`);
    for (let z = -34; z >= -96; z -= 16) this.spawnRow(z);
  }

  private randRange(a: number, b: number): number { return a + this.rng() * (b - a); }

  private spawnRow(z: number): void {
    const pat = Math.floor(this.rng() * 4);
    if (pat === 0) {
      const sx = this.randRange(-4.0, 4.0);
      this.objects.push({ id: this.nextId++, kind: 'seal', x: sx, z, width: 3.3, hit: false });
      this.objects.push({ id: this.nextId++, kind: 'ankh', x: sx > 0 ? sx - 4.4 : sx + 4.4, z: z - 2, width: 2.0, hit: false });
    } else if (pat === 1) {
      const tx = this.randRange(-4.2, 4.2);
      this.objects.push({ id: this.nextId++, kind: 'saw', x: tx, z, width: 2.7, hit: false });
      if (this.nextId % 4 === 0) this.objects.push({ id: this.nextId++, kind: 'orb', x: -tx * 0.7, z: z - 3, width: 2.0, hit: false });
    } else if (pat === 2) {
      const mx = this.randRange(-3.6, 3.6);
      this.objects.push({ id: this.nextId++, kind: 'magma', x: mx, z, width: 3.6, hit: false });
      this.objects.push({ id: this.nextId++, kind: 'ankh', x: mx, z, width: 2.1, hit: false });
    } else {
      const g = this.randRange(-4.0, 4.0);
      this.objects.push({ id: this.nextId++, kind: 'ankh', x: g, z, width: 2.2, hit: false });
      this.objects.push({ id: this.nextId++, kind: 'seal', x: g > 0 ? -3.4 : 3.4, z: z - 2, width: 3.0, hit: false });
    }
  }

  /** a: 0=steer(x:0..200), 1=leap, 2=startDash, 3=stopDash */
  input(a: number, x: number, _y: number): void {
    if (this.over) return;
    if (a === 0) {
      this.targetX = ((x - 100) / 100) * (CANYON_HALF - 0.8);
    } else if (a === 1 && this.grounded) {
      this.scarabVy = 13.5; this.grounded = false;
      this.emit('hit', Math.round(this.scarabX * 30), 280, 0, 'WING VAULT!');
    } else if (a === 2 && this.dashEnergy > 110) {
      this.dashing = true;
    } else if (a === 3) {
      this.dashing = false;
    }
  }

  private damageScarab(label: string): void {
    if (this.invulnMs > 0 || this.solarMs > 0) return;
    this.shields -= 1; this.invulnMs = 1500; this.streak = 1;
    this.emit('bad', Math.round(this.scarabX * 30), 260, 0, label);
    if (this.shields <= 0) this.end();
  }

  protected override update(ms: number): void {
    const dt = ms / 1000;
    const diff = Math.min(1, this.elapsedMs / this.limitMs);
    if (this.invulnMs > 0) this.invulnMs = Math.max(0, this.invulnMs - ms);
    if (this.solarMs > 0) {
      this.solarMs = Math.max(0, this.solarMs - ms);
      this.dashEnergy = 1000;
    } else if (this.dashing) {
      this.dashEnergy = Math.max(0, this.dashEnergy - ms * 0.42);
      if (this.dashEnergy <= 0) this.dashing = false;
    } else {
      this.dashEnergy = Math.min(1000, this.dashEnergy + ms * 0.30);
    }

    const wantSpd = 22 + diff * 16 + (this.dashing || this.solarMs > 0 ? 7 : 0);
    this.speed += (wantSpd - this.speed) * Math.min(1, dt * 4.5);
    this.scarabVx += ((this.targetX - this.scarabX) * 21 - this.scarabVx * 9.0) * dt;
    this.scarabX = Math.max(-(CANYON_HALF - 0.7), Math.min(CANYON_HALF - 0.7, this.scarabX + this.scarabVx * dt));

    if (!this.grounded) {
      this.scarabY += this.scarabVy * dt; this.scarabVy -= 32 * dt;
      if (this.scarabY <= 0) { this.scarabY = 0; this.scarabVy = 0; this.grounded = true; }
    }

    const dz = this.speed * dt;
    this.spawnDist += dz; this.score += Math.round(dz);
    while (this.spawnDist >= 15 - diff * 3) { this.spawnDist -= 15 - diff * 3; this.spawnRow(-96); }

    for (const o of this.objects) {
      o.z += dz;
      if (o.hit) continue;
      if (o.z >= -1.2 && o.z <= 1.2 && Math.abs(o.x - this.scarabX) <= o.width * 0.5 + 0.7) {
        if (o.kind === 'ankh') {
          o.hit = true; this.ankhs += 1;
          this.streak = Math.min(6, this.streak + 1); this.bestStreak = Math.max(this.bestStreak, this.streak);
          const pts = 75 * this.streak; this.score += pts;
          this.emit('score', Math.round(o.x * 30), 220, pts, `ANKH +${pts}`);
        } else if (o.kind === 'orb') {
          o.hit = true; this.solarMs = 4500; this.score += 120;
          this.emit('power', Math.round(o.x * 30), 220, 120, 'SOLAR SCARAB!');
        } else if (o.kind === 'seal') {
          if (this.scarabY > 2.3) continue;
          o.hit = true;
          if (this.dashing || this.solarMs > 0) {
            this.sealsSmashed += 1;
            this.streak = Math.min(6, this.streak + 1); this.bestStreak = Math.max(this.bestStreak, this.streak);
            const pts = 95 * this.streak; this.score += pts;
            this.emit('clear', Math.round(o.x * 30), 240, pts, `SHATTER +${pts}`);
          } else this.damageScarab('SANDSTONE SEAL!');
        } else {
          if (this.scarabY > 1.05) continue;
          o.hit = true;
          this.damageScarab(o.kind === 'saw' ? 'SAW BLADE!' : 'MAGMA TRENCH!');
        }
      }
    }
    this.objects = this.objects.filter((o) => o.z < 12);
  }

  botNextAction(rng: () => number): [number, number?, number?] | null {
    const ahead = this.objects.filter((o) => !o.hit && o.z < -0.2 && o.z > -24).sort((a, b) => b.z - a.z);
    if (ahead.length === 0) return this.dashing ? [3] : null;
    for (const o of ahead) {
      if ((o.kind === 'magma' || o.kind === 'saw') && o.z > -7.5 && Math.abs(o.x - this.scarabX) < o.width * 0.5 + 0.65 && this.grounded) return [1];
      if (o.kind === 'seal' && o.z > -8.5 && Math.abs(o.x - this.scarabX) < o.width * 0.5 + 0.65 && !this.dashing && this.dashEnergy > 140) return [2];
    }
    let bestX = this.scarabX, bestScore = -1e9, wantDash = false;
    for (let cx = -5.6; cx <= 5.6; cx += 0.7) {
      let sc = -Math.abs(cx - this.scarabX) * 1.6, laneDash = false;
      for (const o of ahead) {
        if (Math.abs(cx - o.x) <= o.width * 0.5 + 0.9) {
          const w = o.z > -10 ? 2.6 : 1.0;
          if (o.kind === 'ankh' || o.kind === 'orb') sc += 65 * w;
          else if (o.kind === 'seal' && this.dashEnergy > 280) { sc += 65 * w; if (o.z > -12) laneDash = true; }
          else sc -= 250 * w;
        }
      }
      if (sc > bestScore) { bestScore = sc; bestX = cx; wantDash = laneDash; }
    }
    if (rng() < 0.04) bestX = Math.max(-5.8, Math.min(5.8, bestX + (rng() - 0.5) * 2.5));
    const qx = Math.max(0, Math.min(200, Math.round(((bestX / (CANYON_HALF - 0.8)) + 1) * 100)));
    if (wantDash && !this.dashing && this.dashEnergy > 180) return [2];
    if (!wantDash && this.dashing && ahead.every((o) => o.kind !== 'seal' || Math.abs(bestX - o.x) > o.width * 0.5 + 1.0)) return [3];
    if (Math.abs(bestX - this.scarabX) > 0.3) return [0, qx, 0];
    return null;
  }

  summary(): Record<string, unknown> {
    return { sealsSmashed: this.sealsSmashed, ankhs: this.ankhs, shieldsLeft: this.shields, bestStreak: this.bestStreak };
  }
}

export const SERPENT_TEMPLE_EXPEDITION = defineTickGame<TickConfigBase, SerpentTempleExpeditionSim>({
  meta: {
    id: 'serpent-temple-expedition',
    name: 'Serpent Temple Expedition',
    category: 'racing',
    engineVersion: '1.0.0',
    description: '3D Canyon Scarab Glider: smash Sandstone Seals with Solar Scarab Dash, vault Magma Trenches & collect Emerald Ankhs.',
    instructions: 'Steer down the desert canyon! Hold Space/touch for Solar Scarab Dash smashing Seals; W/Up leaps Saws & Magma.',
    controls: 'Pointer or A/D to steer; W/Up to Wing Vault; Space/Hold for Solar Dash.',
    displayOrder: 187,
    width: SERP3D_W,
    height: SERP3D_H,
    inputBounds: { aMax: 3, xMax: 200, yMax: 0 },
    activityWindowMs: 10000,
    session: { def: 180, min: 180, max: 180 },
    maxInputsPerSecond: 18,
    targetScoreByFee: [77205, 84038, 87199, 91759],
    params: {},
  },
  create: (seed, cfg) => new SerpentTempleExpeditionSim(seed, cfg),
  bot: (sim, rng) => (sim.elapsedMs % 150 === 0 ? sim.botNextAction(rng) : null),
});
