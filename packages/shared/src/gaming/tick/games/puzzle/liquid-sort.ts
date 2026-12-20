import { createSeededRng } from '../../../rng.js';
import { defineTickGame, TickSimBase, type TickConfigBase } from '../../tick-core.js';

export interface LiquidSortConfig extends TickConfigBase {
  startColors: number;
  maxColors: number;
  emptyTubes: number;
  levelPoints: number;
  efficiencyPoints: number;
  tubePoints: number;
  speedPoints: number;
  restartPenalty: number;
  undoPenalty: number;
}

export const LIQUID_SORT_CAP = 4;
export const LIQUID_SORT_MAX_TUBES = 13;
export const LIQUID_SORT_BREAK_MS = 1300;
/** Speed-bonus allowance per colour in a level (seconds). */
export const LIQUID_SORT_SECONDS_PER_COLOR = 10;
/** Actions: pour (x = from, y = to), restart the level, undo the last pour. */
export const LIQUID_SORT_POUR = 0;
export const LIQUID_SORT_RESTART = 1;
export const LIQUID_SORT_UNDO = 2;

const top = (t: number[]) => (t.length ? t[t.length - 1]! : -1);
const topBlock = (t: number[]) => {
  if (!t.length) return 0;
  const c = top(t);
  let k = 0;
  for (let i = t.length - 1; i >= 0 && t[i] === c; i -= 1) k += 1;
  return k;
};

export function liquidSortCanPour(tubes: number[][], from: number, to: number): boolean {
  const a = tubes[from];
  const b = tubes[to];
  if (!a || !b || from === to || a.length === 0 || b.length >= LIQUID_SORT_CAP) return false;
  return b.length === 0 || top(b) === top(a);
}

export function liquidSortSolved(tubes: number[][]): boolean {
  return tubes.every((t) => t.length === 0 || (t.length === LIQUID_SORT_CAP && t.every((c) => c === t[0])));
}

/** Pours as much of the top colour block as fits; returns units moved. */
function pour(tubes: number[][], from: number, to: number): number {
  const a = tubes[from]!;
  const b = tubes[to]!;
  const n = Math.min(topBlock(a), LIQUID_SORT_CAP - b.length);
  for (let k = 0; k < n; k += 1) b.push(a.pop()!);
  return n;
}

/**
 * Bounded DFS solver (used by the reference bot only). Returns a pour list or null if the node
 * budget runs out.
 */
export function liquidSortSolve(start: number[][], budget = 25_000): [number, number][] | null {
  const seen = new Set<string>();
  const path: [number, number][] = [];
  const tubes = start.map((t) => [...t]);
  let nodes = 0;
  const key = () => tubes.map((t) => t.join(',')).sort().join('|');
  const dfs = (): boolean => {
    if (liquidSortSolved(tubes)) return true;
    if (++nodes > budget) return false;
    const k = key();
    if (seen.has(k)) return false;
    seen.add(k);
    const moves: [number, number, number][] = [];
    for (let i = 0; i < tubes.length; i += 1) {
      const a = tubes[i]!;
      if (!a.length) continue;
      const homo = a.every((c) => c === a[0]);
      if (homo && a.length === LIQUID_SORT_CAP) continue;
      let emptyTried = false;
      for (let j = 0; j < tubes.length; j += 1) {
        if (!liquidSortCanPour(tubes, i, j)) continue;
        const b = tubes[j]!;
        if (b.length === 0) {
          if (homo || emptyTried) continue;
          emptyTried = true;
        }
        const n = Math.min(topBlock(a), LIQUID_SORT_CAP - b.length);
        const fills = b.length > 0 ? 10 + n : 0;
        const clears = n === topBlock(a) ? 3 : 0;
        moves.push([i, j, fills + clears]);
      }
    }
    moves.sort((p, q) => q[2] - p[2]);
    for (const [i, j] of moves) {
      const n = pour(tubes, i, j);
      path.push([i, j]);
      if (dfs()) return true;
      path.pop();
      for (let k = 0; k < n; k += 1) tubes[i]!.push(tubes[j]!.pop()!);
      if (nodes > budget) return false;
    }
    return false;
  };
  return dfs() ? path : null;
}

