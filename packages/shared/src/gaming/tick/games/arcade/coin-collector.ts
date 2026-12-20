import { detCos, detSin, unitVector } from '../../../det-math.js';
import { createSeededRng } from '../../../rng.js';
import { defineTickGame, TickSimBase, type TickConfigBase } from '../../tick-core.js';
import { ArcadeInputMeter } from './arcade-input-meter.js';

export interface CoinCollectorConfig extends TickConfigBase {
  playerSpeed: number;
  lives: number;
  coinsOnField: number;
  startEnemies: number;
  maxEnemies: number;
  enemyEverySeconds: number;
  chaserSpeed: number;
  powerUpEverySeconds: number;
}

export const COIN_COLLECTOR_W = 360;
export const COIN_COLLECTOR_H = 560;
export const COIN_COLLECTOR_R = 13;
export const COIN_COLLECTOR_ENEMY_R = 14;
export const COIN_COLLECTOR_DIRS = 32;
/** a: 0 stop, 1 move toward direction x (0..31, 0 = right, clockwise in screen space). */
export const COIN_COLLECTOR_ACTION = { stop: 0, move: 1 } as const;
const MARGIN = 18;
const COIN_R = 9;
const CHAIN_MS = 2000;
const INVULN_MS = 1600;
const WARN_MS = 1000;

/** Unit vector for a direction index (deterministic table-based trig). */
export function coinCollectorDir(i: number): { x: number; y: number } {
  const a = (i * 2 * Math.PI) / COIN_COLLECTOR_DIRS;
  return { x: detCos(a), y: detSin(a) };
}

export type CoinCollectorEnemyKind = 'patrol' | 'chaser' | 'bouncer';
export type CoinCollectorPowerKind = 'magnet' | 'shield' | 'freeze' | 'gem';

export interface CoinCollectorEnemy {
  id: number;
  kind: CoinCollectorEnemyKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** Patrol waypoints. */
  ax: number;
  ay: number;
  bx: number;
  by: number;
  toB: boolean;
  activeAt: number;
}

export interface CoinCollectorItem {
  id: number;
  x: number;
  y: number;
  kind?: CoinCollectorPowerKind;
  expiresMs?: number;
}

/** Top-down arena: steer to scoop up coins and power-ups while seeded patrollers and chasers close in. */
export class CoinCollectorSim extends TickSimBase {
  x = COIN_COLLECTOR_W / 2;
  y = COIN_COLLECTOR_H / 2 + 60;
  /** -1 = standing still, else direction index. */
  dir = -1;
  lives: number;
  coinsTaken = 0;
  chain = 0;
  lastCoinMs = -10_000;
  hurtUntil = -1;
  magnetUntil = -1;
  shieldUntil = -1;
  freezeUntil = -1;
  coins: CoinCollectorItem[] = [];
  power: CoinCollectorItem | null = null;
  enemies: CoinCollectorEnemy[] = [];
  readonly meter = new ArcadeInputMeter();
  private nextId = 1;
  private nextEnemyMs: number;
  private nextPowerMs: number;
  private readonly rng: () => number;

  constructor(seed: string, private readonly cfg: CoinCollectorConfig) {
    super(cfg.sessionDurationSeconds);
    this.rng = createSeededRng(`${seed}:coin-collector`);
    this.lives = cfg.lives;
    for (let i = 0; i < cfg.coinsOnField; i += 1) this.coins.push(this.place(70));
    for (let i = 0; i < cfg.startEnemies; i += 1) this.spawnEnemy(0);
    this.nextEnemyMs = cfg.enemyEverySeconds * 1000;
    this.nextPowerMs = cfg.powerUpEverySeconds * 1000;
  }

  private place(minDist: number): CoinCollectorItem {
    let x = 0;
    let y = 0;
    for (let tries = 0; tries < 12; tries += 1) {
      x = Math.round(MARGIN + 14 + this.rng() * (COIN_COLLECTOR_W - 2 * MARGIN - 28));
      y = Math.round(MARGIN + 14 + this.rng() * (COIN_COLLECTOR_H - 2 * MARGIN - 28));
      const dx = x - this.x;
      const dy = y - this.y;
      if (dx * dx + dy * dy >= minDist * minDist) break;
    }
    return { id: this.nextId++, x, y };
  }

