import { detSin } from '../../../det-math.js';
import { createSeededRng } from '../../../rng.js';
import { defineTickGame, TickSimBase, type TickConfigBase } from '../../tick-core.js';

export interface DeepSeaDiveConfig extends TickConfigBase {
  airSeconds: number;
  swimSpeed: number;
  cargoSlots: number;
}

export const DEEP_SEA_DIVE_W = 420;
export const DEEP_SEA_DIVE_H = 640;
export const DEEP_SEA_DIVE_DOCK = { x: 210, y: 105, halfWidth: 50, bottom: 127 };
export const DEEP_SEA_DIVE_INPUT_CAP = 7;
export const DEEP_SEA_DIVE_RELICS = [
  { name: 'Shell', points: 30 },
  { name: 'Fossil', points: 50 },
  { name: 'Crystal', points: 80 },
] as const;

const LEFT = 20;
const RIGHT = DEEP_SEA_DIVE_W - LEFT;
const TOP = 94;
const BOTTOM = DEEP_SEA_DIVE_H - 32;
const PICKUP_RADIUS = 20;
export const DEEP_SEA_DIVE_VENT_RADIUS = 27;
const LANE_CENTERS = [74, 165, 255, 346];
const DEPTHS = [205, 348, 517];

interface DeepSeaRelic {
  readonly x: number;
  readonly y: number;
  readonly tier: number;
}

interface DeepSeaVent {
  readonly x: number;
  readonly y: number;
}

function distance(x: number, y: number, x2: number, y2: number): number {
  const dx = x - x2;
  const dy = y - y2;
  return Math.sqrt(dx * dx + dy * dy);
}

export class DeepSeaDiveSim extends TickSimBase {
  x = DEEP_SEA_DIVE_DOCK.x;
  y = DEEP_SEA_DIVE_DOCK.y;
  goalX = this.x;
  goalY = this.y;
  heading = 1;
  tankMs: number;
  relics: DeepSeaRelic[] = [];
  vents: DeepSeaVent[] = [];
  cargoCount = 0;
  cargoValue = 0;
  recovered = 0;
  sector = 0;
  outOfAir = false;
  inVent = false;
  docked = true;
  private axisX = 0;
  private axisY = 0;
  private steering: 'destination' | 'direction' = 'destination';
  private readonly rng: () => number;

  constructor(seed: string, private readonly cfg: DeepSeaDiveConfig) {
    super(cfg.sessionDurationSeconds);
    this.rng = createSeededRng(`${seed}:deep-sea-dive`);
    this.tankMs = cfg.airSeconds * 1000;
    this.buildSector();
  }

  get cargoFull(): boolean {
    return this.cargoCount >= this.cfg.cargoSlots;
  }

  private buildSector(): void {
    this.sector += 1;
    this.relics = DEPTHS.flatMap((depth, tier) =>
      LANE_CENTERS.map((center) => ({
        x: center - 29 + Math.floor(this.rng() * 59),
        y: depth - 34 + Math.floor(this.rng() * 69),
        tier,
      })),
    );
    this.vents = [257, 380, 468, 567].map((depth) => ({
      x: 68 + Math.floor(this.rng() * 285),
      y: depth - 12 + Math.floor(this.rng() * 25),
    }));
  }

  input(a: number, x: number, y: number): void {
    if (this.over) return;
    if (a === 0) {
      this.steering = 'destination';
      this.goalX = Math.max(LEFT, Math.min(RIGHT, x));
      this.goalY = Math.max(TOP, Math.min(BOTTOM, y));
    } else if (a === 1 && x >= 0 && x <= 8) {
      this.steering = 'direction';
      this.axisX = x % 3 - 1;
      this.axisY = Math.floor(x / 3) - 1;
    }
  }

