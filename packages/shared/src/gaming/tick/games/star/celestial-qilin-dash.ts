import { createSeededRng } from '../../../rng.js';
import { defineTickGame, TickSimBase, type TickConfigBase } from '../../tick-core.js';

export const QILIN_W = 960;
export const QILIN_H = 560;
const BRIDGE_HALF = 6.2;

export type QilinSegmentKind = 'full' | 'chasm-rail' | 'storm-left' | 'storm-right';

export interface QilinSegment {
  id: number;
  z: number; // back edge toward front
  length: number;
  kind: QilinSegmentKind;
  railX: number; // X position of elevated jade rail when chasm-rail
  bellX: number; // >=-6 means floating bell gate
  bellHit: boolean;
  mantleX: number; // powerup X or -99
  mantleHit: boolean;
  resolved: boolean;
}

export class CelestialQilinDashSim extends TickSimBase {
  private readonly rng: () => number;
  segments: QilinSegment[] = [];
  nextSegId = 1;

  qilinX = 0;
  targetX = 0;
  qilinVx = 0;
  qilinY = 0;
  qilinVy = 0;
  jumpsLeft = 2;
  grindingRail = false;

  airDashMs = 0;
  dashCooldownMs = 0;
  mantleMs = 0;
  invulnMs = 0;
  seals = 3;
  maxSeals = 3;

  speed = 24;
  bellChain = 0;
  bellsRung = 0;
  streak = 1;
  bestStreak = 1;
  distance = 0;

  constructor(seed: string, cfg: TickConfigBase) {
    super(cfg.sessionDurationSeconds);
    this.rng = createSeededRng(`${seed}:celestial-qilin-dash:3d`);
    // Safe opening spans
    for (let z = 4; z >= -96; z -= 14) {
      this.spawnSegment(z, z > -24);
    }
  }

  private randRange(min: number, max: number): number {
    return min + this.rng() * (max - min);
  }

  private spawnSegment(z: number, safe = false): void {
    const id = this.nextSegId++;
    const diff = Math.min(1, this.elapsedMs / this.limitMs);
    let kind: QilinSegmentKind = 'full';
    if (!safe) {
      const r = this.rng();
      if (r < 0.30 + diff * 0.14) kind = 'chasm-rail';
      else if (r < 0.56 + diff * 0.12) kind = 'storm-left';
      else if (r < 0.80 + diff * 0.12) kind = 'storm-right';
    }
    const railX = this.randRange(-3.4, 3.4);
    const bellX = kind === 'chasm-rail' ? railX : kind === 'storm-left' ? 3.2 : kind === 'storm-right' ? -3.2 : this.randRange(-4.2, 4.2);
    const mantleX = !safe && id % 9 === 0 ? this.randRange(-3.5, 3.5) : -99;

    this.segments.push({
      id,
      z,
      length: 14,
      kind,
      railX,
      bellX,
      bellHit: false,
      mantleX,
      mantleHit: false,
      resolved: false,
    });
  }

  /**
   * a: 0=steer X (0..200), 1=jump/doubleJump, 2=skyDash
   */
  input(a: number, x: number, _y: number): void {
    if (this.over) return;
    if (a === 0) {
      const c = Math.max(0, Math.min(200, x));
      this.targetX = ((c / 200) * 2 - 1) * (BRIDGE_HALF - 0.7);
    } else if (a === 1) {
      if (this.jumpsLeft > 0) {
        this.jumpsLeft -= 1;
        this.qilinVy = this.jumpsLeft === 1 ? 12.6 : 11.4;
        this.grindingRail = false;
        this.emit('good', Math.round(this.qilinX * 30), 220, 12, this.jumpsLeft === 0 ? 'SKY VAULT!' : 'LEAP');
      }
    } else if (a === 2) {
      if (this.dashCooldownMs <= 0) {
        this.airDashMs = 450;
        this.dashCooldownMs = 1500;
        this.invulnMs = Math.max(this.invulnMs, 480);
        this.qilinVy = Math.max(this.qilinVy, 4);
        this.emit('power', Math.round(this.qilinX * 30), 220, 20, 'CLOUD DASH!');
      }
    }
  }

  private crackSeal(label: string): void {
    if (this.invulnMs > 0) return;
    this.seals -= 1;
    this.invulnMs = 1600;
    this.streak = 1;
    this.bellChain = 0;
    this.qilinY = 3.2;
    this.qilinVy = 6;
    this.qilinX = 0;
    this.targetX = 0;
    this.emit('bad', 0, 260, 0, label);
    if (this.seals <= 0) {
      this.end();
    }
  }

