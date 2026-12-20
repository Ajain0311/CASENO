import { createSeededRng } from '../../../rng.js';
import { defineTickGame, TickSimBase, type TickConfigBase } from '../../tick-core.js';

export const FIESTA_W = 960;
export const FIESTA_H = 560;
export const F_ROWS = 7;
export const F_COLS = 7;

export type FiestaKind = 0 | 1 | 2 | 3 | 4 | 5;
export type FiestaSpecial = 'none' | 'rocket' | 'pinata';

export interface FiestaCell {
  kind: FiestaKind;
  special: FiestaSpecial;
}

export class FiestaTileParadeSim extends TickSimBase {
  private readonly rng: () => number;
  board: FiestaCell[] = [];
  pressure = 12; // 0..100 Crowd barrier overflows at 100!
  cascades = 0;
  streak = 1;
  bestStreak = 1;

  constructor(seed: string, cfg: TickConfigBase) {
    super(cfg.sessionDurationSeconds);
    this.rng = createSeededRng(`${seed}:fiesta-tile-parade:grid`);
    for (let i = 0; i < F_ROWS * F_COLS; i++) {
      this.board.push({ kind: Math.floor(this.rng() * 6) as FiestaKind, special: 'none' });
    }
    this.clearMatches(false);
  }

  private at(r: number, c: number): FiestaCell {
    return this.board[r * F_COLS + c]!;
  }

  private findRuns(): Array<{ cells: number[]; len: number }> {
    const runs: Array<{ cells: number[]; len: number }> = [];
    for (let r = 0; r < F_ROWS; r++) {
      let c = 0;
      while (c < F_COLS) {
        const k = this.at(r, c).kind;
        let end = c + 1;
        while (end < F_COLS && this.at(r, end).kind === k) end++;
        if (end - c >= 3) {
          const cells: number[] = [];
          for (let x = c; x < end; x++) cells.push(r * F_COLS + x);
          runs.push({ cells, len: end - c });
        }
        c = end;
      }
    }
    for (let c = 0; c < F_COLS; c++) {
      let r = 0;
      while (r < F_ROWS) {
        const k = this.at(r, c).kind;
        let end = r + 1;
        while (end < F_ROWS && this.at(end, c).kind === k) end++;
        if (end - r >= 3) {
          const cells: number[] = [];
          for (let y = r; y < end; y++) cells.push(y * F_COLS + c);
          runs.push({ cells, len: end - r });
        }
        r = end;
      }
    }
    return runs;
  }

  private clearMatches(scoreIt: boolean): number {
    let totalCleared = 0;
    let chain = 0;
    while (true) {
      const runs = this.findRuns();
      if (runs.length === 0) break;
      chain += 1;
      const toClear = new Set<number>();
      let spawnBombAt: number | null = null;
      let spawnRocketAt: number | null = null;

      for (const run of runs) {
        if (run.len >= 5) spawnBombAt = run.cells[Math.floor(run.len / 2)]!;
        else if (run.len === 4) spawnRocketAt = run.cells[1]!;
        for (const idx of run.cells) {
          toClear.add(idx);
          const cell = this.board[idx]!;
          if (cell.special === 'rocket') {
            const rr = Math.floor(idx / F_COLS);
            for (let cc = 0; cc < F_COLS; cc++) toClear.add(rr * F_COLS + cc);
          } else if (cell.special === 'pinata') {
            for (let k = 0; k < F_ROWS * F_COLS; k++) {
              if (this.board[k]!.kind === cell.kind) toClear.add(k);
            }
          }
        }
      }

      if (spawnBombAt !== null) toClear.delete(spawnBombAt);
      if (spawnRocketAt !== null) toClear.delete(spawnRocketAt);
      for (const idx of toClear) {
        this.board[idx] = { kind: -1 as FiestaKind, special: 'none' };
      }
      if (spawnBombAt !== null) {
        this.board[spawnBombAt] = { kind: Math.floor(this.rng() * 6) as FiestaKind, special: 'pinata' };
      }
      if (spawnRocketAt !== null) {
        this.board[spawnRocketAt] = { kind: Math.floor(this.rng() * 6) as FiestaKind, special: 'rocket' };
      }

      totalCleared += toClear.size;
      if (scoreIt) {
        this.cascades += 1;
        this.streak = Math.min(6, Math.max(this.streak, chain));
        this.bestStreak = Math.max(this.bestStreak, this.streak);
        const pts = toClear.size * 38 * chain;
        this.score += pts;
        this.pressure = Math.max(0, this.pressure - Math.min(26, toClear.size * 2.8));
        this.emit(chain >= 2 ? 'clear' : 'score', FIESTA_W / 2, FIESTA_H / 2, pts, chain >= 2 ? `PARADE CASCADE x${chain}! +${pts}` : `+${pts}`);
      }

      // Gravity refill
      for (let c = 0; c < F_COLS; c++) {
        let writeR = F_ROWS - 1;
        for (let r = F_ROWS - 1; r >= 0; r--) {
          const cell = this.at(r, c);
          if ((cell.kind as number) >= 0) {
            this.board[writeR * F_COLS + c] = cell;
            writeR -= 1;
          }
        }
        while (writeR >= 0) {
          this.board[writeR * F_COLS + c] = { kind: Math.floor(this.rng() * 6) as FiestaKind, special: 'none' };
          writeR -= 1;
        }
      }
    }
    return totalCleared;
  }

