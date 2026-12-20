import { createSeededRng } from '../../../rng.js';
import { defineTickGame, TickSimBase, type TickConfigBase } from '../../tick-core.js';

export const MUMMY_W = 960;
export const MUMMY_H = 560;
const TOMB_HALF = 7.4;

export interface TombObj {
  id: number;
  kind: 'tomb' | 'brazier' | 'pit' | 'ankh' | 'horus';
  x: number;
  z: number;
  width: number;
  hit: boolean;
}

export class MummyRelicVaultSim extends TickSimBase {
  private readonly rng: () => number;
  objects: TombObj[] = [];
  nextId = 1;

  chariotX = 0;
  targetX = 0;
  chariotVx = 0;
  chariotY = 0;
  chariotVy = 0;
  grounded = true;

  ramming = false;
  ramEnergy = 1000;
  solarMs = 0;
  invulnMs = 0;
  scarabs = 3;

  speed = 22;
  spawnDist = 0;
  tombsSmashed = 0;
  ankhs = 0;
  streak = 1;
  bestStreak = 1;

  constructor(seed: string, cfg: TickConfigBase) {
    super(cfg.sessionDurationSeconds);
    this.rng = createSeededRng(`${seed}:mummy-relic-vault:3d`);
    for (let z = -34; z >= -96; z -= 16) this.spawnRow(z);
  }

  private randRange(a: number, b: number): number { return a + this.rng() * (b - a); }

  private spawnRow(z: number): void {
    const pat = Math.floor(this.rng() * 4);
    if (pat === 0) {
      const tx = this.randRange(-4.0, 4.0);
      this.objects.push({ id: this.nextId++, kind: 'tomb', x: tx, z, width: 3.3, hit: false });
      this.objects.push({ id: this.nextId++, kind: 'ankh', x: tx > 0 ? tx - 4.4 : tx + 4.4, z: z - 2, width: 2.0, hit: false });
    } else if (pat === 1) {
      const bx = this.randRange(-4.2, 4.2);
      this.objects.push({ id: this.nextId++, kind: 'brazier', x: bx, z, width: 2.7, hit: false });
      if (this.nextId % 4 === 0) this.objects.push({ id: this.nextId++, kind: 'horus', x: -bx * 0.7, z: z - 3, width: 2.0, hit: false });
    } else if (pat === 2) {
      const px = this.randRange(-3.6, 3.6);
      this.objects.push({ id: this.nextId++, kind: 'pit', x: px, z, width: 3.6, hit: false });
      this.objects.push({ id: this.nextId++, kind: 'ankh', x: px, z, width: 2.1, hit: false });
    } else {
      const k = this.randRange(-4.0, 4.0);
      this.objects.push({ id: this.nextId++, kind: 'ankh', x: k, z, width: 2.2, hit: false });
      this.objects.push({ id: this.nextId++, kind: 'tomb', x: k > 0 ? -3.4 : 3.4, z: z - 2, width: 3.0, hit: false });
    }
  }

  /** a: 0=steer(x:0..200), 1=vault, 2=startRam, 3=stopRam */
  input(a: number, x: number, _y: number): void {
    if (this.over) return;
    if (a === 0) {
      this.targetX = ((x - 100) / 100) * (TOMB_HALF - 0.8);
    } else if (a === 1 && this.grounded) {
      this.chariotVy = 13.5; this.grounded = false;
      this.emit('hit', Math.round(this.chariotX * 30), 280, 0, 'SAND VAULT!');
    } else if (a === 2 && this.ramEnergy > 110) {
      this.ramming = true;
    } else if (a === 3) {
      this.ramming = false;
    }
  }

  private damageTomb(label: string): void {
    if (this.invulnMs > 0 || this.solarMs > 0) return;
    this.scarabs -= 1; this.invulnMs = 1500; this.streak = 1;
    this.emit('bad', Math.round(this.chariotX * 30), 260, 0, label);
    if (this.scarabs <= 0) this.end();
  }

