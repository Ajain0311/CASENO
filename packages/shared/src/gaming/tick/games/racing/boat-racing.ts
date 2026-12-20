import { detSin } from '../../../det-math.js';
import { createSeededRng } from '../../../rng.js';
import { defineTickGame, TickSimBase, type TickConfigBase } from '../../tick-core.js';

export const BOAT_RACING_VIEW = { w: 420, h: 620, boatY: 424, scale: 0.66 } as const;
export const BOAT_RACING_ACTIONS = { steer: 1, boost: 2 } as const;

export interface BoatRacingConfig extends TickConfigBase {
  cruiseSpeed: number;
  gateGap: number;
  gateWidth: number;
  currentStrength: number;
  hull: number;
}

export interface BoatRacingGate {
  distance: number;
  x: number;
  halfWidth: number;
}

const V = BOAT_RACING_VIEW;
const BOAT_RADIUS = 10;

export class BoatRacingSim extends TickSimBase {
  distance = 0;
  speed = 0;
  x = V.w / 2;
  lateral = 0;
  steer = 0;
  charge = 1;
  boostMs = 0;
  hull: number;
  bankHits = 0;
  bankCooldown = 0;
  cleared = 0;
  missed = 0;
  streak = 0;
  bestStreak = 0;
  gates: BoatRacingGate[] = [];
  private nextGateDistance = 310;
  private gatePoints = 0;
  private readonly phase: number;
  private readonly ripple: number;
  private readonly rng: () => number;

  constructor(seed: string, private readonly cfg: BoatRacingConfig) {
    super(cfg.sessionDurationSeconds);
    this.hull = cfg.hull;
    this.rng = createSeededRng(`${seed}:boat-racing`);
    this.phase = this.rng() * 6;
    this.ripple = this.rng() * 6;
    this.x = this.centerAt(0);
    this.fillGates();
  }

  centerAt(distance: number): number {
    return V.w / 2 + 52 * detSin(distance / 510 + this.phase) + 19 * detSin(distance / 230 + this.ripple);
  }

  halfWidthAt(distance: number): number {
    return 110 + 11 * detSin(distance / 660 + this.ripple);
  }

  currentAt(distance: number): number {
    return this.cfg.currentStrength * detSin(distance / 285 + this.phase);
  }

  private fillGates(): void {
    while (this.nextGateDistance < this.distance + 800) {
      const distance = this.nextGateDistance;
      const halfWidth = this.cfg.gateWidth / 2;
      const room = this.halfWidthAt(distance) - halfWidth - 13;
      const x = this.centerAt(distance) + (this.rng() * 2 - 1) * room;
      this.gates.push({ distance, x, halfWidth });
      this.nextGateDistance += this.cfg.gateGap;
    }
  }

  input(a: number, x: number): void {
    if (this.over) return;
    if (a === BOAT_RACING_ACTIONS.steer && x >= 0 && x <= 2) this.steer = x - 1;
    if (a === BOAT_RACING_ACTIONS.boost && this.charge > 0 && this.boostMs === 0) {
      this.charge -= 1;
      this.boostMs = 1400;
      this.emit('boost', this.x, V.boatY);
    }
  }