/**
 * Pour coloured layers between tubes until every tube holds one colour. Every level is solvable:
 * a seeded shuffle is accepted only once a bounded solver finds a solution, with a fallback that
 * scrambles a solved rack using exact inverses of legal pours.
 * Input: a = 0 pour (x = from tube, y = to tube), a = 1 restart level, a = 2 undo.
 */
export class LiquidSortSim extends TickSimBase {
  tubes: number[][] = [];
  level = 0;
  colors = 0;
  moves = 0;
  /** Length of a known solution for the level (target for the efficiency bonus). */
  par = 0;
  restarts = 0;
  levelsSolved = 0;
  breakMs = 0;
  lastLevelGain = 0;
  /** Sim time when the current level appeared. */
  levelStartMs = 0;
  private initial: number[][] = [];
  private history: [number, number, number][] = [];
  /** Colours already rewarded this level (kept across restarts so the bonus cannot be farmed). */
  private doneColors = new Set<number>();
  private readonly rng: () => number;

  constructor(seed: string, private readonly cfg: LiquidSortConfig) {
    super(cfg.sessionDurationSeconds);
    this.rng = createSeededRng(`${seed}:liquid-sort`);
    this.newLevel();
  }

  private newLevel(): void {
    this.level += 1;
    const colors = Math.min(this.cfg.maxColors, this.cfg.startColors + this.level - 1);
    const total = Math.min(LIQUID_SORT_MAX_TUBES, colors + this.cfg.emptyTubes);
    this.colors = colors;
    let best: number[][] | null = null;
    let bestPar = 0;
    // 1) Seeded shuffle of every layer, accepted only if the bounded solver proves it solvable.
    for (let attempt = 0; attempt < 8 && !best; attempt += 1) {
      const units: number[] = [];
      for (let c = 0; c < colors; c += 1) for (let k = 0; k < LIQUID_SORT_CAP; k += 1) units.push(c);
      for (let k = units.length - 1; k > 0; k -= 1) {
        const j = Math.floor(this.rng() * (k + 1));
        const t = units[k]!;
        units[k] = units[j]!;
        units[j] = t;
      }
      const tubes: number[][] = [];
      for (let t = 0; t < total; t += 1) tubes.push(t < colors ? units.slice(t * LIQUID_SORT_CAP, (t + 1) * LIQUID_SORT_CAP) : []);
      if (tubes.some((t) => t.length === LIQUID_SORT_CAP && t.every((c) => c === t[0]))) continue;
      const plan = liquidSortSolve(tubes, 4000);
      if (plan) {
        best = tubes;
        bestPar = plan.length;
      }
    }
    // 2) Fallback: scramble a solved rack with exact inverses of legal pours (always solvable).
    if (!best) {
      const r = this.reverseScramble(colors, total);
      best = r.tubes;
      bestPar = r.steps;
    }
    this.tubes = best;
    this.initial = best.map((t) => [...t]);
    this.par = bestPar;
    this.moves = 0;
    this.history = [];
    this.doneColors = new Set();
    this.levelStartMs = this.elapsedMs;
    this.emit('level', this.level, colors);
  }

  private reverseScramble(colors: number, total: number): { tubes: number[][]; steps: number } {
    const tubes: number[][] = [];
    for (let t = 0; t < total; t += 1) tubes.push(t < colors ? new Array<number>(LIQUID_SORT_CAP).fill(t) : []);
    let steps = 0;
    const target = 14 + colors * 9;
    for (let tries = 0; tries < target * 12 && steps < target; tries += 1) {
      const from = Math.floor(this.rng() * total);
      const to = Math.floor(this.rng() * total);
      const b = tubes[from]!;
      const a = tubes[to]!;
      if (from === to || b.length === 0) continue;
      const u = top(b);
      // Move k units of colour u from `from` onto `to`; the forward pour to -> from must be legal
      // and move exactly k units back.
      const k = 1 + Math.floor(this.rng() * topBlock(b));
      const restTop = b.length > k ? b[b.length - k - 1]! : -1;
      if (restTop !== -1 && restTop !== u) continue;
      if (a.length > 0 && top(a) === u) continue;
      if (a.length + k > LIQUID_SORT_CAP) continue;
      for (let q = 0; q < k; q += 1) a.push(b.pop()!);
      steps += 1;
    }
    return { tubes, steps };
  }

