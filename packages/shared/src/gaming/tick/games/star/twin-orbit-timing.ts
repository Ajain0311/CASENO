import { createSeededRng } from '../../../rng.js';
import { defineTickGame, TickSimBase, type TickConfigBase } from '../../tick-core.js';

export const TWIN_W = 960;
export const TWIN_H = 560;
export const TWIN_CX = TWIN_W / 2;
export const TWIN_CY = TWIN_H / 2;
export const INNER_RING = 112;
export const OUTER_RING = 212;

export interface BinaryNode {
  id: number;
  kind: 'dock' | 'flare' | 'cryo';
  angle: number;
  radius: number;
  taken: boolean;
}

export class TwinOrbitTimingSim extends TickSimBase {
  private readonly rng: () => number;
  nodes: BinaryNode[] = [];
  nextId = 1;

  probeAngle = 0;
  probeR = INNER_RING;
  outerRail = false;
  shatterCdMs = 0;
  shatterFxMs = 0;
  invulnMs = 0;
  hulls = 3;

  stage = 1;
  bestStage = 1;
  docks = 0;

  constructor(seed: string, cfg: TickConfigBase) {
    super(cfg.sessionDurationSeconds);
    this.rng = createSeededRng(`${seed}:twin-orbit:binary`);
    for (let i = 0; i < 4; i++) this.spawnNode(Math.PI * 0.5 + i * 1.45);
  }

  private angleDiff(a: number, b: number): number {
    let d = a - b;
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    return d;
  }

  private spawnNode(angle: number): void {
    const r = this.rng();
    const kind: BinaryNode['kind'] = r < 0.58 ? 'dock' : r < 0.88 ? 'flare' : 'cryo';
    const radius = this.rng() < 0.5 ? INNER_RING : OUTER_RING;
    this.nodes.push({ id: this.nextId++, kind, angle: ((angle % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2), radius, taken: false });
  }

  /** a: 0=outerRailOn, 1=outerRailOff, 2=polarityShatter */
  input(a: number, _x: number, _y: number): void {
    if (this.over) return;
    if (a === 0) this.outerRail = true;
    else if (a === 1) this.outerRail = false;
    else if (a === 2 && this.shatterCdMs <= 0) {
      this.shatterCdMs = 1350;
      this.shatterFxMs = 320;
      let hitCount = 0;
      for (const n of this.nodes) {
        if (!n.taken && n.kind === 'flare' && Math.abs(this.angleDiff(n.angle, this.probeAngle)) < 0.85) {
          n.taken = true;
          hitCount += 1;
          this.score += 85 * this.stage;
        }
      }
      this.emit('power', TWIN_CX, TWIN_CY, hitCount * 35, hitCount > 0 ? `FLARE SHATTER x${hitCount}!` : 'POLARITY PULSE!');
    }
  }

  protected override update(ms: number): void {
    const dt = ms / 1000;
    const diff = Math.min(1, this.elapsedMs / this.limitMs);
    if (this.shatterCdMs > 0) this.shatterCdMs = Math.max(0, this.shatterCdMs - ms);
    if (this.shatterFxMs > 0) this.shatterFxMs = Math.max(0, this.shatterFxMs - ms);
    if (this.invulnMs > 0) this.invulnMs = Math.max(0, this.invulnMs - ms);

    // Inner rail spins clockwise (+), Outer rail spins counter-clockwise (-)!
    const speedMag = 1.9 + diff * 1.4 + this.stage * 0.08;
    const spin = this.outerRail ? -speedMag : speedMag;
    this.probeAngle = ((this.probeAngle + spin * dt) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2);

    const wantR = this.outerRail ? OUTER_RING : INNER_RING;
    this.probeR += (wantR - this.probeR) * Math.min(1, dt * 12);
    this.score += Math.round(dt * 24);

    for (const n of this.nodes) {
      if (n.taken) continue;
      if (Math.abs(this.angleDiff(this.probeAngle, n.angle)) < 0.17 && Math.abs(this.probeR - n.radius) < 36) {
        n.taken = true;
        const sx = Math.round(TWIN_CX + Math.cos(n.angle) * n.radius);
        const sy = Math.round(TWIN_CY + Math.sin(n.angle) * n.radius);
        if (n.kind === 'dock') {
          this.docks += 1;
          this.stage = Math.min(8, this.stage + 1);
          this.bestStage = Math.max(this.bestStage, this.stage);
          const pts = 95 * this.stage;
          this.score += pts;
          this.emit('score', sx, sy, pts, `DOCK ${this.stage}x +${pts}`);
        } else if (n.kind === 'cryo') {
          this.hulls = Math.min(3, this.hulls + 1);
          this.score += 110;
          this.emit('good', sx, sy, 110, 'CRYO CELL!');
        } else if (this.invulnMs <= 0) {
          this.hulls -= 1;
          this.invulnMs = 1350;
          this.stage = 1;
          this.emit('bad', sx, sy, 0, 'SOLAR FLARE!');
          if (this.hulls <= 0) { this.end(); return; }
        }
      }
    }

    this.nodes = this.nodes.filter((n) => !n.taken);
    while (this.nodes.length < 6) {
      this.spawnNode(this.probeAngle + (this.rng() < 0.5 ? 1 : -1) * (1.1 + this.rng() * 1.9));
    }
  }

  botNextAction(rng: () => number): [number, number?, number?] | null {
    let best: BinaryNode | null = null;
    let bestAbs = 99;
    for (const n of this.nodes) {
      const ad = Math.abs(this.angleDiff(n.angle, this.probeAngle));
      if (ad < bestAbs) { bestAbs = ad; best = n; }
    }
    if (!best) return null;
    if (best.kind === 'flare' && bestAbs < 0.5 && Math.abs(this.probeR - best.radius) < 34) {
      if (this.shatterCdMs <= 0) return [2];
      return best.radius === OUTER_RING ? [1] : [0];
    }
    if ((best.kind === 'dock' || best.kind === 'cryo') && rng() < 0.9) {
      const wantOut = best.radius === OUTER_RING;
      if (wantOut && !this.outerRail) return [0];
      if (!wantOut && this.outerRail) return [1];
    }
    return null;
  }

  summary(): Record<string, unknown> {
    return { docks: this.docks, bestStage: this.bestStage, hullsLeft: this.hulls };
  }
}

export const TWIN_ORBIT_TIMING = defineTickGame<TickConfigBase, TwinOrbitTimingSim>({
  meta: {
    id: 'twin-orbit-timing',
    name: 'Twin Orbit Timing',
    category: 'racing',
    engineVersion: '1.0.0',
    description: 'Counter-Rotating Binary Star Dock: flip between Clockwise Inner & Counter-Clockwise Outer rings to thread Dock Gates and shatter Solar Flares.',
    instructions: 'Hold Space/Mouse to hop onto Counter-Clockwise Outer Ring; Release for Clockwise Inner Ring; press W/E/Enter for Polarity Shatter!',
    controls: 'Hold pointer/Space for Outer Ring; Release for Inner Ring; W/Enter for Polarity Burst.',
    displayOrder: 111,
    width: TWIN_W,
    height: TWIN_H,
    inputBounds: { aMax: 2, xMax: 0, yMax: 0 },
    activityWindowMs: 10000,
    session: { def: 180, min: 180, max: 180 },
    maxInputsPerSecond: 18,
    targetScoreByFee: [190, 1195, 1480, 3545],
    params: {},
  },
  create: (seed, cfg) => new TwinOrbitTimingSim(seed, cfg),
  bot: (sim, rng) => (sim.elapsedMs % 120 === 0 ? sim.botNextAction(rng) : null),
});