  /** a: cellIdx(0..48), x: dir(0=up,1=right,2=down,3=left,4=detonateSpecial) */
  input(a: number, x: number, _y: number): void {
    if (this.over || a < 0 || a >= F_ROWS * F_COLS) return;
    if (x === 4) {
      const sp = this.board[a]!;
      if (sp.special === 'none') return;
      const pts = 240 * this.streak;
      this.score += pts;
      this.pressure = Math.max(0, this.pressure - 22);
      const r = Math.floor(a / F_COLS);
      for (let c = 0; c < F_COLS; c++) this.board[r * F_COLS + c] = { kind: Math.floor(this.rng() * 6) as FiestaKind, special: 'none' };
      this.emit('power', FIESTA_W / 2, FIESTA_H / 2, pts, sp.special === 'pinata' ? `PIÑATA BLAST +${pts}` : `ROCKET BLAST +${pts}`);
      this.clearMatches(true);
      return;
    }

    const r = Math.floor(a / F_COLS), c = a % F_COLS;
    const dr = x === 0 ? -1 : x === 2 ? 1 : 0;
    const dc = x === 3 ? -1 : x === 1 ? 1 : 0;
    const nr = r + dr, nc = c + dc;
    if (nr < 0 || nr >= F_ROWS || nc < 0 || nc >= F_COLS) return;

    const nb = nr * F_COLS + nc;
    const tmp = this.board[a]!;
    this.board[a] = this.board[nb]!;
    this.board[nb] = tmp;

    if (this.clearMatches(true) === 0) {
      const rev = this.board[a]!;
      this.board[a] = this.board[nb]!;
      this.board[nb] = rev;
      this.streak = 1;
      this.emit('bad', FIESTA_W / 2, FIESTA_H / 2, 0, 'NO MATCH!');
    }
  }

  protected override update(ms: number): void {
    const dt = ms / 1000;
    const diff = Math.min(1, this.elapsedMs / this.limitMs);
    this.pressure += (2.8 + diff * 3.4) * dt;
    if (this.pressure >= 100) {
      this.pressure = 100;
      this.emit('bad', FIESTA_W / 2, FIESTA_H / 2, 0, 'PARADE CROWD OVERFLOW!');
      this.end();
    }
  }

  botNextAction(rng: () => number): [number, number?, number?] | null {
    const spIdx = this.board.findIndex((c) => c.special !== 'none');
    if (spIdx >= 0 && rng() < 0.75) return [spIdx, 4, 0];

    for (let i = 0; i < F_ROWS * F_COLS; i++) {
      const r = Math.floor(i / F_COLS), c = i % F_COLS;
      for (const [dr, dc, dir] of [[0, 1, 1], [1, 0, 2]] as const) {
        const nr = r + dr, nc = c + dc;
        if (nr >= F_ROWS || nc >= F_COLS) continue;
        const nb = nr * F_COLS + nc;
        const tmp = this.board[i]!;
        this.board[i] = this.board[nb]!;
        this.board[nb] = tmp;
        const has = this.findRuns().length > 0;
        this.board[nb] = this.board[i]!;
        this.board[i] = tmp;
        if (has) return [i, dir, 0];
      }
    }
    return null;
  }

  summary(): Record<string, unknown> {
    return { cascades: this.cascades, pressureLeft: Math.round(100 - this.pressure), bestStreak: this.bestStreak };
  }
}

export const FIESTA_TILE_PARADE = defineTickGame<TickConfigBase, FiestaTileParadeSim>({
  meta: {
    id: 'fiesta-tile-parade',
    name: 'Fiesta Tile Parade',
    category: 'puzzle',
    engineVersion: '1.0.0',
    description: '7×7 Carnival Match-3 Float Cascade: swap fiesta icons for Line-Rockets & Piñata Bombs holding back the Parade Pressure Barrier.',
    instructions: 'Drag/click adjacent carnival tiles to match 3+! 4-matches forge Rockets, 5-matches spawn Piñata Bombs—drain rising Parade Pressure before 100%!',
    controls: 'Drag toward neighbor or click two adjacent tiles; Space triggers specials.',
    displayOrder: 121,
    width: FIESTA_W,
    height: FIESTA_H,
    inputBounds: { aMax: 48, xMax: 4, yMax: 0 },
    activityWindowMs: 10000,
    session: { def: 180, min: 180, max: 180 },
    maxInputsPerSecond: 14,
    scorePercent: 88,
    targetScoreByFee: [79439, 87080, 89077, 98551],
    params: {},
  },
  create: (seed, cfg) => new FiestaTileParadeSim(seed, cfg),
  bot: (sim, rng) => (sim.elapsedMs % 420 === 0 ? sim.botNextAction(rng) : null),
});