  canPour(from: number, to: number): boolean {
    return liquidSortCanPour(this.tubes, from, to);
  }

  input(a: number, x: number, y: number): void {
    if (this.over || this.breakMs > 0) return;
    if (a === LIQUID_SORT_RESTART) {
      if (this.moves === 0) return;
      this.tubes = this.initial.map((t) => [...t]);
      this.moves = 0;
      this.history = [];
      this.restarts += 1;
      this.score = Math.max(0, this.score - this.cfg.restartPenalty);
      this.emit('restart');
      return;
    }
    if (a === LIQUID_SORT_UNDO) {
      const h = this.history.pop();
      if (!h) return;
      const [from, to, n] = h;
      for (let k = 0; k < n; k += 1) this.tubes[from]!.push(this.tubes[to]!.pop()!);
      this.moves += 1;
      this.score = Math.max(0, this.score - this.cfg.undoPenalty);
      this.emit('undo', from, to, n);
      return;
    }
    if (a !== LIQUID_SORT_POUR || !this.canPour(x, y)) return;
    const color = top(this.tubes[x]!);
    const n = pour(this.tubes, x, y);
    this.history.push([x, y, n]);
    if (this.history.length > 200) this.history.shift();
    this.moves += 1;
    this.emit('pour', x, y, n, String(color));
    const t = this.tubes[y]!;
    if (t.length === LIQUID_SORT_CAP && t.every((c) => c === t[0])) {
      const fresh = !this.doneColors.has(color);
      if (fresh) {
        this.doneColors.add(color);
        this.score += this.cfg.tubePoints;
      }
      this.emit('tube', y, 0, fresh ? this.cfg.tubePoints : 0);
    }
    if (liquidSortSolved(this.tubes)) {
      const base = this.cfg.levelPoints * this.colors;
      const eff = Math.max(0, this.par - this.moves) * this.cfg.efficiencyPoints;
      // speed: seconds left of a generous per-colour allowance
      const spare = Math.max(0, this.colors * LIQUID_SORT_SECONDS_PER_COLOR * 1000 - (this.elapsedMs - this.levelStartMs));
      const speed = Math.floor(spare / 1000) * this.cfg.speedPoints;
      this.score += base + eff + speed;
      this.lastLevelGain = base + eff + speed;
      this.levelsSolved += 1;
      this.emit('solved', this.level, speed, base + eff + speed);
      this.breakMs = LIQUID_SORT_BREAK_MS;
    }
  }

  protected override update(ms: number): void {
    if (this.breakMs > 0) {
      this.breakMs -= ms;
      if (this.breakMs <= 0) {
        this.breakMs = 0;
        this.newLevel();
      }
    }
  }

  summary(): Record<string, unknown> {
    return { level: this.level, solved: this.levelsSolved, restarts: this.restarts };
  }
}

interface LiquidBotMemo {
  level: number;
  plan: [number, number][] | null;
  nextAt: number;
  replan: boolean;
  pace: number;
}
const liquidMemo = new WeakMap<LiquidSortSim, LiquidBotMemo>();

