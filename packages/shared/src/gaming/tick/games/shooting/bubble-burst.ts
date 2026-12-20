import { unitVector } from '../../../det-math.js';
import { createSeededRng } from '../../../rng.js';
import { defineTickGame, TickSimBase, type TickConfigBase } from '../../tick-core.js';
import { SHOOT_ANG_N, SHOOT_COS, SHOOT_SIN } from './shooting-common.js';

export interface BubbleBurstConfig extends TickConfigBase {
  colorCount: number;
  startRows: number;
  ceilingSeconds: number;
  bubbleSpeed: number;
  clearBonus: number;
}

/** a=0 fire toward (x,y); a=1 swap current and next bubble. */
export const BUBBLE_BURST_ACT = { fire: 0, swap: 1 } as const;

export const BB_W = 480;
export const BB_H = 640;
export const BB_R = 16;
export const BB_D = 32;
export const BB_ROW_H = 28;
export const BB_LEFT = 16;
export const BB_RIGHT = 464;
export const BB_TOP0 = 44;
export const BB_SHOOTER_X = 240;
export const BB_SHOOTER_Y = 590;
export const BB_DANGER_Y = 548;
export const BB_MAX_ROWS = 20;
const SUBSTEPS = 4;
const HIT_D2 = (BB_D * 0.86) * (BB_D * 0.86);

export interface BubbleBurstFlying {
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: number;
}

export interface BubbleBurstTrace {
  r: number;
  c: number;
  /** Bounce points plus the final position (for the aim guide). */
  path: number[];
}

export const bbCols = (r: number): number => (r % 2 === 1 ? 13 : 14);
export const bbCellX = (r: number, c: number): number => BB_LEFT + BB_R + c * BB_D + (r % 2 === 1 ? BB_R : 0);

function neighbours(r: number, c: number): [number, number][] {
  const odd = r % 2 === 1;
  const out: [number, number][] = [
    [r, c - 1],
    [r, c + 1],
  ];
  if (odd) out.push([r - 1, c], [r - 1, c + 1], [r + 1, c], [r + 1, c + 1]);
  else out.push([r - 1, c - 1], [r - 1, c], [r + 1, c - 1], [r + 1, c]);
  return out.filter(([rr, cc]) => rr >= 0 && rr < BB_MAX_ROWS && cc >= 0 && cc < bbCols(rr));
}

/** Hex-grid bubble shooter: bank shots off the walls, pop groups of 3+, drop what hangs loose. */
export class BubbleBurstSim extends TickSimBase {
  /** grid[r][c]: 0 empty, 1..colorCount colour. */
  grid: number[][] = [];
  topY = BB_TOP0;
  current = 1;
  next = 1;
  flying: BubbleBurstFlying | null = null;
  ceilingMs: number;
  ceilingEvery: number;
  ceilingDrops = 0;
  streak = 0;
  bestStreak = 0;
  shots = 0;
  popped = 0;
  dropped = 0;
  clears = 0;
  overflow = false;
  /** Sim time of the last landing (for pacing / UI). */
  lastLandMs = 0;
  private readonly rng: () => number;

  constructor(seed: string, private readonly cfg: BubbleBurstConfig) {
    super(cfg.sessionDurationSeconds);
    this.rng = createSeededRng(`${seed}:bubble-burst`);
    this.ceilingEvery = cfg.ceilingSeconds * 1000;
    this.ceilingMs = this.ceilingEvery;
    this.fillBoard();
    this.current = this.pickColor();
    this.next = this.pickColor();
  }

  cellY(r: number): number {
    return this.topY + BB_R + r * BB_ROW_H;
  }

  private fillBoard(): void {
    this.grid = [];
    for (let r = 0; r < BB_MAX_ROWS; r += 1) this.grid.push(new Array(bbCols(r)).fill(0));
    const k = this.cfg.colorCount;
    // Each refill adds a row (progression), capped well above the danger line.
    const rows = Math.min(10, this.cfg.startRows + this.clears);
    for (let r = 0; r < rows; r += 1) {
      for (let c = 0; c < bbCols(r); c += 1) {
        let col = 1 + Math.floor(this.rng() * k);
        // Mild clustering so boards feel designed rather than noisy.
        const roll = this.rng();
        if (roll < 0.22 && c > 0) col = this.grid[r]![c - 1]!;
        else if (roll < 0.36 && r > 0) col = this.grid[r - 1]![Math.min(c, bbCols(r - 1) - 1)]!;
        this.grid[r]![c] = col;
      }
    }
  }

  /** Colours still on the board (fallback: all colours). */
  private pickColor(): number {
    const present: number[] = [];
    for (const row of this.grid) for (const v of row) if (v > 0 && !present.includes(v)) present.push(v);
    present.sort((a, b) => a - b);
    if (present.length === 0) return 1 + Math.floor(this.rng() * this.cfg.colorCount);
    return present[Math.floor(this.rng() * present.length)]!;
  }