  protected override update(ms: number): void {
    const dx = this.steering === 'destination' ? this.goalX - this.x : this.axisX;
    const dy = this.steering === 'destination' ? this.goalY - this.y : this.axisY;
    const length = Math.sqrt(dx * dx + dy * dy);
    if (length > 0) {
      const step = this.cfg.swimSpeed * ms / 1000;
      const travel = this.steering === 'destination' ? Math.min(step, length) : step;
      this.x += (dx / length) * travel;
      this.y += (dy / length) * travel;
      if (Math.abs(dx) > 0.15) this.heading = Math.sign(dx);
    }
    if (this.y > 170) {
      const current = detSin(this.elapsedMs / 3800 + this.y / 68) * 16;
      this.x += current * ms / 1000;
    }
    this.x = Math.max(LEFT, Math.min(RIGHT, this.x));
    this.y = Math.max(TOP, Math.min(BOTTOM, this.y));

    const { x, halfWidth, bottom } = DEEP_SEA_DIVE_DOCK;
    this.docked = this.y <= bottom && Math.abs(this.x - x) <= halfWidth;
    this.inVent = this.vents.some((vent) => distance(this.x, this.y, vent.x, vent.y) <= DEEP_SEA_DIVE_VENT_RADIUS);
    if (this.docked) {
      this.tankMs = this.cfg.airSeconds * 1000;
      if (this.cargoCount > 0) {
        this.score += this.cargoValue;
        this.recovered += this.cargoCount;
        this.emit('bank', this.x, this.y, this.cargoValue);
        this.cargoCount = 0;
        this.cargoValue = 0;
      }
      if (this.relics.length === 0) {
        this.buildSector();
        this.emit('sector', this.x, this.y, this.sector);
      }
      return;
    }

    const depthUse = 1 + (this.y - TOP) / 1000;
    this.tankMs = Math.max(0, this.tankMs - ms * (depthUse + (this.inVent ? 2.6 : 0)));
    if (this.tankMs === 0) {
      this.outOfAir = true;
      this.cargoCount = 0;
      this.cargoValue = 0;
      this.emit('air', this.x, this.y);
      this.end();
      return;
    }
    if (this.cargoFull) return;
    const index = this.relics.findIndex((relic) => distance(this.x, this.y, relic.x, relic.y) <= PICKUP_RADIUS);
    if (index < 0) return;
    const relic = this.relics[index]!;
    const reward = DEEP_SEA_DIVE_RELICS[relic.tier]!;
    this.relics.splice(index, 1);
    this.cargoCount += 1;
    this.cargoValue += reward.points;
    this.emit('relic', relic.x, relic.y, reward.points, reward.name);
  }

  summary(): Record<string, unknown> {
    return { relicsRecovered: this.recovered, sector: this.sector, outOfAir: this.outOfAir };
  }
}

const botMemo = new WeakMap<DeepSeaDiveSim, { at: number; pace: number }>();

export const DEEP_SEA_DIVE = defineTickGame<DeepSeaDiveConfig, DeepSeaDiveSim>({
  meta: {
    id: 'deep-sea-dive',
    name: 'Deep Sea Adventure',
    category: 'shooting',
    description: 'Guide a research sub through rippling currents, recover relics and return safely to the surface dock.',
    instructions: 'Steer into relics to pick them up. Shells are worth 30, fossils 50 and crystals 80, and points count only after you unload at the marked dock. Docking also refills your air. Deep water and orange thermal vents use air faster. The dive ends when the tank empties or time runs out.',
    controls: 'Tap a destination, drag to steer, or use arrows or WASD.',
    displayOrder: 9,
    engineVersion: '1.0.0',
    width: DEEP_SEA_DIVE_W,
    height: DEEP_SEA_DIVE_H,
    inputBounds: { aMax: 1, xMax: DEEP_SEA_DIVE_W, yMax: DEEP_SEA_DIVE_H },
    maxInputsPerSecond: DEEP_SEA_DIVE_INPUT_CAP,
    session: { def: 180, min: 180, max: 180 },
    targetScoreByFee: [2770, 3200, 3296, 3570],
    params: {
      airSeconds: { kind: 'int', min: 14, max: 35, def: 20, label: 'Air supply at surface pressure (seconds)' },
      swimSpeed: { kind: 'int', min: 95, max: 200, def: 144, label: 'Submersible speed (px/s)' },
      cargoSlots: { kind: 'int', min: 2, max: 4, def: 3, label: 'Cargo slots' },
    },
  },
  create: (seed, cfg) => new DeepSeaDiveSim(seed, cfg),
  bot: (sim, rng) => {
    let memo = botMemo.get(sim);
    if (!memo) {
      memo = { at: 0, pace: 0.7 + rng() * 1.3 };
      botMemo.set(sim, memo);
    }
    if (sim.elapsedMs < memo.at) return null;
    memo.at = sim.elapsedMs + (850 + rng() * 640) * memo.pace;
    const dock = DEEP_SEA_DIVE_DOCK;
    const toDock = distance(sim.x, sim.y, dock.x, dock.y);
    if (sim.cargoFull || sim.tankMs < 3600 + toDock * 15 || sim.relics.length === 0) {
      return [0, dock.x, dock.y];
    }
    let choice: DeepSeaRelic | undefined;
    let best = 0;
    for (const relic of sim.relics) {
      const outbound = distance(sim.x, sim.y, relic.x, relic.y);
      const inbound = distance(relic.x, relic.y, dock.x, dock.y);
      if (sim.tankMs < (outbound + inbound) * 12 + 3600) continue;
      const value = DEEP_SEA_DIVE_RELICS[relic.tier]!.points;
      const rank = value * (0.75 + rng() * 0.55) / (outbound + 70);
      if (rank > best) {
        best = rank;
        choice = relic;
      }
    }
    return choice ? [0, choice.x, choice.y] : [0, dock.x, dock.y];
  },
});
