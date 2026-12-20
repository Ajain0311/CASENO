import { unitVector } from '../../../det-math.js';
import { createSeededRng } from '../../../rng.js';
import { defineTickGame, TickSimBase, type TickConfigBase } from '../../tick-core.js';

export const ZOMBIE_ESCAPE_VIEW = { w: 480, h: 640, top: 68, bottom: 519, edge: 17 } as const;
const V = ZOMBIE_ESCAPE_VIEW;
const PULSE_RADIUS = 117;
const DIRS = [
  [0, 0], [1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1],
] as const;
const MARKERS = [
  [78, 140], [240, 146], [397, 140],
  [92, 279], [241, 288], [388, 281],
  [86, 429], [236, 448], [396, 422],
] as const;
const GATES = [105, 240, 375] as const;

interface Spot { x: number; y: number }
export interface ZombieEscapeWalker extends Spot { id: number; speed: number; dazzled: number }
export interface ZombieEscapeConfig extends TickConfigBase {
  runnerSpeed: number;
  walkerSpeed: number;
  spawnSeconds: number;
  lightsPerGate: number;
}
const distance = (a: Spot, b: Spot) => (a.x - b.x) ** 2 + (a.y - b.y) ** 2;

export function zombieEscapeDirection(dx: number, dy: number): number {
  if (dx === 0 && dy === 0) return 0;
  const sx = Math.sign(dx);
  const sy = Math.sign(dy);
  if (Math.abs(dy) * 2.4 < Math.abs(dx)) return sx > 0 ? 1 : 5;
  if (Math.abs(dx) * 2.4 < Math.abs(dy)) return sy > 0 ? 3 : 7;
  return sy > 0 ? (sx > 0 ? 2 : 4) : (sx > 0 ? 8 : 6);
}

export class ZombieEscapeSim extends TickSimBase {
  readonly runner = { x: V.w / 2, y: V.bottom - 25 };
  readonly walkers: ZombieEscapeWalker[] = [];
  direction = 0;
  lives = 3;
  lights = 0;
  escapes = 0;
  collected = 0;
  charges = 1;
  gate: Spot = { x: 240, y: V.top + 14 };
  lantern: Spot | null = null;
  immuneMs = 0;
  pulseMs = 0;
  private lastLantern = -1;
  private nextSpawn = 500;
  private serial = 0;
  private readonly rng: () => number;

  constructor(seed: string, private readonly cfg: ZombieEscapeConfig) {
    super(cfg.sessionDurationSeconds);
    this.rng = createSeededRng(`${seed}:zombie-escape`);
    this.placeLantern();
  }

  input(a: number): void {
    if (this.over) return;
    if (a === 9) {
      if (this.charges === 0 || this.pulseMs > 0) return;
      this.charges -= 1;
      this.pulseMs = 650;
      this.immuneMs = Math.max(this.immuneMs, 400);
      for (const walker of this.walkers) {
        if (distance(walker, this.runner) <= PULSE_RADIUS ** 2) {
          walker.dazzled = 1800;
          const push = unitVector(walker.x - this.runner.x, walker.y - this.runner.y);
          walker.x += push.x * 36;
          walker.y += push.y * 36;
        }
      }
      this.emit('pulse', this.runner.x, this.runner.y);
    } else if (Number.isInteger(a) && a >= 0 && a < DIRS.length) {
      this.direction = a;
    }
  }

  private placeLantern(): void {
    let index = Math.floor(this.rng() * MARKERS.length);
    // Keep every new lantern away from the one just collected and the runner's spawn.
    for (let tries = 0; tries < MARKERS.length; tries += 1) {
      const [x, y] = MARKERS[index]!;
      if (index !== this.lastLantern && distance({ x, y }, this.runner) > 75 ** 2) break;
      index = (index + 1) % MARKERS.length;
    }
    this.lastLantern = index;
    const [x, y] = MARKERS[index]!;
    this.lantern = { x, y };
  }

  private spawnWalker(): void {
    if (this.walkers.length >= 17) return;
    const side = Math.floor(this.rng() * 4);
    const f = 0.1 + this.rng() * 0.8;
    const walker = {
      x: side < 2 ? (side === 0 ? V.edge : V.w - V.edge) : V.w * f,
      y: side >= 2 ? (side === 2 ? V.top : V.bottom) : V.top + (V.bottom - V.top) * f,
      id: this.serial++,
      speed: this.cfg.walkerSpeed * (0.86 + this.rng() * 0.3),
      dazzled: 0,
    };
    // An arrival near the player is redirected to the opposite edge.
    if (distance(walker, this.runner) < 90 ** 2) {
      walker.x = V.w - walker.x;
      walker.y = V.top + V.bottom - walker.y;
    }
    this.walkers.push(walker);
  }