  get bubbleCount(): number {
    let n = 0;
    for (const row of this.grid) for (const v of row) if (v > 0) n += 1;
    return n;
  }

  input(a: number, x: number, y: number): void {
    if (this.over) return;
    if (a === 1) {
      if (this.flying) return;
      const t = this.current;
      this.current = this.next;
      this.next = t;
      this.emit('swap');
      return;
    }
    if (a !== 0 || this.flying) return;
    const dir = this.aimDir(x, y);
    if (!dir) return;
    const sp = this.cfg.bubbleSpeed;
    this.flying = { x: BB_SHOOTER_X, y: BB_SHOOTER_Y, vx: dir.x * sp, vy: dir.y * sp, color: this.current };
    this.current = this.next;
    this.next = this.pickColor();
    this.shots += 1;
    this.emit('fire', BB_SHOOTER_X, BB_SHOOTER_Y);
  }

  /** Normalised upward direction toward (x,y), or null if the aim is too flat. */
  aimDir(x: number, y: number): { x: number; y: number } | null {
    const u = unitVector(x - BB_SHOOTER_X, y - BB_SHOOTER_Y);
    if (u.y > -0.12) return null;
    return u;
  }

  /** Moves a bubble by one sub-step; returns 1 on wall bounce. Pure apart from `b`. */
  private moveSub(b: BubbleBurstFlying, dt: number): number {
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    if (b.x < BB_LEFT + BB_R) {
      b.x = 2 * (BB_LEFT + BB_R) - b.x;
      b.vx = -b.vx;
      return 1;
    }
    if (b.x > BB_RIGHT - BB_R) {
      b.x = 2 * (BB_RIGHT - BB_R) - b.x;
      b.vx = -b.vx;
      return 1;
    }
    return 0;
  }

  /** True when the bubble touches the ceiling or a resting bubble. Read-only. */
  private touches(b: BubbleBurstFlying): boolean {
    if (b.y - BB_R <= this.topY) return true;
    const r0 = Math.floor((b.y - this.topY - BB_R) / BB_ROW_H);
    for (let r = Math.max(0, r0 - 1); r <= Math.min(BB_MAX_ROWS - 1, r0 + 1); r += 1) {
      const row = this.grid[r]!;
      const cy = this.cellY(r);
      for (let c = 0; c < row.length; c += 1) {
        if (!row[c]) continue;
        const dx = bbCellX(r, c) - b.x;
        const dy = cy - b.y;
        if (dx * dx + dy * dy < HIT_D2) return true;
      }
    }
    return false;
  }

  /** Nearest free cell for a bubble stopped at (x,y). Read-only. */
  private snapCell(x: number, y: number): [number, number] {
    const r0 = Math.max(0, Math.min(BB_MAX_ROWS - 1, Math.round((y - this.topY - BB_R) / BB_ROW_H)));
    let best: [number, number] | null = null;
    let bestD = Infinity;
    for (let r = Math.max(0, r0 - 1); r <= Math.min(BB_MAX_ROWS - 1, r0 + 1); r += 1) {
      const cy = this.cellY(r);
      for (let c = 0; c < bbCols(r); c += 1) {
        if (this.grid[r]![c]) continue;
        const attached = r === 0 || neighbours(r, c).some(([rr, cc]) => this.grid[rr]![cc]! > 0);
        if (!attached) continue;
        const dx = bbCellX(r, c) - x;
        const dy = cy - y;
        const d = dx * dx + dy * dy;
        if (d < bestD) {
          bestD = d;
          best = [r, c];
        }
      }
    }
    if (best) return best;
    // Fallback: closest empty cell of the nearest row.
    let c = 0;
    let bd = Infinity;
    for (let cc = 0; cc < bbCols(r0); cc += 1) {
      const d = Math.abs(bbCellX(r0, cc) - x);
      if (!this.grid[r0]![cc] && d < bd) {
        bd = d;
        c = cc;
      }
    }
    return [r0, c];
  }

  /** Predicts where a shot toward (x,y) lands, without changing any state (aim guide / bot). */
  traceShot(x: number, y: number): BubbleBurstTrace | null {
    const dir = this.aimDir(x, y);
    if (!dir) return null;
    const sp = this.cfg.bubbleSpeed;
    const b: BubbleBurstFlying = { x: BB_SHOOTER_X, y: BB_SHOOTER_Y, vx: dir.x * sp, vy: dir.y * sp, color: 0 };
    const path: number[] = [];
    const dt = 0.02 / SUBSTEPS;
    for (let i = 0; i < 2000; i += 1) {
      if (this.moveSub(b, dt)) path.push(b.x, b.y);
      if (this.touches(b)) {
        path.push(b.x, b.y);
        const [r, c] = this.snapCell(b.x, b.y);
        return { r, c, path };
      }
    }
    return null;
  }

