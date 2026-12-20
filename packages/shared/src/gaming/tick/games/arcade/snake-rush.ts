import { createSeededRng } from '../../../rng.js';
import { defineTickGame, TickSimBase, TICK_STEP_MS, type TickConfigBase } from '../../tick-core.js';
import { ArcadeInputMeter } from './arcade-input-meter.js';

export interface SnakeRushConfig extends TickConfigBase {
  startStepMs: number;
  minStepMs: number;
  speedupMs: number;
  fruitsPerLevel: number;
  rocksPerLevel: number;
  goldenEvery: number;
  goldenLifeSeconds: number;
}

export const SNAKE_RUSH_COLS = 20;
export const SNAKE_RUSH_ROWS = 28;
export const SNAKE_RUSH_CELL = 20;
/** a: 0 up, 1 right, 2 down, 3 left. */
export const SNAKE_RUSH_DX = [0, 1, 0, -1] as const;
export const SNAKE_RUSH_DY = [-1, 0, 1, 0] as const;
const COMBO_WINDOW_MS = 3500;
const MAX_ROCKS = 14;

export interface SnakeRushCell {
  x: number;
  y: number;
}

/** Grid snake: steer with direction inputs, eat seeded fruit, avoid walls, rocks and yourself. */
export class SnakeRushSim extends TickSimBase {
  readonly cols = SNAKE_RUSH_COLS;
  readonly rows = SNAKE_RUSH_ROWS;
  body: SnakeRushCell[] = [];
  /** Body positions before the latest move (same length as `body`), for smooth client interpolation. */
  prevBody: SnakeRushCell[] = [];
  dir = 1;
  queue: number[] = [];
  food: SnakeRushCell = { x: 0, y: 0 };
  gold: (SnakeRushCell & { expiresMs: number; bornMs: number }) | null = null;
  rocks: SnakeRushCell[] = [];
  level = 1;
  eaten = 0;
  goldenEaten = 0;
  combo = 0;
  bestCombo = 0;
  lastEatMs = -100_000;
  stepMs: number;
  moveAcc = 0;
  moves = 0;
  dead = false;
  readonly meter = new ArcadeInputMeter();
  private grow = 0;
  private readonly rng: () => number;

  constructor(seed: string, private readonly cfg: SnakeRushConfig) {
    super(cfg.sessionDurationSeconds);
    this.rng = createSeededRng(`${seed}:snake-rush`);
    this.stepMs = cfg.startStepMs;
    const cy = Math.floor(this.rows / 2) + 2;
    for (let i = 0; i < 4; i += 1) this.body.push({ x: 6 - i, y: cy });
    this.prevBody = this.body.map((c) => ({ ...c }));
    this.food = this.freeCell(3);
  }

  private occupied(x: number, y: number, ignoreTail = false): boolean {
    const n = ignoreTail && this.grow === 0 ? this.body.length - 1 : this.body.length;
    for (let i = 0; i < n; i += 1) {
      const c = this.body[i]!;
      if (c.x === x && c.y === y) return true;
    }
    for (const r of this.rocks) if (r.x === x && r.y === y) return true;
    return false;
  }

  /** Seeded free cell, at least `minDist` (Manhattan) from the head and not on fruit. */
  private freeCell(minDist: number): SnakeRushCell {
    const head = this.body[0]!;
    const cand: number[] = [];
    for (let y = 0; y < this.rows; y += 1) {
      for (let x = 0; x < this.cols; x += 1) {
        if (this.occupied(x, y)) continue;
        if (Math.abs(x - head.x) + Math.abs(y - head.y) < minDist) continue;
        if (this.food && this.food.x === x && this.food.y === y && this.moves > 0) continue;
        if (this.gold && this.gold.x === x && this.gold.y === y) continue;
        cand.push(y * this.cols + x);
      }
    }
    if (cand.length === 0) return { x: -1, y: -1 };
    const idx = cand[Math.floor(this.rng() * cand.length)]!;
    return { x: idx % this.cols, y: Math.floor(idx / this.cols) };
  }

