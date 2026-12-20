import { type Art, note, sprite, vista } from '../../kit/materials';

import { BLOCK_FIT, BLOCK_FIT_N, BLOCK_FIT_SHAPES, type BlockFitConfig, type BlockFitSim } from '@caseno/shared/gaming';
import type { GameEngineProps } from '../../core/types';
import type { TickClientGame } from '../client-types';
import { label, rrect } from '../fx';
import { TickCanvasGame } from '../TickCanvasGame';
import { puzzleInputAllowed } from './input-rate';

const W = 480;
const H = 640;
const CELL = 50;
const BX = 40;
const BY = 66;
const BS = CELL * BLOCK_FIT_N;
const TRAY_Y = 486;
const TRAY_H = 128;
const TRAY_CELL = 24;
const LIFT = 72;
const SLOT_X = [80, 240, 400];

const COLORS: Record<number, [string, string]> = {
  1: ['#fb7185', '#be123c'],
  2: ['#c084fc', '#7e22ce'],
  3: ['#fcd34d', '#d97706'],
  4: ['#4ade80', '#15803d'],
  5: ['#22d3ee', '#0e7490'],
  6: ['#60a5fa', '#1d4ed8'],
  7: ['#fdba74', '#c2410c'],
};


interface Ui {
  drag: { slot: number; x: number; y: number; sx: number; sy: number; moved: boolean } | null;
  pick: number;
  kb: { slot: number; x: number; y: number } | null;
  lines: { kind: number; idx: number; t: number }[];
  placedAt: number;
  trayAt: number;
  stamps: number[];
}

const now = () => (typeof performance !== 'undefined' ? performance.now() : 0);

function block(prop: HTMLImageElement,g: CanvasRenderingContext2D, x: number, y: number, s: number, color: number, alpha = 1) {
  const [lt, dk] = COLORS[color] ?? COLORS[1]!;
  g.globalAlpha = alpha;

  rrect(g,x+1,y+1,s-2,s-2,4,lt,dk,1);
  sprite(g,prop,x+s/2,y+s/2,s*1.18,s*1.18,0,.57);
  g.globalAlpha = 1;
}

function slotAt(x: number, y: number): number {
  if (y < TRAY_Y || y > TRAY_Y + TRAY_H) return -1;
  return x < 160 ? 0 : x < 320 ? 1 : 2;
}

/** Top-left grid cell for a dragged piece whose centre is at (px, py - LIFT). */
function snap(shapeIdx: number, px: number, py: number): [number, number] {
  const sh = BLOCK_FIT_SHAPES[shapeIdx]!;
  const col = Math.round((px - (sh.w * CELL) / 2 - BX) / CELL);
  const row = Math.round((py - LIFT - (sh.h * CELL) / 2 - BY) / CELL);
  return [col, row];
}

/** Rows/cols (as cell lists) that would be completed by placing the piece. */
function wouldClear(sim: BlockFitSim, s: number, x: number, y: number): Set<number> {
  const sh = BLOCK_FIT_SHAPES[s]!;
  const N = BLOCK_FIT_N;
  const c = [...sim.cells];
  for (const [dx, dy] of sh.cells) c[(y + dy) * N + x + dx] = 1;
  const out = new Set<number>();
  for (let k = 0; k < N; k += 1) {
    let r = true;
    let cc = true;
    for (let j = 0; j < N; j += 1) {
      if (c[k * N + j] === 0) r = false;
      if (c[j * N + k] === 0) cc = false;
    }
    if (r) for (let j = 0; j < N; j += 1) out.add(k * N + j);
    if (cc) for (let j = 0; j < N; j += 1) out.add(j * N + k);
  }
  return out;
}

function tryPlace(sim: BlockFitSim, ui: Ui, slot: number, x: number, y: number): [number, number, number] | null {
  const s = sim.tray[slot] ?? -1;
  if (s < 0 || !sim.fits(s, x, y) || !puzzleInputAllowed(ui.stamps, sim.elapsedMs)) return null;
  return [slot, x, y];
}