  protected override update(ms: number): void {
    const seconds = ms / 1000;
    const [dx, dy] = DIRS[this.direction]!;
    const speed = this.cfg.runnerSpeed * (dx !== 0 && dy !== 0 ? 0.7071067811865476 : 1);
    const runner = this.runner;
    runner.x = Math.min(V.w - V.edge, Math.max(V.edge, runner.x + dx * speed * seconds));
    runner.y = Math.min(V.bottom, Math.max(V.top, runner.y + dy * speed * seconds));
    this.immuneMs = Math.max(0, this.immuneMs - ms);
    this.pulseMs = Math.max(0, this.pulseMs - ms);

    if (this.lantern && distance(runner, this.lantern) <= 26 ** 2) {
      this.score += 35;
      this.lights += 1;
      this.collected += 1;
      if (this.collected % 2 === 0) this.charges = Math.min(2, this.charges + 1);
      this.emit('light', this.lantern.x, this.lantern.y, 35);
      if (this.lights < this.cfg.lightsPerGate) this.placeLantern();
      else {
        this.lantern = null;
        this.gate.x = GATES[Math.floor(this.rng() * GATES.length)]!;
        this.emit('gate', this.gate.x, this.gate.y);
      }
    } else if (!this.lantern && distance(runner, this.gate) <= 27 ** 2) {
      this.escapes += 1;
      this.score += 160;
      this.emit('escape', this.gate.x, this.gate.y, 160);
      this.lights = 0;
      this.walkers.length = 0;
      this.nextSpawn = this.elapsedMs + 650;
      runner.x = V.w / 2;
      runner.y = V.bottom - 25;
      this.placeLantern();
    }

    if (this.elapsedMs >= this.nextSpawn) {
      this.spawnWalker();
      this.nextSpawn += Math.max(730, this.cfg.spawnSeconds * 1000 - this.escapes * 180);
    }

    for (const walker of this.walkers) {
      if (walker.dazzled > 0) {
        walker.dazzled = Math.max(0, walker.dazzled - ms);
        continue;
      }
      const move = unitVector(runner.x - walker.x, runner.y - walker.y);
      const stride = seconds * walker.speed;
      walker.x += move.x * stride;
      walker.y += move.y * stride;
      if (this.immuneMs === 0 && distance(runner, walker) < 26 ** 2) {
        this.lives -= 1;
        this.immuneMs = 1600;
        walker.dazzled = 850;
        this.emit('bump', runner.x, runner.y);
        if (this.lives === 0) {
          this.end();
          return;
        }
      }
    }
  }

  summary(): Record<string, unknown> {
    return { lanterns: this.collected, escapes: this.escapes, livesRemaining: this.lives };
  }
}

export const ZOMBIE_ESCAPE = defineTickGame<ZombieEscapeConfig, ZombieEscapeSim>({
  meta: {
    id: 'zombie-escape',
    name: 'Zombie Escape',
    category: 'racing',
    description: 'Run through a moonlit garden, light the exit lanterns and slip past a wandering pumpkin-headed horde.',
    instructions: 'Each lantern is worth 35 points. Collect the marked number to open an exit, then reach the arch for 160 points and a fresh garden. Every second lantern restores one flash charge, up to two. A flash briefly stops nearby walkers. Three bumps end the run.',
    controls: 'Drag the on-screen stick or use arrows or WASD to run. Tap Flash or press Space to stop nearby walkers.',
    displayOrder: 48,
    engineVersion: '1.0.0',
    width: V.w,
    height: V.h,
    inputBounds: { aMax: 9, xMax: 0, yMax: 0 },
    maxInputsPerSecond: 9,
    session: { def: 180, min: 180, max: 180 },
    targetScoreByFee: [1515, 2960, 3923, 5200],
    params: {
      runnerSpeed: { kind: 'int', min: 125, max: 230, def: 169, label: 'Runner speed' },
      walkerSpeed: { kind: 'int', min: 55, max: 130, def: 91, label: 'Walker speed' },
      spawnSeconds: { kind: 'num', min: 1.1, max: 4.0, def: 2.1, label: 'Seconds between walkers' },
      lightsPerGate: { kind: 'int', min: 3, max: 6, def: 4, label: 'Lanterns per exit' },
    },
  },
  create: (seed, cfg) => new ZombieEscapeSim(seed, cfg),
  bot: (sim, rng) => {
    if (sim.elapsedMs % 140 !== 0) return null;
    const active = sim.walkers.filter((walker) => walker.dazzled === 0);
    if (sim.charges > 0 && active.some((walker) => distance(walker, sim.runner) < 53 ** 2) && rng() > 0.18) return [9];
    const target = sim.lantern ?? sim.gate;
    let best = Infinity;
    let direction = 0;
    for (let i = 1; i < DIRS.length; i += 1) {
      const [dx, dy] = DIRS[i]!;
      const next = {
        x: Math.min(V.w - V.edge, Math.max(V.edge, sim.runner.x + dx * 30)),
        y: Math.min(V.bottom, Math.max(V.top, sim.runner.y + dy * 30)),
      };
      let cost = distance(next, target);
      for (const walker of active) cost += 4500000 / (distance(walker, next) + 340);
      cost += rng() * 1400;
      if (cost < best) {
        best = cost;
        direction = i;
      }
    }
    return direction === sim.direction ? null : [direction];
  },
});
