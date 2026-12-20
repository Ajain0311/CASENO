import { createSeededRng } from '../../../rng.js';
import { defineTickGame, TickSimBase, type TickConfigBase } from '../../tick-core.js';

export const VELOCITY_W = 960;
export const VELOCITY_H = 560;
export const ORBIT_CX = VELOCITY_W / 2;
export const ORBIT_CY = VELOCITY_H / 2;
const INNER_R = 115;
const OUTER_R = 215;

export interface OrbitItem {
  id: number;
  kind: 'gate' | 'asteroid' | 'coolant';
  angle: number;
  radius: number;
  taken: boolean;
}

export class VelocityBreakpointSim extends TickSimBase {
  private readonly rng: () => number;
  items: OrbitItem[] = [];
  nextId = 1;

  shuttleAngle = 0;
  shuttleR = INNER_R;
  thrusting = false;
  ventCdMs = 0;
  ventFxMs = 0;
  invulnMs = 0;
  shields = 3;

  stage = 1;
  bestStage = 1;
  gatesCleared = 0;

  constructor(seed: string, cfg: TickConfigBase) {
    super(cfg.sessionDurationSeconds);
    this.rng = createSeededRng(`${seed}:velocity-breakpoint:orbit`);
    for (let i = 0; i < 4; i++) this.spawnOrbitItem(Math.PI * 0.5 + i * 1.45);
  }

  private spawnOrbitItem(angle: number): void {
    const r = this.rng();
    const kind: OrbitItem['kind'] = r < 0.58 ? 'gate' : r < 0.88 ? 'asteroid' : 'coolant';
    const radius = this.rng() < 0.5 ? INNER_R : OUTER_R;
    this.items.push({ id: this.nextId++, kind, angle: angle % (Math.PI * 2), radius, taken: false });
  }

  /** a: 0=outerThrustOn, 1=outerThrustOff, 2=plasmaVentPulse */
  input(a: number, _x: number, _y: number): void {
    if (this.over) return;
    if (a === 0) this.thrusting = true;
    else if (a === 1) this.thrusting = false;
    else if (a === 2 && this.ventCdMs <= 0) {
      this.ventCdMs = 1500;
      this.ventFxMs = 320;
      let shattered = 0;
      for (const it of this.items) {
        if (!it.taken && it.kind === 'asteroid' && Math.abs(this.angleDiff(it.angle, this.shuttleAngle)) < 0.7) {
          it.taken = true;
          shattered += 1;
          this.score += 75 * this.stage;
        }
      }
      this.emit('power', ORBIT_CX, ORBIT_CY, shattered * 30, shattered > 0 ? `VENT SHATTER x${shattered}!` : 'PLASMA VENT!');
    }
  }

  private angleDiff(a: number, b: number): number {
    let d = a - b;
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    return d;
  }

