import { type Art, note, sprite, vista } from '../../kit/materials';
import { path as artPath } from '../../kit/scenery';
import {
  SUDOKU_SPRINT,
  SUDOKU_SPRINT_BREAK_MS,
  SUDOKU_SPRINT_UNITS,
  type SudokuSprintConfig,
  type SudokuSprintSim,
} from '@caseno/shared/gaming';
import type { GameEngineProps } from '../../core/types';
import type { TickClientGame } from '../client-types';
import { bevelRect, label, rrect } from '../fx';
import { TickCanvasGame } from '../TickCanvasGame';
import { puzzleInputAllowed } from './input-rate';

const W = 480;
const H = 640;
const BX = 24;
const BY = 66;
const CELL = 48;
const BS = CELL * 9;
const PAD_Y = 520;
const PAD_H = 62;


interface Ui {
  sel: number;
  flashes: { cell: number; digit: number; t: number }[];
  units: { u: number; t: number }[];
  placedAt: Map<number, number>;
  boardAt: number;
  press: { d: number; t: number } | null;
  stamps: number[];
}

const now = () => (typeof performance !== 'undefined' ? performance.now() : 0);
const cellAt = (x: number, y: number) => {
  if (x < BX || y < BY || x >= BX + BS || y >= BY + BS) return -1;
  return Math.floor((y - BY) / CELL) * 9 + Math.floor((x - BX) / CELL);
};
const padAt = (x: number, y: number) => {
  if (y < PAD_Y || y > PAD_Y + PAD_H || x < BX || x >= BX + BS) return 0;
  return Math.floor((x - BX) / CELL) + 1;
};
const ease = (t: number) => 1 - (1 - t) * (1 - t) * (1 - t);

function place(sim: SudokuSprintSim, ui: Ui, d: number): [number, number] | null {
  if (sim.breakMs > 0 || ui.sel < 0) return null;
  ui.press = { d, t: now() };
  if (sim.grid[ui.sel] !== 0 || !puzzleInputAllowed(ui.stamps, sim.elapsedMs)) return null;
  return [d, ui.sel];
}

const KEY_MOVE: Record<string, [number, number]> = {
  ArrowUp: [0, -1], w: [0, -1], W: [0, -1],
  ArrowDown: [0, 1], s: [0, 1], S: [0, 1],
  ArrowLeft: [-1, 0], a: [-1, 0], A: [-1, 0],
  ArrowRight: [1, 0], d: [1, 0], D: [1, 0],
};