  private spawnEnemy(delayMs: number): void {
    const n = this.enemies.length;
    const kind: CoinCollectorEnemyKind = n % 3 === 0 ? 'patrol' : n % 3 === 1 ? 'chaser' : 'bouncer';
    const p = this.place(190);
    const q = this.place(0);
    const d = coinCollectorDir(Math.floor(this.rng() * COIN_COLLECTOR_DIRS));
    const sp = kind === 'bouncer' ? 110 : 0;
    this.enemies.push({
      id: this.nextId++,
      kind,
      x: p.x,
      y: p.y,
      vx: d.x * sp,
      vy: d.y * sp,
      ax: p.x,
      ay: p.y,
      bx: q.x,
      by: q.y,
      toB: true,
      activeAt: this.elapsedMs + delayMs,
    });
    this.emit('enemyWarn', p.x, p.y, n, kind);
  }

  input(a: number, x: number): void {
    this.meter.note(this.elapsedMs);
    if (this.over) return;
    if (a === COIN_COLLECTOR_ACTION.stop) this.dir = -1;
    else if (a === COIN_COLLECTOR_ACTION.move) this.dir = Math.max(0, Math.min(COIN_COLLECTOR_DIRS - 1, Math.round(x)));
  }

  /** 0 → 1 over the first ~90 seconds. */
  difficulty(): number {
    return Math.min(1, this.elapsedMs / 90_000);
  }