  /** Direction the snake will be heading after the queued turns. */
  plannedDir(): number {
    return this.queue.length ? this.queue[this.queue.length - 1]! : this.dir;
  }

  /** True when the next 20ms step will advance the snake one cell. */
  movesNextStep(): boolean {
    return this.moveAcc + TICK_STEP_MS >= this.stepMs;
  }

  input(a: number): void {
    this.meter.note(this.elapsedMs);
    if (this.over || a < 0 || a > 3 || this.queue.length >= 2) return;
    const last = this.plannedDir();
    if (a === last || (a + 2) % 4 === last) return;
    this.queue.push(a);
    this.emit('turn', a);
  }

  protected override update(ms: number): void {
    if (this.gold && this.elapsedMs >= this.gold.expiresMs) {
      this.emit('goldGone', this.gold.x, this.gold.y);
      this.gold = null;
    }
    this.moveAcc += ms;
    while (this.moveAcc >= this.stepMs && !this.over) {
      this.moveAcc -= this.stepMs;
      this.advance();
    }
  }

  private advance(): void {
    if (this.queue.length) this.dir = this.queue.shift()!;
    const head = this.body[0]!;
    const nx = head.x + SNAKE_RUSH_DX[this.dir]!;
    const ny = head.y + SNAKE_RUSH_DY[this.dir]!;
    if (nx < 0 || ny < 0 || nx >= this.cols || ny >= this.rows || this.occupied(nx, ny, true)) {
      this.dead = true;
      this.emit('die', head.x, head.y);
      this.end();
      return;
    }
    this.prevBody = this.body.map((c) => ({ ...c }));
    this.body.unshift({ x: nx, y: ny });
    if (this.grow > 0) {
      this.grow -= 1;
      // the new tail segment appears where the old tail was
      this.prevBody.push({ ...this.prevBody[this.prevBody.length - 1]! });
    } else {
      this.body.pop();
    }
    this.moves += 1;

    if (nx === this.food.x && ny === this.food.y) this.eatFruit(nx, ny);
    else if (this.gold && nx === this.gold.x && ny === this.gold.y) this.eatGold(nx, ny);
  }

  private bumpCombo(): void {
    this.combo = this.elapsedMs - this.lastEatMs <= COMBO_WINDOW_MS ? Math.min(5, this.combo + 1) : 0;
    this.bestCombo = Math.max(this.bestCombo, this.combo);
    this.lastEatMs = this.elapsedMs;
  }

  private eatFruit(x: number, y: number): void {
    this.bumpCombo();
    const pts = 10 * this.level + 5 * this.combo;
    this.score += pts;
    this.eaten += 1;
    this.grow += 1;
    this.stepMs = Math.max(this.cfg.minStepMs, this.stepMs - this.cfg.speedupMs);
    this.emit('eat', x, y, pts, this.combo > 0 ? `x${this.combo + 1}` : undefined);
    if (this.eaten % this.cfg.fruitsPerLevel === 0) this.levelUp();
    if (this.eaten % this.cfg.goldenEvery === 0 && !this.gold) {
      const c = this.freeCell(5);
      if (c.x >= 0) {
        this.gold = { ...c, bornMs: this.elapsedMs, expiresMs: this.elapsedMs + this.cfg.goldenLifeSeconds * 1000 };
        this.emit('goldSpawn', c.x, c.y);
      }
    }
    this.food = this.freeCell(3);
    if (this.food.x < 0) this.end();
  }

  private eatGold(x: number, y: number): void {
    this.bumpCombo();
    const pts = 50 * this.level;
    this.score += pts;
    this.goldenEaten += 1;
    this.grow += 3;
    this.gold = null;
    this.emit('gold', x, y, pts);
  }

