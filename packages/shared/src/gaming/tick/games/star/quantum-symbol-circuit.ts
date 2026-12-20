import { createSeededRng } from '../../../rng.js';
import { defineTickGame, TickSimBase, type TickConfigBase } from '../../tick-core.js';

export const QSC_W = 960;
export const QSC_H = 560;
const BUS_HALF = 7.4;

export interface QuantumObj {
  id: number;
  kind: 'firewall' | 'arc' | 'glitch' | 'node' | 'core';
  x: number;
  z: number;
  width: number;
  hit: boolean;
}

export class QuantumSymbolCircuitSim extends TickSimBase {
  private readonly rng: () => number;
  objects: QuantumObj[] = [];
  nextId = 1;

  runnerX = 0;
  targetX = 0;
  runnerVx = 0;
  runnerY = 0;
  runnerVy = 0;
  grounded = true;

  dashing = false;
  dashEnergy = 1000;
  hyperMs = 0;
  invulnMs = 0;
  shields = 3;

  speed = 22;
  spawnDist = 0;
  firewallsBroken = 0;
  nodes = 0;
  streak = 1;
  bestStreak = 1;

  constructor(seed: string, cfg: TickConfigBase) {
    super(cfg.sessionDurationSeconds);
    this.rng = createSeededRng(`${seed}:quantum-symbol-circuit:3d`);
    for (let z = -34; z >= -96; z -= 16) this.spawnRow(z);
  }

  private randRange(a: number, b: number): number { return a + this.rng() * (b - a); }

  private spawnRow(z: number): void {
    const pat = Math.floor(this.rng() * 4);
    if (pat === 0) {
      const gx = this.randRange(-4.0, 4.0);
      this.objects.push({ id: this.nextId++, kind: 'firewall', x: gx, z, width: 3.3, hit: false });
      this.objects.push({ id: this.nextId++, kind: 'node', x: gx > 0 ? gx - 4.4 : gx + 4.4, z: z - 2, width: 2.0, hit: false });
    } else if (pat === 1) {
      const lx = this.randRange(-4.2, 4.2);
      this.objects.push({ id: this.nextId++, kind: 'glitch', x: lx, z, width: 2.7, hit: false });
      if (this.nextId % 4 === 0) this.objects.push({ id: this.nextId++, kind: 'core', x: -lx * 0.7, z: z - 3, width: 2.0, hit: false });
    } else if (pat === 2) {
      const ax = this.randRange(-3.6, 3.6);
      this.objects.push({ id: this.nextId++, kind: 'arc', x: ax, z, width: 3.6, hit: false });
      this.objects.push({ id: this.nextId++, kind: 'node', x: ax, z, width: 2.1, hit: false });
    } else {
      const j = this.randRange(-4.0, 4.0);
      this.objects.push({ id: this.nextId++, kind: 'node', x: j, z, width: 2.2, hit: false });
      this.objects.push({ id: this.nextId++, kind: 'firewall', x: j > 0 ? -3.4 : 3.4, z: z - 2, width: 3.0, hit: false });
    }
  }

  /** a: 0=steer(x:0..200), 1=leap, 2=startDash, 3=stopDash */
  input(a: number, x: number, _y: number): void {
    if (this.over) return;
    if (a === 0) {
      this.targetX = ((x - 100) / 100) * (BUS_HALF - 0.8);
    } else if (a === 1 && this.grounded) {
      this.runnerVy = 13.5; this.grounded = false;
      this.emit('hit', Math.round(this.runnerX * 30), 280, 0, 'BUS LEAP!');
    } else if (a === 2 && this.dashEnergy > 110) {
      this.dashing = true;
    } else if (a === 3) {
      this.dashing = false;
    }
  }

  private damageRunner(label: string): void {
    if (this.invulnMs > 0 || this.hyperMs > 0) return;
    this.shields -= 1; this.invulnMs = 1500; this.streak = 1;
    this.emit('bad', Math.round(this.runnerX * 30), 260, 0, label);
    if (this.shields <= 0) this.end();
  }