  protected override update(ms: number): void {
    const dt = ms / 1000;
    const diff = Math.min(1, this.elapsedMs / this.limitMs);
    if (this.airDashMs > 0) this.airDashMs = Math.max(0, this.airDashMs - ms);
    if (this.dashCooldownMs > 0) this.dashCooldownMs = Math.max(0, this.dashCooldownMs - ms);
    if (this.mantleMs > 0) this.mantleMs = Math.max(0, this.mantleMs - ms);
    if (this.invulnMs > 0) this.invulnMs = Math.max(0, this.invulnMs - ms);

    const targetSpd = 24 + diff * 16 + (this.airDashMs > 0 ? 15 : 0) + (this.mantleMs > 0 ? 5 : 0);
    this.speed += (targetSpd - this.speed) * Math.min(1, dt * 4.5);

    const diffX = this.targetX - this.qilinX;
    this.qilinVx += (diffX * 18 - this.qilinVx * 9) * dt;
    this.qilinX = Math.max(-(BRIDGE_HALF - 0.5), Math.min(BRIDGE_HALF - 0.5, this.qilinX + this.qilinVx * dt));

    const dz = this.speed * dt;
    this.distance += dz;
    this.score += Math.round(dz * (this.grindingRail ? 2.4 : 1.1));

    for (const seg of this.segments) {
      seg.z += dz;
    }

    const active = this.segments.find((s) => s.z >= -s.length && s.z <= s.length * 0.5);
    let floorHeight = 0;
    let supported = true;

    if (active) {
      if (active.kind === 'chasm-rail') {
        const onRail = Math.abs(this.qilinX - active.railX) < 1.25;
        if (onRail && this.qilinY >= 0.4 && this.qilinY <= 2.4 && this.qilinVy <= 3) {
          floorHeight = 1.1;
          this.grindingRail = true;
          this.score += Math.round(55 * dt * this.streak);
        } else {
          this.grindingRail = false;
          supported = this.mantleMs > 0 || this.airDashMs > 0;
        }
      } else {
        this.grindingRail = false;
        if (active.kind === 'storm-left' && this.qilinX < -0.6 && this.qilinY < 2.2) {
          this.crackSeal('STORM PYLON!');
        } else if (active.kind === 'storm-right' && this.qilinX > 0.6 && this.qilinY < 2.2) {
          this.crackSeal('STORM PYLON!');
        }
      }

      // Bell gate collection
      if (!active.bellHit && Math.abs(active.z) < 2.4 && Math.abs(this.qilinX - active.bellX) < 1.8 && this.qilinY < 4.5) {
        active.bellHit = true;
        this.bellsRung += 1;
        this.bellChain = (this.bellChain % 3) + 1;
        this.streak = Math.min(6, this.streak + 1);
        this.bestStreak = Math.max(this.bestStreak, this.streak);
        const pts = (this.bellChain === 3 ? 130 : 55) * this.streak;
        this.score += pts;
        this.emit(this.bellChain === 3 ? 'clear' : 'score', Math.round(active.bellX * 30), 180, pts, this.bellChain === 3 ? `HARMONIC +${pts}` : `BELL +${pts}`);
      }

      // Mantle powerup
      if (!active.mantleHit && active.mantleX > -90 && Math.abs(active.z) < 2.4 && Math.abs(this.qilinX - active.mantleX) < 1.8) {
        active.mantleHit = true;
        this.mantleMs = 4500;
        this.score += 100;
        this.emit('power', Math.round(active.mantleX * 30), 180, 100, 'CLOUD SILK!');
      }
    } else {
      this.grindingRail = false;
    }

    this.qilinY += this.qilinVy * dt;
    if (this.qilinY <= floorHeight && supported) {
      this.qilinY = floorHeight;
      this.qilinVy = 0;
      this.jumpsLeft = 2;
    } else if (!supported && this.qilinY < -2.6) {
      this.crackSeal('CHASM FALL!');
    } else {
      this.qilinVy -= 31 * dt;
    }

    const backMostZ = this.segments.reduce((m, s) => Math.min(m, s.z), 0);
    if (backMostZ > -92) {
      this.spawnSegment(backMostZ - 14, false);
    }
    this.segments = this.segments.filter((s) => s.z < 20);
  }

  botNextAction(rng: () => number): [number, number?, number?] | null {
    const next = this.segments.find((s) => s.z < 2 && s.z > -20);
    if (!next) return null;
    let desiredX = next.bellX;
    let wantJump = false;

    if (next.kind === 'chasm-rail') {
      desiredX = next.railX;
      if (this.qilinY < 0.7 && this.jumpsLeft > 0 && next.z > -8) {
        wantJump = true;
      }
    } else if (next.kind === 'storm-left') {
      desiredX = 3.2;
    } else if (next.kind === 'storm-right') {
      desiredX = -3.2;
    }

    if (rng() < 0.06) desiredX += (rng() - 0.5) * 4;
    if (wantJump) return [1];
    if (Math.abs(desiredX - this.targetX) > 0.6) {
      const q = Math.max(0, Math.min(200, Math.round(((desiredX / (BRIDGE_HALF - 0.7)) + 1) * 100)));
      return [0, q, 0];
    }
    return null;
  }

  summary(): Record<string, unknown> {
    return {
      distance: Math.round(this.distance),
      bellsRung: this.bellsRung,
      sealsLeft: this.seals,
      bestStreak: this.bestStreak,
    };
  }
}

export const CELESTIAL_QILIN_DASH = defineTickGame<TickConfigBase, CelestialQilinDashSim>({
  meta: {
    id: 'celestial-qilin-dash',
    name: 'Celestial Qilin Dash',
    category: 'racing',
    engineVersion: '1.0.0',
    description: '3D sky-temple runner: sprint across marble bridges, grind luminous jade rails over chasms, double-jump storm pylons, and chime floating bronze bells.',
    instructions: 'Steer continuously across the sky-arch. Jump onto elevated Jade Rails across chasms, double-jump or Sky Dash storm pylons, and ring bronze bells!',
    controls: 'Move mouse/drag or A/D to steer; W/Up/tap to Double-Jump; Space/Shift for Sky Dash.',
    displayOrder: 127,
    width: QILIN_W,
    height: QILIN_H,
    inputBounds: { aMax: 2, xMax: 200, yMax: 0 },
    activityWindowMs: 10000,
    session: { def: 180, min: 180, max: 180 },
    maxInputsPerSecond: 18,
    targetScoreByFee: [83818, 86169, 88687, 92886],
    params: {},
  },
  create: (seed, cfg) => new CelestialQilinDashSim(seed, cfg),
  bot: (sim, rng) => {
    if (sim.elapsedMs % 150 !== 0) return null;
    return sim.botNextAction(rng);
  },
});