  protected override update(ms: number): void {
    const dt = ms / 1000;
    const diff = Math.min(1, this.elapsedMs / this.limitMs);
    if (this.invulnMs > 0) this.invulnMs = Math.max(0, this.invulnMs - ms);
    if (this.solarMs > 0) {
      this.solarMs = Math.max(0, this.solarMs - ms);
      this.ramEnergy = 1000;
    } else if (this.ramming) {
      this.ramEnergy = Math.max(0, this.ramEnergy - ms * 0.42);
      if (this.ramEnergy <= 0) this.ramming = false;
    } else {
      this.ramEnergy = Math.min(1000, this.ramEnergy + ms * 0.30);
    }

    const wantSpd = 22 + diff * 16 + (this.ramming || this.solarMs > 0 ? 7 : 0);
    this.speed += (wantSpd - this.speed) * Math.min(1, dt * 4.5);
    this.chariotVx += ((this.targetX - this.chariotX) * 21 - this.chariotVx * 9.0) * dt;
    this.chariotX = Math.max(-(TOMB_HALF - 0.7), Math.min(TOMB_HALF - 0.7, this.chariotX + this.chariotVx * dt));

    if (!this.grounded) {
      this.chariotY += this.chariotVy * dt; this.chariotVy -= 32 * dt;
      if (this.chariotY <= 0) { this.chariotY = 0; this.chariotVy = 0; this.grounded = true; }
    }

    const dz = this.speed * dt;
    this.spawnDist += dz; this.score += Math.round(dz);
    while (this.spawnDist >= 15 - diff * 3) { this.spawnDist -= 15 - diff * 3; this.spawnRow(-96); }

    for (const o of this.objects) {
      o.z += dz;
      if (o.hit) continue;
      if (o.z >= -1.2 && o.z <= 1.2 && Math.abs(o.x - this.chariotX) <= o.width * 0.5 + 0.7) {
        if (o.kind === 'ankh') {
          o.hit = true; this.ankhs += 1;
          this.streak = Math.min(6, this.streak + 1); this.bestStreak = Math.max(this.bestStreak, this.streak);
          const pts = 75 * this.streak; this.score += pts;
          this.emit('score', Math.round(o.x * 30), 220, pts, `ANKH +${pts}`);
        } else if (o.kind === 'horus') {
          o.hit = true; this.solarMs = 4500; this.score += 120;
          this.emit('power', Math.round(o.x * 30), 220, 120, 'EYE OF HORUS!');
        } else if (o.kind === 'tomb') {
          if (this.chariotY > 2.3) continue;
          o.hit = true;
          if (this.ramming || this.solarMs > 0) {
            this.tombsSmashed += 1;
            this.streak = Math.min(6, this.streak + 1); this.bestStreak = Math.max(this.bestStreak, this.streak);
            const pts = 95 * this.streak; this.score += pts;
            this.emit('clear', Math.round(o.x * 30), 240, pts, `SMASH +${pts}`);
          } else this.damageTomb('SARCOPHAGUS!');
        } else {
          if (this.chariotY > 1.05) continue;
          o.hit = true;
          this.damageTomb(o.kind === 'brazier' ? 'FIRE BRAZIER!' : 'SCARAB PIT!');
        }
      }
    }
    this.objects = this.objects.filter((o) => o.z < 12);
  }

  botNextAction(rng: () => number): [number, number?, number?] | null {
    const ahead = this.objects.filter((o) => !o.hit && o.z < -0.2 && o.z > -24).sort((a, b) => b.z - a.z);
    if (ahead.length === 0) return this.ramming ? [3] : null;
    for (const o of ahead) {
      if ((o.kind === 'pit' || o.kind === 'brazier') && o.z > -7.5 && Math.abs(o.x - this.chariotX) < o.width * 0.5 + 0.65 && this.grounded) return [1];
      if (o.kind === 'tomb' && o.z > -8.5 && Math.abs(o.x - this.chariotX) < o.width * 0.5 + 0.65 && !this.ramming && this.ramEnergy > 140) return [2];
    }
    let bestX = this.chariotX, bestScore = -1e9, wantRam = false;
    for (let cx = -5.6; cx <= 5.6; cx += 0.7) {
      let sc = -Math.abs(cx - this.chariotX) * 1.6, laneRam = false;
      for (const o of ahead) {
        if (Math.abs(cx - o.x) <= o.width * 0.5 + 0.9) {
          const w = o.z > -10 ? 2.6 : 1.0;
          if (o.kind === 'ankh' || o.kind === 'horus') sc += 65 * w;
          else if (o.kind === 'tomb' && this.ramEnergy > 280) { sc += 65 * w; if (o.z > -12) laneRam = true; }
          else sc -= 250 * w;
        }
      }
      if (sc > bestScore) { bestScore = sc; bestX = cx; wantRam = laneRam; }
    }
    if (rng() < 0.04) bestX = Math.max(-5.8, Math.min(5.8, bestX + (rng() - 0.5) * 2.5));
    const qx = Math.max(0, Math.min(200, Math.round(((bestX / (TOMB_HALF - 0.8)) + 1) * 100)));
    if (wantRam && !this.ramming && this.ramEnergy > 180) return [2];
    if (!wantRam && this.ramming && ahead.every((o) => o.kind !== 'tomb' || Math.abs(bestX - o.x) > o.width * 0.5 + 1.0)) return [3];
    if (Math.abs(bestX - this.chariotX) > 0.3) return [0, qx, 0];
    return null;
  }

  summary(): Record<string, unknown> {
    return { tombsSmashed: this.tombsSmashed, ankhs: this.ankhs, scarabsLeft: this.scarabs, bestStreak: this.bestStreak };
  }
}

export const MUMMY_RELIC_VAULT = defineTickGame<TickConfigBase, MummyRelicVaultSim>({
  meta: {
    id: 'mummy-relic-vault',
    name: 'Mummy Relic Vault',
    category: 'racing',
    engineVersion: '1.0.0',
    description: '3D Pyramid Sepulchre Escape: smash Sealed Tombs with Ankh Ram, vault Fire Braziers & collect Golden Ankhs.',
    instructions: 'Steer down the tomb corridor! Hold Space/touch for Ankh Ram; W/Up leaps Braziers & Scarab Pits.',
    controls: 'Pointer or A/D to steer; W/Up to Sand Vault; Space/Hold for Ankh Ram.',
    displayOrder: 104,
    width: MUMMY_W,
    height: MUMMY_H,
    inputBounds: { aMax: 3, xMax: 200, yMax: 0 },
    activityWindowMs: 10000,
    session: { def: 180, min: 180, max: 180 },
    maxInputsPerSecond: 18,
    scorePercent: 99,
    targetScoreByFee: [82773, 86564, 91398, 98070],
    params: {},
  },
  create: (seed, cfg) => new MummyRelicVaultSim(seed, cfg),
  bot: (sim, rng) => (sim.elapsedMs % 150 === 0 ? sim.botNextAction(rng) : null),
});