export function create(art:Art){
  const client: TickClientGame<SudokuSprintConfig, SudokuSprintSim, Ui> = {
    environment: art.world.src,
    cue: note('sine',[659,784,988],.103,.073,3020),
    def: SUDOKU_SPRINT,
    backdrop: '#0b0a1a',
    initUi: () => ({ sel: 40, flashes: [], units: [], placedAt: new Map(), boardAt: now(), press: null, stamps: [] }),
    pointerDown: (sim, p, ui) => {
      const c = cellAt(p.x, p.y);
      if (c >= 0) {
        ui.sel = c;
        return null;
      }
      const d = padAt(p.x, p.y);
      return d ? place(sim, ui, d) : null;
    },
    keyDown: (sim, key, ui) => {
      const mv = KEY_MOVE[key];
      if (mv) {
        const r = Math.floor(ui.sel / 9);
        const c = ui.sel % 9;
        ui.sel = ((r + mv[1] + 9) % 9) * 9 + ((c + mv[0] + 9) % 9);
        return null;
      }
      if (key.length === 1 && key >= '1' && key <= '9') return place(sim, ui, Number(key));
      return null;
    },
    captureKeys: ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '],
    hud: (sim, cfg) => [
      { label: 'Board', value: sim.board, tone: 'accent' },
      { label: 'Solved', value: sim.boardsSolved, tone: 'good' },
      { label: 'Mistakes', value: `${sim.mistakes}/${cfg.maxMistakes}`, tone: sim.mistakes > 0 ? 'bad' : undefined },
    ],
    onFx: (fx, api, sim, ui) => {
      const cx = (i: number) => BX + (i % 9) * CELL + CELL / 2;
      const cy = (i: number) => BY + Math.floor(i / 9) * CELL + CELL / 2;
      const t = now();
      if (fx.kind === 'place' && fx.x !== undefined) {
        ui.placedAt.set(fx.x, t);
        api.burst(cx(fx.x), cy(fx.x), '#67e8f9', 6, 90);
        api.gameSfx?.('pencilWrite', { pan: (cx(fx.x) / W) * 2 - 1 });
      } else if (fx.kind === 'wrong' && fx.x !== undefined) {
        ui.flashes.push({ cell: fx.x, digit: fx.v ?? 0, t });
        api.gameSfx?.('wrongEntry', { pan: (cx(fx.x) / W) * 2 - 1 });
        api.shake(5);
      } else if (fx.kind === 'unit' && fx.x !== undefined) {
        ui.units.push({ u: fx.x, t });
        const at = fx.y ?? 40;
        api.pop(cx(at), cy(at) - 18, `+${fx.v}`, '#fde68a', 18);
        api.gameSfx?.('houseClear');
      } else if (fx.kind === 'solved') {
        api.pop(W / 2, BY + BS / 2 - 40, fx.text === 'flawless' ? 'FLAWLESS!' : 'SOLVED!', '#86efac', 34);
        api.burst(W / 2, BY + BS / 2, '#a5b4fc', 40, 260);
        api.burst(W / 2, BY + BS / 2, '#fde68a', 30, 200);
        api.gameSfx?.('houseClear', { pitchShift: 1.2 });
      } else if (fx.kind === 'failed') {
        api.gameSfx?.('wrongEntry');
        api.shake(8);
      } else if (fx.kind === 'board') {
        ui.boardAt = t;
        ui.placedAt.clear();
        ui.flashes.length = 0;
        ui.units.length = 0;
        if (sim.board > 1) api.gameSfx?.('cellSelect');
      }
    },
    draw: (g, sim, ui, t, cfg, still, low) => {
      const seconds=still?0:sim.elapsedMs/1000;
      vista({...art,g,time:seconds,width:W,height:H,low,still},'#30170688','#120905bb');
      sprite(g,art.hero,35,31,61,58);
      sprite(g,art.prop,287,32,54,53,.07*Math.sin(seconds*3));
      label(g, 'SUDOKU', 76, 32, 21, '#a5b4fc', 'left', 900);
      label(g, `Board ${sim.board}`, BX + 163, 33, 14, 'rgba(199,210,254,0.75)', 'left', 700);
      for (let k = 0; k < cfg.maxMistakes && k < 9; k += 1) {
        const x = BX + BS - 10 - k * 24;
        const used = k < sim.mistakes;
        rrect(g, x - 9, 23, 18, 18, 5, used ? '#e11d48' : 'rgba(148,163,184,0.15)', used ? '#fb7185' : 'rgba(148,163,184,0.35)', 1.5);
        if (used) label(g, '×', x, 32, 16, '#fff1f2', 'center', 900);
      }

      bevelRect(g, BX - 8, BY - 8, BS + 16, BS + 16, 16, '#100e26', 'rgba(165,180,252,0.42)', 2);
      // Completion progress bar
      const filledCount = sim.grid.filter((v) => v > 0).length;
      rrect(g, BX, BY - 16, BS, 4, 2, 'rgba(148,163,184,0.18)');
      rrect(g, BX, BY - 16, Math.max(4, (BS * filledCount) / 81), 4, 2, '#67e8f9');
      const sel = ui.sel;
      const selR = Math.floor(sel / 9);
      const selC = sel % 9;
      const selB = Math.floor(selR / 3) * 3 + Math.floor(selC / 3);
      const selV = sim.grid[sel] ?? 0;
      const intro = (i: number) => Math.min(1, Math.max(0, (t - ui.boardAt - ((i % 9) + Math.floor(i / 9)) * 18) / 260));

      for (let i = 0; i < 81; i += 1) {
        const r = Math.floor(i / 9);
        const c = i % 9;
        const b = Math.floor(r / 3) * 3 + Math.floor(c / 3);
        const x = BX + c * CELL;
        const y = BY + r * CELL;
        const v = sim.grid[i]!;
        const boxTint = ((Math.floor(r / 3) + Math.floor(c / 3)) & 1) === 0;
        let fill = sim.given[i] ? (boxTint ? '#413345' : '#30273b') : (boxTint ? '#171538' : '#12102b');
        if (r === selR || c === selC || b === selB) fill = '#272264';
        if (selV && v === selV) fill = '#3730a3';
        g.fillStyle = fill;
        g.fillRect(x, y, CELL, CELL);
        if(sim.given[i]){
          artPath(g,'M2 2H13L2 13Z','#ccab69bb',x,y);
          g.fillStyle='#00000026';
          g.fillRect(x+1,y+CELL-4,CELL-2,3);
        }
        if (v) {
          const k = ease(intro(i));
          const pa = ui.placedAt.get(i);
          const pop = pa === undefined ? 1 : 1 + 0.35 * Math.max(0, 1 - (t - pa) / 220);
          g.globalAlpha = k;
          label(g, String(v), x + CELL / 2, y + CELL / 2 + 1, 27 * pop * (0.7 + 0.3 * k), sim.given[i] ? '#eef2ff' : '#67e8f9', 'center', sim.given[i] ? 800 : 700);
          g.globalAlpha = 1;
        }
      }
      // unit completion glow
      ui.units = ui.units.filter((u) => t - u.t < 900);
      for (const u of ui.units) {
        const cells = SUDOKU_SPRINT_UNITS[u.u]!;
        cells.forEach((i, k) => {
          const a = Math.max(0, 1 - Math.abs((t - u.t) / 900 - k / 14) * 2.2);
          if (a <= 0) return;
          g.fillStyle = `rgba(253,224,71,${0.35 * a})`;
          g.fillRect(BX + (i % 9) * CELL, BY + Math.floor(i / 9) * CELL, CELL, CELL);
        });
      }
      // wrong digit flashes
      ui.flashes = ui.flashes.filter((f) => t - f.t < 650);
      for (const f of ui.flashes) {
        const p = (t - f.t) / 650;
        const x = BX + (f.cell % 9) * CELL;
        const y = BY + Math.floor(f.cell / 9) * CELL;
        g.fillStyle = `rgba(225,29,72,${0.55 * (1 - p)})`;
        g.fillRect(x, y, CELL, CELL);
        g.globalAlpha = 1 - p;
        const shake = Math.sin(p * 40) * 5 * (1 - p);
        label(g, String(f.digit), x + CELL / 2 + shake, y + CELL / 2 + 1, 27, '#fecdd3', 'center', 800);
        g.globalAlpha = 1;
      }
      // grid lines
      for (let k = 0; k <= 9; k += 1) {
        const thick = k % 3 === 0;
        g.strokeStyle = thick ? 'rgba(165,180,252,0.6)' : 'rgba(148,163,184,0.16)';
        g.lineWidth = thick ? 2.5 : 1;
        g.beginPath();
        g.moveTo(BX + k * CELL, BY);
        g.lineTo(BX + k * CELL, BY + BS);
        g.moveTo(BX, BY + k * CELL);
        g.lineTo(BX + BS, BY + k * CELL);
        g.stroke();
      }
      // selection
      const pulse = 0.65 + 0.35 * Math.sin(t / 180);
      g.shadowColor = '#818cf8';
      g.shadowBlur = 12;
      rrect(g, BX + selC * CELL + 2, BY + selR * CELL + 2, CELL - 4, CELL - 4, 7, undefined, `rgba(165,180,252,${pulse})`, 3);
      g.shadowBlur = 0;

      // number pad
      const counts: number[] = new Array<number>(10).fill(0);
      for (const v of sim.grid) counts[v] = (counts[v] ?? 0) + 1;
      const selOpen = sim.grid[sel] === 0 && sim.breakMs <= 0;
      for (let d = 1; d <= 9; d += 1) {
        const x = BX + (d - 1) * CELL + 3;
        const done = (counts[d] ?? 0) >= 9;
        const pressed = ui.press && ui.press.d === d && t - ui.press.t < 140;
        const grd = g.createLinearGradient(0, PAD_Y, 0, PAD_Y + PAD_H);
        grd.addColorStop(0, done ? '#1e1b3a' : pressed ? '#6366f1' : '#3b3594');
        grd.addColorStop(1, done ? '#141231' : pressed ? '#4338ca' : '#221d5c');
        bevelRect(g, x, PAD_Y + (pressed ? 2 : 0), CELL - 6, PAD_H, 10, grd, selOpen && !done ? 'rgba(165,180,252,0.65)' : 'rgba(148,163,184,0.22)', 1.5);
        label(g, String(d), x + (CELL - 6) / 2, PAD_Y + 26 + (pressed ? 2 : 0), 26, done ? 'rgba(148,163,184,0.35)' : '#eef2ff', 'center', 800);
        label(g, done ? '✓' : String(9 - (counts[d] ?? 0)), x + (CELL - 6) / 2, PAD_Y + 49, 11, done ? '#86efac' : 'rgba(199,210,254,0.6)', 'center', 700);
      }
      label(g, 'Tap a cell, then a number · 1–9 on keyboard', W / 2, 612, 13, 'rgba(203,213,225,0.65)');

      // between boards
      if (sim.breakMs > 0) {
        const a = Math.min(1, (SUDOKU_SPRINT_BREAK_MS - sim.breakMs) / 250);
        g.fillStyle = `rgba(8,7,20,${0.72 * a})`;
        g.fillRect(BX - 8, BY - 8, BS + 16, BS + 16);
        const solved = sim.lastBoard === 'solved';
        g.globalAlpha = a;
        rrect(g, W / 2 - 150, BY + BS / 2 - 56, 300, 112, 18, solved ? '#14532d' : '#4c0519', solved ? '#86efac' : '#fb7185', 2);
        label(g, solved ? 'BOARD SOLVED' : 'OUT OF MISTAKES', W / 2, BY + BS / 2 - 18, 24, '#f8fafc', 'center', 900);
        label(
          g,
          solved ? `+${sim.lastBoardGain} points · next board is harder` : 'A fresh board is on its way',
          W / 2,
          BY + BS / 2 + 18,
          14,
          solved ? '#bbf7d0' : '#fecdd3',
          'center',
          700,
        );
        g.globalAlpha = 1;
      }
    },
  };

  return function SudokuSprintGame(props: GameEngineProps) {
    return <TickCanvasGame {...props} game={client} />;
  }
}