export const LIQUID_SORT = defineTickGame<LiquidSortConfig, LiquidSortSim>({
  meta: {
    id: 'liquid-sort',
    name: 'Liquid Sort',
    category: 'puzzle',
    description: 'Pour coloured layers between glass tubes until every tube holds a single colour. Each level adds a colour — and every rack is guaranteed solvable.',
    instructions:
      'Tap a tube to pick it up, then tap another tube to pour. Liquid only pours onto the same colour or into an empty tube, and only as much as fits. Sort every colour into its own full tube to clear the level; fewer pours earn an efficiency bonus. Undo or restart the level if you get stuck (small point cost).',
    controls: 'Tap two tubes to pour; keys 1–9/0 or arrows + Enter to pick, U to undo, R to restart.',
    displayOrder: 25,
    engineVersion: '1.0.0',
    width: 480,
    height: 640,
    inputBounds: { aMax: 2, xMax: LIQUID_SORT_MAX_TUBES - 1, yMax: LIQUID_SORT_MAX_TUBES - 1 },
    session: { def: 180, min: 180, max: 180 },
    targetScoreByFee: [1126, 1294, 1732, 1871],
    params: {
      startColors: { kind: 'int', min: 2, max: 6, def: 3, label: 'Colours on the first level' },
      maxColors: { kind: 'int', min: 4, max: 10, def: 10, label: 'Most colours on later levels' },
      emptyTubes: { kind: 'int', min: 1, max: 3, def: 2, label: 'Extra tubes' },
      levelPoints: { kind: 'int', min: 1, max: 500, def: 25, label: 'Points per colour on a solved level' },
      efficiencyPoints: { kind: 'int', min: 0, max: 100, def: 5, label: 'Bonus per pour saved under the reference solution' },
      tubePoints: { kind: 'int', min: 0, max: 200, def: 30, label: 'Bonus the first time each colour fills a tube' },
      speedPoints: { kind: 'int', min: 0, max: 50, def: 4, label: 'Bonus per second under 10 s per colour' },
      restartPenalty: { kind: 'int', min: 0, max: 500, def: 30, label: 'Points lost on restart' },
      undoPenalty: { kind: 'int', min: 0, max: 100, def: 3, label: 'Points lost per undo' },
    },
  },
  create: (seed, cfg) => new LiquidSortSim(seed, cfg),
  bot: (sim, rng) => {
    let m = liquidMemo.get(sim);
    if (!m) {
      m = { level: 0, plan: null, nextAt: 0, replan: false, pace: 0.75 + rng() * 0.6 };
      liquidMemo.set(sim, m);
    }
    if (sim.breakMs > 0) return null;
    if (m.level !== sim.level) {
      m.level = sim.level;
      m.plan = liquidSortSolve(sim.tubes);
      // looking at a fresh rack takes a moment
      m.nextAt = sim.elapsedMs + Math.round((2000 + sim.colors * 300) * m.pace);
    }
    if (sim.elapsedMs < m.nextAt) return null;
    m.nextAt = sim.elapsedMs + Math.round((900 + rng() * 900 + sim.colors * 60) * m.pace);
    // casual player: now and then pours somewhere unhelpful, then re-thinks the rack
    if (rng() < 0.12) {
      const legal: [number, number][] = [];
      for (let i = 0; i < sim.tubes.length; i += 1) for (let j = 0; j < sim.tubes.length; j += 1) if (sim.canPour(i, j)) legal.push([i, j]);
      const pick = legal[Math.floor(rng() * legal.length)];
      if (pick) {
        m.replan = true;
        return [LIQUID_SORT_POUR, pick[0], pick[1]];
      }
    }
    if (m.replan) {
      m.replan = false;
      m.plan = liquidSortSolve(sim.tubes);
    }
    const step = m.plan?.shift();
    if (step && sim.canPour(step[0], step[1])) return [LIQUID_SORT_POUR, step[0], step[1]];
    // no plan (solver budget) — fall back to any pour onto a matching colour
    for (let i = 0; i < sim.tubes.length; i += 1) for (let j = 0; j < sim.tubes.length; j += 1) {
      if (sim.canPour(i, j) && sim.tubes[j]!.length > 0) return [LIQUID_SORT_POUR, i, j];
    }
    return null;
  },
});