  private levelUp(): void {
    this.level += 1;
    this.emit('level', 0, 0, this.level);
    for (let i = 0; i < this.cfg.rocksPerLevel && this.rocks.length < MAX_ROCKS; i += 1) {
      const c = this.freeCell(6);
      if (c.x < 0) break;
      // keep rocks off the outer ring so the edges stay a usable lane
      if (c.x === 0 || c.y === 0 || c.x === this.cols - 1 || c.y === this.rows - 1) continue;
      this.rocks.push(c);
      this.emit('rock', c.x, c.y);
    }
  }

  summary(): Record<string, unknown> {
    return { eaten: this.eaten, golden: this.goldenEaten, length: this.body.length, level: this.level, bestCombo: this.bestCombo };
  }
}

// ---------------- reference bot (verification only) ----------------

function snakeRushBlocked(sim: SnakeRushSim, x: number, y: number): boolean {
  if (x < 0 || y < 0 || x >= sim.cols || y >= sim.rows) return true;
  for (let i = 0; i < sim.body.length - 1; i += 1) {
    const c = sim.body[i]!;
    if (c.x === x && c.y === y) return true;
  }
  for (const r of sim.rocks) if (r.x === x && r.y === y) return true;
  return false;
}

function snakeRushFlood(sim: SnakeRushSim, sx: number, sy: number, cap: number): number {
  const seen = new Uint8Array(sim.cols * sim.rows);
  const stack = [sy * sim.cols + sx];
  seen[stack[0]!] = 1;
  let n = 0;
  while (stack.length && n < cap) {
    const i = stack.pop()!;
    n += 1;
    const x = i % sim.cols;
    const y = Math.floor(i / sim.cols);
    for (let d = 0; d < 4; d += 1) {
      const nx = x + SNAKE_RUSH_DX[d]!;
      const ny = y + SNAKE_RUSH_DY[d]!;
      if (snakeRushBlocked(sim, nx, ny)) continue;
      const j = ny * sim.cols + nx;
      if (seen[j]) continue;
      seen[j] = 1;
      stack.push(j);
    }
  }
  return n;
}

/** First step of a BFS path from the head to (tx,ty), or -1. */
function snakeRushPath(sim: SnakeRushSim, tx: number, ty: number): number {
  const head = sim.body[0]!;
  const cols = sim.cols;
  const first = new Int8Array(cols * sim.rows).fill(-1);
  const seen = new Uint8Array(cols * sim.rows);
  const q: number[] = [];
  seen[head.y * cols + head.x] = 1;
  const cur = sim.plannedDir();
  for (let d = 0; d < 4; d += 1) {
    if ((d + 2) % 4 === cur) continue;
    const nx = head.x + SNAKE_RUSH_DX[d]!;
    const ny = head.y + SNAKE_RUSH_DY[d]!;
    if (snakeRushBlocked(sim, nx, ny)) continue;
    const j = ny * cols + nx;
    seen[j] = 1;
    first[j] = d;
    q.push(j);
  }
  for (let k = 0; k < q.length; k += 1) {
    const i = q[k]!;
    const x = i % cols;
    const y = Math.floor(i / cols);
    if (x === tx && y === ty) return first[i]!;
    for (let d = 0; d < 4; d += 1) {
      const nx = x + SNAKE_RUSH_DX[d]!;
      const ny = y + SNAKE_RUSH_DY[d]!;
      if (snakeRushBlocked(sim, nx, ny)) continue;
      const j = ny * cols + nx;
      if (seen[j]) continue;
      seen[j] = 1;
      first[j] = first[i]!;
      q.push(j);
    }
  }
  return -1;
}