  /** Size of the same-colour group that would contain (r,c) if it held `color`. Read-only. */
  groupSize(r: number, c: number, color: number): number {
    const seen = new Set<number>([r * 32 + c]);
    const stack: [number, number][] = [[r, c]];
    while (stack.length) {
      const [cr, cc] = stack.pop()!;
      for (const [nr, nc] of neighbours(cr, cc)) {
        const k = nr * 32 + nc;
        if (!seen.has(k) && this.grid[nr]![nc] === color) {
          seen.add(k);
          stack.push([nr, nc]);
        }
      }
    }
    return seen.size;
  }

  private land(b: BubbleBurstFlying): void {
    const [r, c] = this.snapCell(b.x, b.y);
    this.grid[r]![c] = b.color;
    this.flying = null;
    this.lastLandMs = this.elapsedMs;
    this.emit('land', bbCellX(r, c), this.cellY(r), b.color);
    // Pop matching group
    const group: [number, number][] = [[r, c]];
    const seen = new Set<number>([r * 32 + c]);
    for (let i = 0; i < group.length; i += 1) {
      const [cr, cc] = group[i]!;
      for (const [nr, nc] of neighbours(cr, cc)) {
        const k = nr * 32 + nc;
        if (!seen.has(k) && this.grid[nr]![nc] === b.color) {
          seen.add(k);
          group.push([nr, nc]);
        }
      }
    }
    if (group.length >= 3) {
      this.streak += 1;
      if (this.streak > this.bestStreak) this.bestStreak = this.streak;
      for (const [gr, gc] of group) {
        this.grid[gr]![gc] = 0;
        this.emit('pop', bbCellX(gr, gc), this.cellY(gr), b.color);
      }
      this.popped += group.length;
      // Drop anything no longer connected to the ceiling.
      const anchored = new Set<number>();
      const st: [number, number][] = [];
      for (let cc = 0; cc < bbCols(0); cc += 1) {
        if (this.grid[0]![cc]) {
          anchored.add(cc);
          st.push([0, cc]);
        }
      }
      while (st.length) {
        const [cr, cc] = st.pop()!;
        for (const [nr, nc] of neighbours(cr, cc)) {
          const k = nr * 32 + nc;
          if (!anchored.has(k) && this.grid[nr]![nc]! > 0) {
            anchored.add(k);
            st.push([nr, nc]);
          }
        }
      }
      let drops = 0;
      for (let rr = 0; rr < BB_MAX_ROWS; rr += 1) {
        for (let cc = 0; cc < bbCols(rr); cc += 1) {
          const v = this.grid[rr]![cc]!;
          if (v > 0 && !anchored.has(rr * 32 + cc)) {
            this.grid[rr]![cc] = 0;
            drops += 1;
            this.emit('drop', bbCellX(rr, cc), this.cellY(rr), v);
          }
        }
      }
      this.dropped += drops;
      const mult = 10 + 5 * Math.min(4, this.streak - 1);
      const base = group.length * 10 + drops * 20 * (1 + Math.floor(drops / 4));
      const pts = Math.floor((base * mult) / 10);
      this.score += pts;
      this.emit('score', bbCellX(r, c), this.cellY(r), pts, drops > 0 ? `+${pts}  DROP ${drops}` : `+${pts}`);
      if (this.bubbleCount === 0) {
        this.clears += 1;
        this.score += this.cfg.clearBonus;
        this.emit('clear', BB_W / 2, 260, this.cfg.clearBonus, `BOARD CLEAR +${this.cfg.clearBonus}`);
        this.topY = BB_TOP0;
        this.ceilingEvery = Math.max(7000, this.cfg.ceilingSeconds * 1000 - this.clears * 1500);
        this.ceilingMs = this.ceilingEvery;
        this.fillBoard();
      }
      // Keep the queued colours playable.
      this.current = this.ensurePresent(this.current);
      this.next = this.ensurePresent(this.next);
    } else {
      this.streak = 0;
    }
    this.checkOverflow();
  }

  private ensurePresent(color: number): number {
    for (const row of this.grid) for (const v of row) if (v === color) return color;
    return this.pickColor();
  }

  private checkOverflow(): void {
    for (let r = BB_MAX_ROWS - 1; r >= 0; r -= 1) {
      if (this.grid[r]!.some((v) => v > 0)) {
        if (this.cellY(r) + BB_R > BB_DANGER_Y) {
          this.overflow = true;
          this.emit('overflow', BB_W / 2, BB_DANGER_Y);
          this.end();
        }
        return;
      }
    }
  }