  protected override update(ms: number): void {
    const dt = ms / 1000;
    const diff = Math.min(1, this.elapsedMs / this.limitMs);
    if (this.ventCdMs > 0) this.ventCdMs = Math.max(0, this.ventCdMs - ms);
    if (this.ventFxMs > 0) this.ventFxMs = Math.max(0, this.ventFxMs - ms);
    if (this.invulnMs > 0) this.invulnMs = Math.max(0, this.invulnMs - ms);

    const angVel = 1.9 + diff * 1.45 + this.stage * 0.08;
    const prevAng = this.shuttleAngle;
    this.shuttleAngle = (this.shuttleAngle + angVel * dt) % (Math.PI * 2);

    const wantR = this.thrusting ? OUTER_R : INNER_R;
    this.shuttleR += (wantR - this.shuttleR) * Math.min(1, dt * 11);

    for (const it of this.items) {
      if (it.taken) continue;
      const dAng = Math.abs(this.angleDiff(this.shuttleAngle, it.angle));
      const crossed = dAng < 0.16 && Math.abs(this.shuttleR - it.radius) < 36;
      if (crossed) {
        it.taken = true;
        if (it.kind === 'gate') {
          this.gatesCleared += 1;
          this.stage = Math.min(8, this.stage + 1);
          this.bestStage = Math.max(this.bestStage, this.stage);
          const pts = 95 * this.stage;
          this.score += pts;
          const sx = Math.round(ORBIT_CX + Math.cos(it.angle) * it.radius);
          const sy = Math.round(ORBIT_CY + Math.sin(it.angle) * it.radius);
          this.emit('score', sx, sy, pts, `STAGE ${this.stage}x +${pts}`);
        } else if (it.kind === 'coolant') {
          this.shields = Math.min(3, this.shields + 1);
          this.score += 110;
          this.emit('good', ORBIT_CX, ORBIT_CY, 110, 'CRYO COOLANT!');
        } else if (this.invulnMs <= 0) {
          this.shields -= 1;
          this.invulnMs = 1350;
          this.stage = 1;
          const sx = Math.round(ORBIT_CX + Math.cos(it.angle) * it.radius);
          const sy = Math.round(ORBIT_CY + Math.sin(it.angle) * it.radius);
          this.emit('bad', sx, sy, 0, 'ASTEROID HIT!');
          if (this.shields <= 0) { this.end(); return; }
        }
      }
    }

    // Cleanup passed items behind shuttle & spawn fresh ones ahead
    for (const it of this.items) {
      const rel = this.angleDiff(it.angle, this.shuttleAngle);
      if (rel < -0.35 && rel > -0.95) {
        it.taken = true;
      }
    }
    this.items = this.items.filter((i) => !i.taken);
    if (this.items.length < 5) {
      this.spawnOrbitItem(this.shuttleAngle + 1.2 + this.rng() * 3.2);
    }
    if (prevAng > this.shuttleAngle) {
      this.score += 40;
    }
  }

  botNextAction(rng: () => number): [number, number?, number?] | null {
    let best: OrbitItem | null = null;
    let bestRel = 99;
    for (const it of this.items) {
      if (it.taken) continue;
      let rel = this.angleDiff(it.angle, this.shuttleAngle);
      if (rel <= 0) rel += Math.PI * 2;
      if (rel < bestRel) { bestRel = rel; best = it; }
    }
    if (!best) return null;
    if (best.kind === 'asteroid' && bestRel < 0.45 && Math.abs(this.shuttleR - best.radius) < 34) {
      if (this.ventCdMs <= 0) return [2];
      return best.radius === OUTER_R ? [1] : [0];
    }
    if (best.kind === 'gate' || best.kind === 'coolant') {
      const wantOuter = best.radius === OUTER_R;
      if (wantOuter && !this.thrusting && rng() < 0.9) return [0];
      if (!wantOuter && this.thrusting && rng() < 0.9) return [1];
    }
    return null;
  }

  summary(): Record<string, unknown> {
    return { gatesCleared: this.gatesCleared, bestStage: this.bestStage, shieldsLeft: this.shields };
  }
}

export const VELOCITY_BREAKPOINT = defineTickGame<TickConfigBase, VelocityBreakpointSim>({
  meta: {
    id: 'velocity-breakpoint',
    name: 'Velocity Breakpoint',
    category: 'racing',
    engineVersion: '1.0.0',
    description: 'Dual-Rail Plasma Orbit Slingshot: toggle inner/outer star reactor rails to thread Neon Gates up to 8x Thermal Stage & shatter Asteroids.',
    instructions: 'Hold Space/Mouse to climb to the Outer Orbit Rail; Release to drop Inner Rail! Pass Neon Gates and tap Enter/Right-Click for Plasma Vent.',
    controls: 'Hold pointer/Space for Outer Rail; Release for Inner Rail; W/Right-Click for Plasma Vent.',
    displayOrder: 109,
    width: VELOCITY_W,
    height: VELOCITY_H,
    inputBounds: { aMax: 2, xMax: 0, yMax: 0 },
    activityWindowMs: 10000,
    session: { def: 180, min: 180, max: 180 },
    maxInputsPerSecond: 18,
    scorePercent: 28,
    targetScoreByFee: [85903, 89872, 91159, 96531],
    params: {},
  },
  create: (seed, cfg) => new VelocityBreakpointSim(seed, cfg),
  bot: (sim, rng) => (sim.elapsedMs % 120 === 0 ? sim.botNextAction(rng) : null),
});