function snakeRushBot(sim: SnakeRushSim, rng: () => number): [number] | null {
  if (!sim.movesNextStep() || sim.queue.length || !sim.meter.room(sim.elapsedMs)) return null;
  const head = sim.body[0]!;
  const cur = sim.plannedDir();
  const need = sim.body.length + 2;
  const options: { d: number; area: number }[] = [];
  for (let d = 0; d < 4; d += 1) {
    if ((d + 2) % 4 === cur) continue;
    const nx = head.x + SNAKE_RUSH_DX[d]!;
    const ny = head.y + SNAKE_RUSH_DY[d]!;
    if (snakeRushBlocked(sim, nx, ny)) continue;
    options.push({ d, area: snakeRushFlood(sim, nx, ny, need) });
  }
  if (options.length === 0) return null;
  let want = -1;
  const roll = rng();
  if (roll < 0.035) {
    // casual slip: pick any non-fatal move at random
    want = options[Math.floor(rng() * options.length)]!.d;
  } else if (roll < 0.3) {
    // greedy: head straight for the fruit, only checking the very next cell
    const t = sim.food;
    let best = Infinity;
    for (const o of options) {
      const dist = Math.abs(head.x + SNAKE_RUSH_DX[o.d]! - t.x) + Math.abs(head.y + SNAKE_RUSH_DY[o.d]! - t.y);
      if (dist < best) {
        best = dist;
        want = o.d;
      }
    }
  } else {
    const goldOk = sim.gold && rng() < 0.8;
    const t = goldOk ? sim.gold! : sim.food;
    const d = snakeRushPath(sim, t.x, t.y);
    const safe = options.find((o) => o.d === d && o.area >= need);
    if (safe) want = d;
    else {
      let best = -1;
      for (const o of options) if (o.area > best) {
        best = o.area;
        want = o.d;
      }
    }
  }
  return want >= 0 && want !== cur ? [want] : null;
}

export const SNAKE_RUSH = defineTickGame<SnakeRushConfig, SnakeRushSim>({
  meta: {
    id: 'snake-rush',
    name: 'Snake Rush',
    category: 'arcade',
    description:
      'A neon snake on a glowing grid. Eat fruit to grow and speed up, chain quick bites for combos and grab golden fruit before it fades — rocks appear as the levels climb.',
    instructions:
      'Swipe, tap beside the head or use the arrow keys to turn. Each fruit is worth 10 x level, plus a combo bonus for eating again within 3.5 seconds. Golden fruit is worth 50 x level but vanishes after a few seconds. Hitting a wall, a rock or your own tail ends the run.',
    controls: 'Swipe, tap beside the head, arrow keys or WASD.',
    displayOrder: 10,
    engineVersion: '1.0.0',
    width: SNAKE_RUSH_COLS * SNAKE_RUSH_CELL,
    height: SNAKE_RUSH_ROWS * SNAKE_RUSH_CELL,
    inputBounds: { aMax: 3, xMax: 0, yMax: 0 },
    session: { def: 180, min: 180, max: 180 },
    targetScoreByFee: [2825, 3725, 4415, 5525],
    params: {
      startStepMs: { kind: 'int', min: 100, max: 220, def: 160, label: 'Starting move interval (ms)' },
      minStepMs: { kind: 'int', min: 50, max: 120, def: 70, label: 'Fastest move interval (ms)' },
      speedupMs: { kind: 'int', min: 0, max: 8, def: 3, label: 'Speed-up per fruit (ms)' },
      fruitsPerLevel: { kind: 'int', min: 3, max: 12, def: 6, label: 'Fruits per level' },
      rocksPerLevel: { kind: 'int', min: 0, max: 3, def: 1, label: 'Rocks added per level' },
      goldenEvery: { kind: 'int', min: 3, max: 12, def: 5, label: 'Golden fruit every N fruits' },
      goldenLifeSeconds: { kind: 'int', min: 3, max: 12, def: 6, label: 'Golden fruit lifetime (s)' },
    },
  },
  create: (seed, cfg) => new SnakeRushSim(seed, cfg),
  bot: snakeRushBot,
});