export function create(art:Art){
  const client: TickClientGame<BlockFitConfig, BlockFitSim, Ui> = {
    environment: art.world.src,
    cue: note('triangle',[123,185,246],.08,.043,4100),
    def: BLOCK_FIT,
    backdrop: '#0c0a1d',
    initUi: () => ({ drag: null, pick: -1, kb: null, lines: [], placedAt: 0, trayAt: now(), stamps: [] }),
    pointerDown: (sim, p, ui) => {
      const slot = slotAt(p.x, p.y);
      if (slot >= 0 && (sim.tray[slot] ?? -1) >= 0) {
        ui.drag = { slot, x: p.x, y: p.y, sx: p.x, sy: p.y, moved: false };
        ui.kb = null;
        return null;
      }
      if (ui.pick >= 0 && p.x >= BX && p.x < BX + BS && p.y >= BY && p.y < BY + BS) {
        const s = sim.tray[ui.pick] ?? -1;
        if (s < 0) return null;
        const sh = BLOCK_FIT_SHAPES[s]!;
        const x = Math.floor((p.x - BX) / CELL) - Math.floor((sh.w - 1) / 2);
        const y = Math.floor((p.y - BY) / CELL) - Math.floor((sh.h - 1) / 2);
        const out = tryPlace(sim, ui, ui.pick, x, y);
        if (out) ui.pick = -1;
        return out;
      }
      return null;
    },
    pointerMove: (_sim, p, ui) => {
      if (!ui.drag) return null;
      ui.drag.x = p.x;
      ui.drag.y = p.y;
      if (Math.abs(p.x - ui.drag.sx) + Math.abs(p.y - ui.drag.sy) > 10) ui.drag.moved = true;
      return null;
    },
    pointerUp: (sim, p, ui) => {
      const d = ui.drag;
      ui.drag = null;
      if (!d) return null;
      if (!d.moved) {
        ui.pick = ui.pick === d.slot ? -1 : d.slot;
        return null;
      }
      const s = sim.tray[d.slot] ?? -1;
      if (s < 0) return null;
      const [x, y] = snap(s, p.x, p.y);
      ui.pick = -1;
      return tryPlace(sim, ui, d.slot, x, y);
    },
    keyDown: (sim, key, ui) => {
      if (key === '1' || key === '2' || key === '3') {
        const slot = Number(key) - 1;
        const s = sim.tray[slot] ?? -1;
        if (s < 0) return null;
        const sh = BLOCK_FIT_SHAPES[s]!;
        ui.kb = { slot, x: Math.floor((BLOCK_FIT_N - sh.w) / 2), y: Math.floor((BLOCK_FIT_N - sh.h) / 2) };
        ui.pick = -1;
        return null;
      }
      if (!ui.kb) {
        const first = sim.tray.findIndex((t) => t >= 0);
        if (first < 0) return null;
        if (key.startsWith('Arrow') || key === 'Enter' || key === ' ') {
          ui.kb = { slot: first, x: 2, y: 2 };
          return null;
        }
        return null;
      }
      const s = sim.tray[ui.kb.slot] ?? -1;
      if (s < 0) {
        ui.kb = null;
        return null;
      }
      const sh = BLOCK_FIT_SHAPES[s]!;
      const mv: Record<string, [number, number]> = {
        ArrowUp: [0, -1], w: [0, -1], ArrowDown: [0, 1], s: [0, 1], ArrowLeft: [-1, 0], a: [-1, 0], ArrowRight: [1, 0], d: [1, 0],
      };
      const m = mv[key];
      if (m) {
        ui.kb.x = Math.max(0, Math.min(BLOCK_FIT_N - sh.w, ui.kb.x + m[0]));
        ui.kb.y = Math.max(0, Math.min(BLOCK_FIT_N - sh.h, ui.kb.y + m[1]));
        return null;
      }
      if (key === 'Tab' || key === 'q') {
        for (let k = 1; k <= 3; k += 1) {
          const ns = (ui.kb.slot + k) % 3;
          if ((sim.tray[ns] ?? -1) >= 0) {
            const nsh = BLOCK_FIT_SHAPES[sim.tray[ns]!]!;
            ui.kb = { slot: ns, x: Math.min(ui.kb.x, BLOCK_FIT_N - nsh.w), y: Math.min(ui.kb.y, BLOCK_FIT_N - nsh.h) };
            break;
          }
        }
        return null;
      }
      if (key === 'Enter' || key === ' ') {
        const out = tryPlace(sim, ui, ui.kb.slot, ui.kb.x, ui.kb.y);
        if (out) ui.kb = null;
        return out;
      }
      if (key === 'Escape') ui.kb = null;
      return null;
    },
    captureKeys: ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' ', 'Enter', 'Tab'],
    hud: (sim) => [
      { label: 'Combo', value: sim.combo > 0 ? `x${sim.combo}` : '–', tone: sim.combo >= 2 ? 'good' : undefined },
      { label: 'Lines', value: sim.lines, tone: 'accent' },
    ],
    onFx: (fx, api, sim, ui) => {
      const t = now();
      if (fx.kind === 'place') {
        ui.placedAt = t;
        api.gameSfx?.('blockPlace');
      } else if (fx.kind === 'line' && fx.x !== undefined && fx.y !== undefined) {
        ui.lines.push({ kind: fx.x, idx: fx.y, t });
        for (let j = 0; j < BLOCK_FIT_N; j += 4) {
          const cx = fx.x === 0 ? BX + (j + 2) * CELL : BX + fx.y * CELL + CELL / 2;
          const cy = fx.x === 0 ? BY + fx.y * CELL + CELL / 2 : BY + (j + 2) * CELL;
          api.burst(cx, cy, j % 8 === 0 ? '#fde68a' : '#a5f3fc', 10, 170);
        }
      } else if (fx.kind === 'clear') {
        const n = fx.x ?? 1;
        const c = sim.lastPlaced[0] ?? 27;
        const px = BX + (c % BLOCK_FIT_N) * CELL + CELL / 2;
        const py = BY + Math.floor(c / BLOCK_FIT_N) * CELL;
        api.pop(px, py, `+${fx.v}${(fx.y ?? 1) >= 2 ? `  COMBO x${fx.y}` : ''}`, '#fde68a', n >= 2 ? 24 : 19);
        api.gameSfx?.('lineClear', { step: Math.min(6, n) });
        api.shake(n >= 2 ? 5 : 2);
      } else if (fx.kind === 'allclear') {
        api.pop(W / 2, BY + BS / 2, 'BOARD CLEAR!', '#86efac', 34);
        api.gameSfx?.('lineClear', { pitchShift: 1.25 });
      } else if (fx.kind === 'refill') {
        ui.trayAt = t;
        api.gameSfx?.('blockPick');
      } else if (fx.kind === 'stuck') {
        api.gameSfx?.('invalidPlace');
      }
    },
    draw: (g, sim, ui, t, _cfg, still, low) => {
      const seconds=still?0:sim.elapsedMs/1000;
      vista({...art,g,time:seconds,width:W,height:H,low,still},'#1c172166','#160901cc');
      sprite(g,art.hero,245,31,87,63,.08*Math.sin(seconds*3));
      label(g, 'BLOCK FIT', BX, 34, 22, '#c4b5fd', 'left', 900);
      if (sim.combo >= 2) {
        const pulse = 1 + 0.05 * Math.sin(t / 110);
        label(g, `COMBO x${sim.combo}`, BX + BS, 34, 16 * pulse, '#fcd34d', 'right', 900);
      }
      rrect(g, BX - 8, BY - 8, BS + 16, BS + 16, 16, '#110e2a', 'rgba(196,181,253,0.3)', 2);
      const N = BLOCK_FIT_N;
      // ghost target
      let ghost: { s: number; x: number; y: number } | null = null;
      if (ui.drag && ui.drag.moved) {
        const s = sim.tray[ui.drag.slot] ?? -1;
        if (s >= 0) {
          const [x, y] = snap(s, ui.drag.x, ui.drag.y);
          if (sim.fits(s, x, y)) ghost = { s, x, y };
        }
      } else if (ui.kb) {
        const s = sim.tray[ui.kb.slot] ?? -1;
        if (s >= 0) ghost = { s, x: ui.kb.x, y: ui.kb.y };
      }
      const clearSet = ghost && sim.fits(ghost.s, ghost.x, ghost.y) ? wouldClear(sim, ghost.s, ghost.x, ghost.y) : new Set<number>();
      const ghostColor = ghost ? BLOCK_FIT_SHAPES[ghost.s]!.color : 1;
      const placedSet = new Set(sim.lastPlaced);
      const pop = Math.max(0, 1 - (t - ui.placedAt) / 180);
      for (let i = 0; i < N * N; i += 1) {
        const x = BX + (i % N) * CELL;
        const y = BY + Math.floor(i / N) * CELL;
        const v = sim.cells[i]!;
        if (!v) {
          rrect(g, x + 2, y + 2, CELL - 4, CELL - 4, 7, 'rgba(15,23,42,0.55)', 'rgba(148,163,184,0.12)', 1);
          continue;
        }
        const s = placedSet.has(i) ? 1 + 0.12 * pop : 1;
        const sz = CELL * s;
        block(art.prop,g, x + (CELL - sz) / 2, y + (CELL - sz) / 2, sz, clearSet.has(i) ? ghostColor : v);
        if (clearSet.has(i)) rrect(g, x + 2, y + 2, CELL - 4, CELL - 4, 7, undefined, 'rgba(255,255,255,0.8)', 2);
      }
      if (ghost) {
        const sh = BLOCK_FIT_SHAPES[ghost.s]!;
        const ok = sim.fits(ghost.s, ghost.x, ghost.y);
        for (const [dx, dy] of sh.cells) {
          const gx = BX + (ghost.x + dx) * CELL;
          const gy = BY + (ghost.y + dy) * CELL;
          if (ok) block(art.prop,g, gx, gy, CELL, sh.color, 0.45);
          else rrect(g, gx + 3, gy + 3, CELL - 6, CELL - 6, 7, 'rgba(244,63,94,0.25)', '#fb7185', 2);
        }
      }
      // line clear flashes
      ui.lines = ui.lines.filter((l) => t - l.t < 450);
      for (const l of ui.lines) {
        const a = 1 - (t - l.t) / 450;
        g.fillStyle = `rgba(255,255,255,${0.75 * a})`;
        const grow = (1 - a) * 10;
        if (l.kind === 0) g.fillRect(BX - grow, BY + l.idx * CELL + grow / 2, BS + grow * 2, CELL - grow);
        else g.fillRect(BX + l.idx * CELL + grow / 2, BY - grow, CELL - grow, BS + grow * 2);
      }

      // tray
      rrect(g, 12, TRAY_Y, W - 24, TRAY_H, 18, 'rgba(30,27,75,0.6)', 'rgba(196,181,253,0.2)', 1.5);
      const intro = Math.min(1, (t - ui.trayAt) / 300);
      for (let slot = 0; slot < 3; slot += 1) {
        const s = sim.tray[slot] ?? -1;
        if (s < 0) continue;
        if (ui.drag && ui.drag.slot === slot && ui.drag.moved) continue;
        const sh = BLOCK_FIT_SHAPES[s]!;
        const can = sim.fitsAnywhere(s);
        const sel = ui.pick === slot || (ui.kb !== null && ui.kb.slot === slot);
        const cs = TRAY_CELL * (0.6 + 0.4 * intro);
        const ox = SLOT_X[slot]! - (sh.w * cs) / 2;
        const oy = TRAY_Y + TRAY_H / 2 - (sh.h * cs) / 2 + (1 - intro) * 20;
        if (sel) rrect(g, SLOT_X[slot]! - 70, TRAY_Y + 8, 140, TRAY_H - 16, 14, 'rgba(250,204,21,0.08)', '#facc15', 2);
        for (const [dx, dy] of sh.cells) block(art.prop,g, ox + dx * cs, oy + dy * cs, cs, sh.color, can ? 1 : 0.3);
        label(g, String(slot + 1), SLOT_X[slot]! - 62, TRAY_Y + 20, 11, 'rgba(196,181,253,0.5)', 'center', 800);
      }
      // dragged piece follows the pointer (lifted above the finger)
      if (ui.drag && ui.drag.moved) {
        const s = sim.tray[ui.drag.slot] ?? -1;
        if (s >= 0) {
          const sh = BLOCK_FIT_SHAPES[s]!;
          const cs = CELL * 0.92;
          const ox = ui.drag.x - (sh.w * cs) / 2;
          const oy = ui.drag.y - LIFT - (sh.h * cs) / 2;
          g.shadowColor = 'rgba(0,0,0,0.5)';
          g.shadowBlur = 16;
          for (const [dx, dy] of sh.cells) block(art.prop,g, ox + dx * cs, oy + dy * cs, cs, sh.color, 0.92);
          g.shadowBlur = 0;
        }
      }
      label(
        g,
        ui.pick >= 0 ? 'Tap the board to drop the selected piece' : 'Drag a piece onto the board · fill rows and columns',
        W / 2,
        H - 12,
        12,
        'rgba(203,213,225,0.6)',
      );
    },
  };

  return function BlockFitGame(props: GameEngineProps) {
    return <TickCanvasGame {...props} game={client} />;
  }
}