  protected override update(ms: number): void {
    const dt = ms / 1000;
    const k = this.difficulty();
    if (this.dir >= 0) {
      const d = coinCollectorDir(this.dir);
      this.x += d.x * this.cfg.playerSpeed * dt;
      this.y += d.y * this.cfg.playerSpeed * dt;
    }
    this.x = Math.max(MARGIN + COIN_COLLECTOR_R, Math.min(COIN_COLLECTOR_W - MARGIN - COIN_COLLECTOR_R, this.x));
    this.y = Math.max(MARGIN + COIN_COLLECTOR_R, Math.min(COIN_COLLECTOR_H - MARGIN - COIN_COLLECTOR_R, this.y));

    // spawns
    if (this.elapsedMs >= this.nextEnemyMs) {
      this.nextEnemyMs += this.cfg.enemyEverySeconds * 1000;
      if (this.enemies.length < this.cfg.maxEnemies) this.spawnEnemy(WARN_MS);
    }
    if (this.elapsedMs >= this.nextPowerMs) {
      this.nextPowerMs += this.cfg.powerUpEverySeconds * 1000;
      const kinds: CoinCollectorPowerKind[] = ['magnet', 'shield', 'freeze', 'gem'];
      const p = this.place(110);
      this.power = { ...p, kind: kinds[Math.floor(this.rng() * kinds.length)]!, expiresMs: this.elapsedMs + 8000 };
      this.emit('powerSpawn', p.x, p.y, 0, this.power.kind);
    }
    if (this.power && this.elapsedMs >= (this.power.expiresMs ?? 0)) this.power = null;

    // magnet pulls coins in
    const magnet = this.elapsedMs < this.magnetUntil;
    for (const c of this.coins) {
      const dx = this.x - c.x;
      const dy = this.y - c.y;
      if (magnet && dx * dx + dy * dy < 140 * 140) {
        const u = unitVector(dx, dy);
        c.x += u.x * 260 * dt;
        c.y += u.y * 260 * dt;
      }
    }

    // pickups
    const rr = (COIN_COLLECTOR_R + COIN_R) * (COIN_COLLECTOR_R + COIN_R);
    for (let i = 0; i < this.coins.length; i += 1) {
      const c = this.coins[i]!;
      const dx = this.x - c.x;
      const dy = this.y - c.y;
      if (dx * dx + dy * dy > rr) continue;
      this.chain = this.elapsedMs - this.lastCoinMs <= CHAIN_MS ? Math.min(8, this.chain + 1) : 0;
      this.lastCoinMs = this.elapsedMs;
      const pts = 10 + 5 * Math.min(4, this.chain);
      this.score += pts;
      this.coinsTaken += 1;
      this.emit('coin', Math.round(c.x), Math.round(c.y), pts, this.chain > 0 ? `x${this.chain + 1}` : undefined);
      this.coins[i] = this.place(90);
    }
    if (this.power) {
      const dx = this.x - this.power.x;
      const dy = this.y - this.power.y;
      if (dx * dx + dy * dy <= (COIN_COLLECTOR_R + 13) * (COIN_COLLECTOR_R + 13)) this.takePower(this.power);
    }

    // enemies
    const frozen = this.elapsedMs < this.freezeUntil;
    const chaseSpeed = this.cfg.chaserSpeed * (0.75 + 0.35 * k);
    const patrolSpeed = 80 + 50 * k;
    for (const e of this.enemies) {
      if (this.elapsedMs < e.activeAt || frozen) continue;
      if (e.kind === 'chaser') {
        const u = unitVector(this.x - e.x, this.y - e.y);
        e.vx = u.x * chaseSpeed;
        e.vy = u.y * chaseSpeed;
      } else if (e.kind === 'patrol') {
        const tx = e.toB ? e.bx : e.ax;
        const ty = e.toB ? e.by : e.ay;
        const dx = tx - e.x;
        const dy = ty - e.y;
        if (dx * dx + dy * dy < 16) e.toB = !e.toB;
        const u = unitVector(dx, dy);
        e.vx = u.x * patrolSpeed;
        e.vy = u.y * patrolSpeed;
      }
      e.x += e.vx * dt * (e.kind === 'bouncer' ? 1 + 0.4 * k : 1);
      e.y += e.vy * dt * (e.kind === 'bouncer' ? 1 + 0.4 * k : 1);
      const lo = MARGIN + COIN_COLLECTOR_ENEMY_R;
      const hiX = COIN_COLLECTOR_W - lo;
      const hiY = COIN_COLLECTOR_H - lo;
      if (e.x < lo || e.x > hiX) {
        e.vx = -e.vx;
        e.x = Math.max(lo, Math.min(hiX, e.x));
      }
      if (e.y < lo || e.y > hiY) {
        e.vy = -e.vy;
        e.y = Math.max(lo, Math.min(hiY, e.y));
      }
    }
    if (this.elapsedMs >= this.hurtUntil) {
      const hit = (COIN_COLLECTOR_R + COIN_COLLECTOR_ENEMY_R - 4) * (COIN_COLLECTOR_R + COIN_COLLECTOR_ENEMY_R - 4);
      for (const e of this.enemies) {
        if (this.elapsedMs < e.activeAt) continue;
        const dx = this.x - e.x;
        const dy = this.y - e.y;
        if (dx * dx + dy * dy > hit) continue;
        if (this.elapsedMs < this.shieldUntil) {
          this.shieldUntil = -1;
          this.hurtUntil = this.elapsedMs + 800;
          this.emit('shieldPop', Math.round(this.x), Math.round(this.y));
          break;
        }
        this.lives -= 1;
        this.chain = 0;
        this.hurtUntil = this.elapsedMs + INVULN_MS;
        this.emit('hurt', Math.round(this.x), Math.round(this.y), this.lives);
        if (this.lives <= 0) this.end();
        break;
      }
    }
  }

  private takePower(p: CoinCollectorItem): void {
    this.power = null;
    let pts = 0;
    if (p.kind === 'magnet') this.magnetUntil = this.elapsedMs + 6000;
    else if (p.kind === 'shield') this.shieldUntil = this.elapsedMs + 9000;
    else if (p.kind === 'freeze') this.freezeUntil = this.elapsedMs + 4000;
    else {
      pts = 50;
      this.score += pts;
    }
    this.emit('power', p.x, p.y, pts, p.kind);
  }

  summary(): Record<string, unknown> {
    return { coins: this.coinsTaken, lives: this.lives, enemies: this.enemies.length };
  }
}

// ---------------- reference bot (verification only) ----------------

const COIN_COLLECTOR_TABLE = Array.from({ length: COIN_COLLECTOR_DIRS }, (_, i) => coinCollectorDir(i));