  protected override update(ms: number): void {
    if (this.flying) {
      const dt = ms / 1000 / SUBSTEPS;
      for (let i = 0; i < SUBSTEPS && this.flying; i += 1) {
        const b = this.flying;
        if (this.moveSub(b, dt)) this.emit('bounce', b.x, b.y);
        if (this.touches(b)) this.land(b);
      }
      if (this.over) return;
    }
    this.ceilingMs -= ms;
    if (this.ceilingMs <= 3000 && this.ceilingMs + ms > 3000) this.emit('warn');
    if (this.ceilingMs <= 0) {
      this.ceilingDrops += 1;
      this.topY += BB_ROW_H;
      this.ceilingEvery = Math.max(7000, this.ceilingEvery - 500);
      this.ceilingMs = this.ceilingEvery;
      this.emit('ceiling', BB_W / 2, this.topY);
      this.checkOverflow();
    }
  }

  protected override onTimeUp(): void {
    // Clean-board bonus: fewer bubbles left = more points.
    const left = this.bubbleCount;
    const bonus = Math.max(0, 600 - left * 6);
    if (bonus > 0) {
      this.score += bonus;
      this.emit('clear', BB_W / 2, 260, bonus, `TIDY BOARD +${bonus}`);
    }
  }

  summary(): Record<string, unknown> {
    return {
      shots: this.shots,
      popped: this.popped,
      dropped: this.dropped,
      clears: this.clears,
      bestStreak: this.bestStreak,
      ceilingDrops: this.ceilingDrops,
      overflow: this.overflow,
    };
  }
}

export const BUBBLE_BURST = defineTickGame<BubbleBurstConfig, BubbleBurstSim>({
  meta: {
    id: 'bubble-burst',
    name: 'Bubble Burst',
    category: 'shooting',
    description:
      'Aim, bank off the walls and fire coloured bubbles into the cluster. Match three or more to pop them; anything left hanging falls for a big bonus — before the ceiling presses down.',
    instructions:
      'Drag to aim (the dotted guide shows bounces) and release to fire, or use the arrow keys and Space. Tap the spare bubble (or press X) to swap. Three or more touching bubbles of one colour pop; bubbles no longer connected to the ceiling drop for extra points. Consecutive popping shots build a streak multiplier. The ceiling lowers over time; the round ends when the timer runs out or bubbles cross the red line. Clearing the board earns a bonus and a fresh board.',
    controls: 'Drag + release to shoot · tap spare to swap · Arrows aim, Space fires, X swaps.',
    displayOrder: 4,
    engineVersion: '1.0.0',
    width: BB_W,
    height: BB_H,
    inputBounds: { aMax: 1, xMax: BB_W, yMax: BB_H },
    session: { def: 180, min: 180, max: 180 },
    targetScoreByFee: [13947, 18566, 20948, 25454],
    params: {
      colorCount: { kind: 'int', min: 3, max: 6, def: 5, label: 'Bubble colours' },
      startRows: { kind: 'int', min: 3, max: 9, def: 6, label: 'Starting rows' },
      ceilingSeconds: { kind: 'int', min: 6, max: 40, def: 12, label: 'Ceiling lowers every (s)' },
      bubbleSpeed: { kind: 'int', min: 400, max: 1400, def: 900, label: 'Bubble speed (px/s)' },
      clearBonus: { kind: 'int', min: 0, max: 3000, def: 800, label: 'Board clear bonus' },
    },
  },
  create: (seed, cfg) => new BubbleBurstSim(seed, cfg),
  bot: (sim, rng) => {
    // Reads sim state only (traceShot/groupSize are read-only). Thinks every 100 ms at most.
    if (sim.flying || sim.elapsedMs % 100 !== 0) return null;
    if (sim.elapsedMs - sim.lastLandMs < 600 + Math.floor(rng() * 6) * 100) return null;
    const evalColor = (color: number) => {
      let best: { x: number; y: number; v: number } | null = null;
      for (let k = 0; k < SHOOT_ANG_N; k += 2) {
        if (SHOOT_SIN[k]! > -0.2) continue;
        const x = Math.round(BB_SHOOTER_X + SHOOT_COS[k]! * 220);
        const y = Math.round(BB_SHOOTER_Y + SHOOT_SIN[k]! * 220);
        const tr = sim.traceShot(x, y);
        if (!tr) continue;
        const g = sim.groupSize(tr.r, tr.c, color);
        let v = g >= 3 ? 10 + g * 3 : g * 2 - tr.r * 0.4;
        v += rng() * 7; // casual imperfection
        if (!best || v > best.v) best = { x, y, v };
      }
      return best;
    };
    const cur = evalColor(sim.current);
    if (!cur) return null;
    if (cur.v < 9 && sim.next !== sim.current && rng() < 0.7) {
      const alt = evalColor(sim.next);
      if (alt && alt.v > cur.v + 4) return [1];
    }
    return [0, cur.x, cur.y];
  },
});