  protected override update(ms: number): void {
    const dt = ms / 1000;
    const diff = Math.min(1, this.elapsedMs / this.limitMs);
    if (this.invulnMs > 0) this.invulnMs = Math.max(0, this.invulnMs - ms);
    if (this.hyperMs > 0) {
      this.hyperMs = Math.max(0, this.hyperMs - ms);
      this.dashEnergy = 1000;
    } else if (this.dashing) {
      this.dashEnergy = Math.max(0, this.dashEnergy - ms * 0.42);
      if (this.dashEnergy <= 0) this.dashing = false;
    } else {
      this.dashEnergy = Math.min(1000, this.dashEnergy + ms * 0.30);
    }

    const wantSpd = 22 + diff * 16 + (this.dashing || this.hyperMs > 0 ? 7 : 0);
    this.speed += (wantSpd - this.speed) * Math.min(1, dt * 4.5);
    this.runnerVx += ((this.targetX - this.runnerX) * 21 - this.runnerVx * 9.0) * dt;
    this.runnerX = Math.max(-(BUS_HALF - 0.7), Math.min(BUS_HALF - 0.7, this.runnerX + this.runnerVx * dt));

    if (!this.grounded) {
      this.runnerY += this.runnerVy * dt; this.runnerVy -= 32 * dt;
      if (this.runnerY <= 0) { this.runnerY = 0; this.runnerVy = 0; this.grounded = true; }
    }

    const dz = this.speed * dt;
    this.spawnDist += dz; this.score += Math.round(dz);
    while (this.spawnDist >= 15 - diff * 3) { this.spawnDist -= 15 - diff * 3; this.spawnRow(-96); }

    for (const o of this.objects) {
      o.z += dz;
      if (o.hit) continue;
      if (o.z >= -1.2 && o.z <= 1.2 && Math.abs(o.x - this.runnerX) <= o.width * 0.5 + 0.7) {
        if (o.kind === 'node') {
          o.hit = true; this.nodes += 1;
          this.streak = Math.min(6, this.streak + 1); this.bestStreak = Math.max(this.bestStreak, this.streak);
          const pts = 75 * this.streak; this.score += pts;
          this.emit('score', Math.round(o.x * 30), 220, pts, `QUANTUM +${pts}`);
        } else if (o.kind === 'core') {
          o.hit = true; this.hyperMs = 4500; this.score += 120;
          this.emit('power', Math.round(o.x * 30), 220, 120, 'HYPER CLOCK!');
        } else if (o.kind === 'firewall') {
          if (this.runnerY > 2.3) continue;
          o.hit = true;
          if (this.dashing || this.hyperMs > 0) {
            this.firewallsBroken += 1;
            this.streak = Math.min(6, this.streak + 1); this.bestStreak = Math.max(this.bestStreak, this.streak);
            const pts = 95 * this.streak; this.score += pts;
            this.emit('clear', Math.round(o.x * 30), 240, pts, `BREACH +${pts}`);
          } else this.damageRunner('FIREWALL!');
        } else {
          if (this.runnerY > 1.05) continue;
          o.hit = true;
          this.damageRunner(o.kind === 'glitch' ? 'GLITCH TRAP!' : 'ARC CONDUIT!');
        }
      }
    }
    this.objects = this.objects.filter((o) => o.z < 12);
  }

  botNextAction(rng: () => number): [number, number?, number?] | null {
    const ahead = this.objects.filter((o) => !o.hit && o.z < -0.2 && o.z > -24).sort((a, b) => b.z - a.z);
    if (ahead.length === 0) return this.dashing ? [3] : null;
    for (const o of ahead) {
      if ((o.kind === 'arc' || o.kind === 'glitch') && o.z > -7.5 && Math.abs(o.x - this.runnerX) < o.width * 0.5 + 0.65 && this.grounded) return [1];
      if (o.kind === 'firewall' && o.z > -8.5 && Math.abs(o.x - this.runnerX) < o.width * 0.5 + 0.65 && !this.dashing && this.dashEnergy > 140) return [2];
    }
    let bestX = this.runnerX, bestScore = -1e9, wantDash = false;
    for (let cx = -5.6; cx <= 5.6; cx += 0.7) {
      let s = 0;
      for (const o of ahead) {
        if (Math.abs(o.x - cx) < o.width * 0.5 + 1.05) {
          if (o.kind === 'node' || o.kind === 'core') s += o.z > -12 ? 95 : 55;
          else if (o.kind === 'firewall') { if (this.dashEnergy > 220) { s += 70; if (o.z > -10) wantDash = true; } else s -= 260; }
          else s -= 290;
        }
      }
      if (s > bestScore) { bestScore = s; bestX = cx; }
    }
    if (this.dashing && !wantDash) return [3];
    if (Math.abs(bestX - this.runnerX) > 0.25 || rng() < 0.15) return [0, Math.round((bestX / (BUS_HALF - 0.8)) * 100 + 100)];
    return null;
  }

  summary(): Record<string, unknown> {
    return { firewallsBroken: this.firewallsBroken, nodes: this.nodes, shieldsLeft: this.shields, bestStreak: this.bestStreak };
  }
}

export const QUANTUM_SYMBOL_CIRCUIT = defineTickGame<TickConfigBase, QuantumSymbolCircuitSim>({
  meta: {
    id: 'quantum-symbol-circuit',
    name: 'Quantum Symbol Circuit',
    category: 'racing',
    engineVersion: '1.0.0',
    description: '3D Cybernetic Data Bus: breach Firewalls with Hyper Boost, leap Arc Conduits & harvest Quantum Nodes.',
    instructions: 'Steer down the fiber trace! Hold Space/touch for Hyper Boost; W/Up leaps Arc Traps & Glitch Trenches.',
    controls: 'Pointer or A/D to steer; W/Up to Leap; Space/Hold for Hyper Boost.',
    displayOrder: 189,
    width: QSC_W,
    height: QSC_H,
    inputBounds: { aMax: 3, xMax: 200, yMax: 0 },
    activityWindowMs: 10000,
    session: { def: 180, min: 180, max: 180 },
    maxInputsPerSecond: 18,
    targetScoreByFee: [75741, 79512, 81171, 87357],
    params: {},
  },
  create: (seed, cfg) => new QuantumSymbolCircuitSim(seed, cfg),
  bot: (sim, rng) => (sim.elapsedMs % 150 === 0 ? sim.botNextAction(rng) : null),
});