  protected override update(ms: number): void {
    const dt = ms / 1000;
    this.boostMs = Math.max(0, this.boostMs - ms);
    this.bankCooldown = Math.max(0, this.bankCooldown - ms);
    const targetSpeed = this.cfg.cruiseSpeed * (this.boostMs > 0 ? 1.36 : 1);
    this.speed += (targetSpeed - this.speed) * Math.min(1, 2.8 * dt);
    const requested = this.steer * (this.boostMs > 0 ? 215 : 195) + this.currentAt(this.distance);
    this.lateral += (requested - this.lateral) * Math.min(1, 9 * dt);

    const previous = this.distance;
    const next = previous + this.speed * dt;
    const oldX = this.x;
    const proposed = this.x + this.lateral * dt;
    const center = this.centerAt(next);
    const water = this.halfWidthAt(next) - BOAT_RADIUS;
    this.x = Math.max(center - water, Math.min(center + water, proposed));
    if (this.x !== proposed && this.bankCooldown === 0) {
      this.hull -= 1;
      this.bankHits += 1;
      this.bankCooldown = 1100;
      this.streak = 0;
      this.speed *= 0.6;
      this.emit('bank', this.x, V.boatY);
      if (this.hull === 0) this.end();
    }

    this.distance = next;
    while (!this.over && this.gates[0] && this.gates[0].distance <= this.distance) {
      const gate = this.gates.shift()!;
      const fraction = (gate.distance - previous) / (next - previous);
      const crossX = oldX + (this.x - oldX) * fraction;
      if (Math.abs(crossX - gate.x) <= gate.halfWidth - BOAT_RADIUS) {
        this.cleared += 1;
        this.streak += 1;
        this.bestStreak = Math.max(this.bestStreak, this.streak);
        const points = 35 + Math.min(20, (this.streak - 1) * 4);
        this.gatePoints += points;
        if (this.cleared % 3 === 0) this.charge = Math.min(3, this.charge + 1);
        this.emit('gate', gate.x, V.boatY, points);
      } else {
        this.missed += 1;
        this.streak = 0;
        this.emit('miss', gate.x, V.boatY);
      }
    }
    this.score = Math.floor(this.distance / 75) + this.gatePoints;
    this.fillGates();
  }

  summary(): Record<string, unknown> {
    return {
      distance: Math.floor(this.distance),
      gatesCleared: this.cleared,
      gatesMissed: this.missed,
      bestStreak: this.bestStreak,
      bankHits: this.bankHits,
      hull: this.hull,
    };
  }
}

export const BOAT_RACING = defineTickGame<BoatRacingConfig, BoatRacingSim>({
  meta: {
    id: 'boat-racing',
    name: 'Boat Racing',
    category: 'racing',
    description: 'Race a narrow tidal channel, thread the buoy gates and use your boost charge on the straights.',
    instructions:
      'The boat advances by itself. Steer through both buoys at each gate. Gates score 35 points plus up to 20 for a streak, and every 75 distance units scores 1 point. Every third clear gate earns a boost charge. Hitting the bank costs hull and breaks the streak, and missing a gate breaks the streak.',
    controls: 'Use left/right or A/D, or hold the on-screen arrows. Press Space or Boost for a short burst.',
    displayOrder: 46,
    engineVersion: '1.0.0',
    width: V.w,
    height: V.h,
    inputBounds: { aMax: 2, xMax: 2, yMax: 0 },
    session: { def: 180, min: 180, max: 180 },
    targetScoreByFee: [7685, 7948, 8182, 8433],
    params: {
      cruiseSpeed: { kind: 'int', min: 165, max: 320, def: 232, label: 'Cruise speed' },
      gateGap: { kind: 'int', min: 155, max: 340, def: 225, label: 'Distance between buoy gates' },
      gateWidth: { kind: 'int', min: 54, max: 98, def: 70, label: 'Buoy gate width' },
      currentStrength: { kind: 'int', min: 0, max: 65, def: 33, label: 'Tidal current strength' },
      hull: { kind: 'int', min: 1, max: 5, def: 3, label: 'Hull integrity' },
    },
  },
  create: (seed, cfg) => new BoatRacingSim(seed, cfg),
  bot: (sim, rng) => {
    if (sim.elapsedMs % 120 !== 0 || rng() < 0.12) return null;
    const gate = sim.gates[0];
    if (!gate) return null;
    const lead = gate.distance - sim.distance;
    const inside = sim.centerAt(sim.distance + 42);
    const aim = lead > 185 ? (gate.x + inside) / 2 : gate.x;
    const dx = aim - sim.x - sim.lateral * 0.08 + (rng() - 0.5) * 80;
    const steer = Math.abs(dx) < 16 ? 0 : Math.sign(dx);
    if (steer !== sim.steer) return [BOAT_RACING_ACTIONS.steer, steer + 1];
    if (Math.abs(dx) < 17 && lead > 180 && sim.charge > 0 && sim.boostMs === 0) return [BOAT_RACING_ACTIONS.boost];
    return null;
  },
});