function coinCollectorBot(sim: CoinCollectorSim, rng: () => number): [number, number?] | null {
  if (sim.over || sim.elapsedMs % 100 !== 0 || !sim.meter.room(sim.elapsedMs)) return null;
  if (rng() < 0.15) return null; // reaction lag
  // target: power-up if close, else the nearest coin
  let tx = sim.x;
  let ty = sim.y;
  let best = Infinity;
  for (const c of sim.coins) {
    const d = (c.x - sim.x) ** 2 + (c.y - sim.y) ** 2;
    if (d < best) {
      best = d;
      tx = c.x;
      ty = c.y;
    }
  }
  if (sim.power && (sim.power.x - sim.x) ** 2 + (sim.power.y - sim.y) ** 2 < 160 * 160) {
    tx = sim.power.x;
    ty = sim.power.y;
  }
  const to = unitVector(tx - sim.x, ty - sim.y);
  let vx = to.x;
  let vy = to.y;
  const frozen = sim.elapsedMs < sim.freezeUntil;
  if (!frozen) {
    for (const e of sim.enemies) {
      const dx = sim.x - e.x;
      const dy = sim.y - e.y;
      const d2 = dx * dx + dy * dy;
      if (d2 > 95 * 95) continue;
      const u = unitVector(dx, dy);
      const w = (95 * 95) / Math.max(200, d2);
      vx += u.x * w * 0.55;
      vy += u.y * w * 0.55;
    }
  }
  // keep off the walls a little
  if (sim.x < 50) vx += 0.6;
  if (sim.x > COIN_COLLECTOR_W - 50) vx -= 0.6;
  if (sim.y < 50) vy += 0.6;
  if (sim.y > COIN_COLLECTOR_H - 50) vy -= 0.6;
  let dir = 0;
  let dot = -Infinity;
  for (let i = 0; i < COIN_COLLECTOR_DIRS; i += 1) {
    const t = COIN_COLLECTOR_TABLE[i]!;
    const d = t.x * vx + t.y * vy;
    if (d > dot) {
      dot = d;
      dir = i;
    }
  }
  if (rng() < 0.25) dir = (dir + (rng() < 0.5 ? 2 : COIN_COLLECTOR_DIRS - 2)) % COIN_COLLECTOR_DIRS;
  if (dir === sim.dir) return null;
  return [COIN_COLLECTOR_ACTION.move, dir];
}

export const COIN_COLLECTOR = defineTickGame<CoinCollectorConfig, CoinCollectorSim>({
  meta: {
    id: 'coin-collector',
    name: 'Coin Collector',
    category: 'arcade',
    description:
      'Dash around a glowing vault floor scooping up coins while patrol drones, chasers and bouncing cubes close in. Chain pickups for bonus points and grab magnets, shields and freeze crystals.',
    instructions:
      'Drag anywhere to use the floating joystick, or steer with the arrow keys / WASD. Coins are worth 10, plus up to +20 when you chain them within 2 seconds. Power-ups: magnet pulls coins in, shield blocks one hit, freeze stops enemies, gem = 50 points. Touching an enemy costs a life; more enemies join over time.',
    controls: 'Drag (floating joystick), arrow keys or WASD.',
    displayOrder: 15,
    engineVersion: '1.0.0',
    width: COIN_COLLECTOR_W,
    height: COIN_COLLECTOR_H,
    inputBounds: { aMax: 1, xMax: COIN_COLLECTOR_DIRS - 1, yMax: 0 },
    // max 240 s: drag-steered inputs carry x, so this keeps the worst-case payload under the API budget
    session: { def: 180, min: 180, max: 180 },
    targetScoreByFee: [1780, 2315, 2588, 2875],
    params: {
      playerSpeed: { kind: 'int', min: 120, max: 260, def: 175, label: 'Player speed (px/s)' },
      lives: { kind: 'int', min: 1, max: 5, def: 3, label: 'Lives' },
      coinsOnField: { kind: 'int', min: 2, max: 8, def: 4, label: 'Coins on the field' },
      startEnemies: { kind: 'int', min: 1, max: 4, def: 2, label: 'Starting enemies' },
      maxEnemies: { kind: 'int', min: 2, max: 9, def: 7, label: 'Maximum enemies' },
      enemyEverySeconds: { kind: 'int', min: 8, max: 40, def: 18, label: 'New enemy every (s)' },
      chaserSpeed: { kind: 'int', min: 60, max: 180, def: 110, label: 'Chaser speed (px/s)' },
      powerUpEverySeconds: { kind: 'int', min: 6, max: 30, def: 12, label: 'Power-up every (s)' },
    },
  },
  create: (seed, cfg) => new CoinCollectorSim(seed, cfg),
  bot: coinCollectorBot,
});
