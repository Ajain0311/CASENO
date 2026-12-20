import { type Art, note, sprite, vista } from '../../kit/materials';
import { path as artPath } from '../../kit/scenery';
import {
  GEM_SWAP,
  GEM_SWAP_COL,
  GEM_SWAP_N,
  GEM_SWAP_NOVA,
  GEM_SWAP_ROW,
  type GemSwapConfig,
  type GemSwapFrame,
  type GemSwapSim,
} from '@caseno/shared/gaming';
import type { GameEngineProps } from '../../core/types';
import type { TickClientGame } from '../client-types';
import type { FxApi } from '../fx';
import { label, rrect } from '../fx';
import { TickCanvasGame } from '../TickCanvasGame';
import { puzzleInputAllowed } from './input-rate';

const W = 480;
const H = 600;
const N = GEM_SWAP_N;
const CELL = 54;
const BX = 24;
const BY = 74;
const BS = CELL * N;
const FALL_MS = 210;
const CLEAR_MS = 230;

const GEM: [string, string, string][] = [
  ['#fecdd3', '#e11d48', '#881337'],
  ['#bfdbfe', '#2563eb', '#1e3a8a'],
  ['#bbf7d0', '#16a34a', '#14532d'],
  ['#fef08a', '#eab308', '#854d0e'],
  ['#e9d5ff', '#9333ea', '#581c87'],
  ['#fed7aa', '#ea580c', '#7c2d12'],
  ['#a5f3fc', '#0891b2', '#164e63'],
];


interface Ui {
  pos: Map<number, { x: number; y: number; vy: number }>;
  moveNo: number;
  queue: GemSwapFrame[];
  fi: number;
  phaseAt: number;
  clearing: boolean;
  disp: GemSwapFrame | null;
  gains: number[];
  sel: number;
  drag: { cell: number; x: number; y: number } | null;
  cur: number;
  grab: boolean;
  kb: boolean;
  invalid: { a: number; b: number; t: number } | null;
  beams: { kind: number; idx: number; t: number }[];
  banner: { text: string; t: number } | null;
  api: FxApi | null;
  last: number;
  stamps: number[];
}

const now = () => (typeof performance !== 'undefined' ? performance.now() : 0);
const cellX = (i: number) => BX + (i % N) * CELL + CELL / 2;
const cellY = (i: number) => BY + Math.floor(i / N) * CELL + CELL / 2;
const cellAt = (x: number, y: number) =>
  x < BX || y < BY || x >= BX + BS || y >= BY + BS ? -1 : Math.floor((y - BY) / CELL) * N + Math.floor((x - BX) / CELL);
const dirBetween = (a: number, b: number) => {
  const dx = (b % N) - (a % N);
  const dy = Math.floor(b / N) - Math.floor(a / N);
  if (dx === 0 && dy === -1) return 0;
  if (dx === 1 && dy === 0) return 1;
  if (dx === 0 && dy === 1) return 2;
  if (dx === -1 && dy === 0) return 3;
  return -1;
};

function shapePath(g: CanvasRenderingContext2D, c: number, x: number, y: number, r: number) {
  const sides = [8, 4, 3, 6, 0, 4, 5][c] ?? 0;
  g.beginPath();
  if (sides === 0) {
    g.arc(x, y, r * 0.9, 0, Math.PI * 2);
    return;
  }
  const rot = c === 5 ? Math.PI / 4 : sides === 3 ? -Math.PI / 2 : sides === 5 ? -Math.PI / 2 : sides === 4 ? -Math.PI / 2 : Math.PI / 8;
  const rr = sides === 3 ? r * 1.05 : c === 5 ? r * 1.1 : r;
  for (let k = 0; k < sides; k += 1) {
    const a = rot + (k * Math.PI * 2) / sides;
    const px = x + Math.cos(a) * rr;
    const py = y + Math.sin(a) * rr * (sides === 3 ? 1 : 1) + (sides === 3 ? r * 0.15 : 0);
    if (k === 0) g.moveTo(px, py);
    else g.lineTo(px, py);
  }
  g.closePath();
}

function drawGem(g: CanvasRenderingContext2D, color: number, special: number, x: number, y: number, r: number, t: number) {
  if (special === GEM_SWAP_NOVA) {
    const grd = g.createRadialGradient(x - r * 0.3, y - r * 0.3, r * 0.1, x, y, r);
    grd.addColorStop(0, '#ffffff');
    grd.addColorStop(0.35, '#1e1b4b');
    grd.addColorStop(1, '#020617');
    g.shadowColor = '#e0e7ff';
    g.shadowBlur = 14;
    g.beginPath();
    g.arc(x, y, r * 0.92, 0, Math.PI * 2);
    g.fillStyle = grd;
    g.fill();
    g.shadowBlur = 0;
    for (let k = 0; k < 7; k += 1) {
      const a = t / 500 + (k * Math.PI * 2) / 7;
      g.beginPath();
      g.arc(x + Math.cos(a) * r * 0.55, y + Math.sin(a) * r * 0.55, r * 0.14, 0, Math.PI * 2);
      g.fillStyle = GEM[k]![1];
      g.fill();
    }
    return;
  }
  const [lt, mid, dk] = GEM[color % GEM.length]!;
  // Contact shadow
  shapePath(g, color, x, y + 2.5, r * 0.88);
  g.fillStyle = 'rgba(0,0,0,0.35)';
  g.fill();
  const grd = g.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.08, x, y, r * 1.1);
  grd.addColorStop(0, lt);
  grd.addColorStop(0.45, mid);
  grd.addColorStop(1, dk);
  shapePath(g, color, x, y, r * 0.88);
  g.fillStyle = grd;
  g.fill();
  g.strokeStyle = 'rgba(255,255,255,0.42)';
  g.lineWidth = 1.5;
  g.stroke();

  g.save();
  g.clip();
  g.translate(x,y);
  for(let n=0;n<8;n++){
    g.rotate(Math.PI/4);
    artPath(g,'M0 0 0 -26 18 -18Z',n%2?'#ffffff44':'#09082733',0,0,r/20);
  }
  g.restore();
  shapePath(g,color,x,y,r*.43);
  g.fillStyle=mid;
  g.fill();
  g.strokeStyle=lt;
  g.stroke();
  // Primary + secondary specular highlight + animated sparkle
  g.beginPath();
  g.ellipse(x - r * 0.22, y - r * 0.3, r * 0.26, r * 0.13, -0.5, 0, Math.PI * 2);
  g.fillStyle = 'rgba(255,255,255,0.62)';
  g.fill();
  const glint = 0.35 + 0.65 * Math.max(0, Math.sin(t / 320 + color * 1.7));
  g.fillStyle = `rgba(255,255,255,${0.7 * glint})`;
  g.beginPath();
  g.arc(x + r * 0.26, y - r * 0.26, r * 0.08 * (0.7 + 0.5 * glint), 0, Math.PI * 2);
  g.fill();
  if (special === GEM_SWAP_ROW || special === GEM_SWAP_COL) {
    g.save();
    g.strokeStyle = 'rgba(255,255,255,0.9)';
    g.lineWidth = 3;
    g.shadowColor = '#ffffff';
    g.shadowBlur = 8 + 4 * Math.sin(t / 150);
    for (const o of [-0.3, 0.3]) {
      g.beginPath();
      if (special === GEM_SWAP_ROW) {
        g.moveTo(x - r * 0.75, y + o * r);
        g.lineTo(x + r * 0.75, y + o * r);
      } else {
        g.moveTo(x + o * r, y - r * 0.75);
        g.lineTo(x + o * r, y + r * 0.75);
      }
      g.stroke();
    }
    g.restore();
  }
}

function enterFrame(ui: Ui, f: GemSwapFrame, t: number) {
  ui.disp = f;
  ui.phaseAt = t;
  ui.clearing = false;
  const fresh = new Array<number>(N).fill(0);
  for (let i = 0; i < N * N; i += 1) if (!ui.pos.has(f.ids[i]!)) fresh[i % N] = (fresh[i % N] ?? 0) + 1;
  for (let i = 0; i < N * N; i += 1) {
    const id = f.ids[i]!;
    if (!ui.pos.has(id)) ui.pos.set(id, { x: cellX(i), y: cellY(i) - (fresh[i % N] ?? 1) * CELL - 10, vy: 0 });
  }
}

function startClear(ui: Ui, f: GemSwapFrame, t: number) {
  ui.clearing = true;
  ui.phaseAt = t;
  const api = ui.api;
  const gain = ui.gains.shift();
  let sx = 0;
  let sy = 0;
  for (const i of f.cleared) {
    sx += cellX(i);
    sy += cellY(i);
    if (api && f.cleared.length < 30) api.burst(cellX(i), cellY(i), GEM[f.gems[i]! % GEM.length]![1], 5, 130);
    const sp = f.special[i];
    if (sp === GEM_SWAP_ROW) ui.beams.push({ kind: 0, idx: Math.floor(i / N), t });
    if (sp === GEM_SWAP_COL) ui.beams.push({ kind: 1, idx: i % N, t });
    if (sp === GEM_SWAP_NOVA) api?.sfx('boom');
  }
  if (api && f.cleared.length > 0) {
    if (gain !== undefined) api.pop(sx / f.cleared.length, sy / f.cleared.length, `+${gain}`, '#fde68a', f.cleared.length >= 6 ? 24 : 18);
    api.sfx(ui.fi >= 1 ? 'great' : 'pop');
    if (f.cleared.length >= 10) api.shake(5);
  }
}

const busy = (ui: Ui) => ui.queue.length > 0;

function trySwap(sim: GemSwapSim, ui: Ui, a: number, dir: number): [number, number] | null {
  if (busy(ui) || dir < 0 || !puzzleInputAllowed(ui.stamps, sim.elapsedMs)) return null;
  ui.sel = -1;
  return [dir, a];
}

const KEY_DIR: Record<string, number> = { ArrowUp: 0, w: 0, ArrowRight: 1, d: 1, ArrowDown: 2, s: 2, ArrowLeft: 3, a: 3 };

export function create(art:Art){
  const client: TickClientGame<GemSwapConfig, GemSwapSim, Ui> = {
    environment: art.world.src,
    cue: note('sine',[880,1175,1760],.21,.054,5050),
    def: GEM_SWAP,
    backdrop: '#07101f',
    initUi: () => ({
      pos: new Map(),
      moveNo: 0,
      queue: [],
      fi: 0,
      phaseAt: 0,
      clearing: false,
      disp: null,
      gains: [],
      sel: -1,
      drag: null,
      cur: 27,
      grab: false,
      kb: false,
      invalid: null,
      beams: [],
      banner: null,
      api: null,
      last: now(),
      stamps: [],
    }),
    pointerDown: (sim, p, ui) => {
      ui.kb = false;
      const c = cellAt(p.x, p.y);
      if (c < 0) return null;
      if (ui.sel >= 0 && ui.sel !== c) {
        const d = dirBetween(ui.sel, c);
        if (d >= 0) return trySwap(sim, ui, ui.sel, d);
      }
      ui.sel = ui.sel === c ? -1 : c;
      ui.drag = { cell: c, x: p.x, y: p.y };
      return null;
    },
    pointerMove: (sim, p, ui) => {
      const d = ui.drag;
      if (!d) return null;
      const dx = p.x - d.x;
      const dy = p.y - d.y;
      if (Math.max(Math.abs(dx), Math.abs(dy)) < CELL * 0.4) return null;
      ui.drag = null;
      const dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 1 : 3) : dy > 0 ? 2 : 0;
      return trySwap(sim, ui, d.cell, dir);
    },
    pointerUp: (_s, _p, ui) => {
      ui.drag = null;
      return null;
    },
    keyDown: (sim, key, ui) => {
      ui.kb = true;
      const d = KEY_DIR[key] ?? KEY_DIR[key.toLowerCase()];
      if (d !== undefined) {
        if (ui.grab) {
          ui.grab = false;
          return trySwap(sim, ui, ui.cur, d);
        }
        const x = ui.cur % N;
        const y = Math.floor(ui.cur / N);
        const nx = Math.max(0, Math.min(N - 1, x + (d === 1 ? 1 : d === 3 ? -1 : 0)));
        const ny = Math.max(0, Math.min(N - 1, y + (d === 2 ? 1 : d === 0 ? -1 : 0)));
        ui.cur = ny * N + nx;
        return null;
      }
      if (key === ' ' || key === 'Enter') ui.grab = !ui.grab;
      if (key === 'Escape') ui.grab = false;
      return null;
    },
    captureKeys: ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' ', 'Enter'],
    hud: (sim) => [
      { label: 'Moves', value: sim.moves },
      { label: 'Best chain', value: sim.bestCascade, tone: sim.bestCascade >= 3 ? 'good' : undefined },
    ],
    onFx: (fx, api, _sim, ui) => {
      ui.api = api;
      const t = now();
      if (fx.kind === 'invalid' && fx.x !== undefined && fx.y !== undefined) {
        ui.invalid = { a: fx.x, b: fx.y, t };
        api.gameSfx?.('gemSelect', { pitchShift: 0.6 });
      } else if (fx.kind === 'swap') api.gameSfx?.('gemSwap');
      else if (fx.kind === 'clear') {
        ui.gains.push(fx.v ?? 0);
        api.gameSfx?.('gemMatch');
      } else if (fx.kind === 'special') api.gameSfx?.('cascadeCombo');
      else if (fx.kind === 'cascade') {
        ui.banner = { text: (fx.x ?? 0) >= 5 ? `MEGA CHAIN x${fx.x}` : `CHAIN x${fx.x}`, t: t + 400 };
        api.gameSfx?.('cascadeCombo', { step: Math.min(8, fx.x ?? 1) });
      } else if (fx.kind === 'shuffle') ui.banner = { text: 'NO MOVES · SHUFFLE', t: t + 500 };
    },
    draw: (g, sim, ui, t, _cfg, still, low) => {
      const dt = Math.min(50, Math.max(0, t - ui.last));
      ui.last = t;
      // advance the cascade player
      if (sim.moveNo !== ui.moveNo) {
        ui.moveNo = sim.moveNo;
        ui.queue = sim.frames.slice();
        ui.fi = 0;
        if (ui.queue[0]) enterFrame(ui, ui.queue[0], t);
      }
      if (ui.queue.length > 0) {
        const f = ui.queue[ui.fi]!;
        if (!ui.clearing && t - ui.phaseAt >= FALL_MS) {
          if (f.cleared.length > 0) startClear(ui, f, t);
          else {
            ui.queue = [];
            ui.disp = null;
          }
        } else if (ui.clearing && t - ui.phaseAt >= CLEAR_MS) {
          for (const i of f.cleared) ui.pos.delete(f.ids[i]!);
          ui.fi += 1;
          const nf = ui.queue[ui.fi];
          if (nf) enterFrame(ui, nf, t);
          else {
            ui.queue = [];
            ui.disp = null;
          }
        }
      }
      const view = ui.disp ?? { gems: sim.gems, special: sim.special, ids: sim.ids, cleared: [] };
      if (!ui.disp && ui.pos.size === 0) enterFrame(ui, { ...view }, t);
      ui.disp = ui.queue.length > 0 ? ui.disp : null;

      const seconds=still?0:sim.elapsedMs/1000;
      vista({...art,g,time:seconds,width:W,height:H,low,still},'#28364166','#100924dd');
      sprite(g,art.hero,42,34,79,66);
      sprite(g,art.prop,248,34,46,46,seconds*.48);
      label(g, 'GEM SWAP', 92, 36, 20, '#93c5fd', 'left', 900);
      label(g, '4 = line · 5 = nova', W - BX, 38, 12, 'rgba(191,219,254,0.6)', 'right', 700);
      rrect(g, BX - 8, BY - 8, BS + 16, BS + 16, 16, '#0b1530', 'rgba(251,191,36,0.45)', 2.5);
      for (let i = 0; i < N * N; i += 1) {
        const x = BX + (i % N) * CELL;
        const y = BY + Math.floor(i / N) * CELL;
        g.fillStyle = ((i % N) + Math.floor(i / N)) % 2 === 0 ? 'rgba(148,163,184,0.07)' : 'rgba(148,163,184,0.03)';
        g.fillRect(x, y, CELL, CELL);
      }
      g.save();
      g.beginPath();
      g.rect(BX - 4, BY - 4, BS + 8, BS + 8);
      g.clip();
      const clearSet = ui.clearing && ui.queue[ui.fi] ? new Set(ui.queue[ui.fi]!.cleared) : null;
      const live = new Set<number>();
      for (let i = 0; i < N * N; i += 1) {
        const id = view.ids[i]!;
        live.add(id);
        let p = ui.pos.get(id);
        if (!p) {
          p = { x: cellX(i), y: cellY(i) - CELL * 8, vy: 0 };
          ui.pos.set(id, p);
        }
        const tx = cellX(i);
        const ty = cellY(i);
        p.x += (tx - p.x) * Math.min(1, dt / 70);
        if (p.y < ty) {
          p.vy += dt * 0.0045;
          p.y = Math.min(ty, p.y + p.vy * dt);
          if (p.y >= ty) p.vy = 0;
        } else {
          p.y += (ty - p.y) * Math.min(1, dt / 70);
          p.vy = 0;
        }
        let ox = 0;
        let oy = 0;
        if (ui.invalid && (i === ui.invalid.a || i === ui.invalid.b) && t - ui.invalid.t < 260) {
          const other = i === ui.invalid.a ? ui.invalid.b : ui.invalid.a;
          const k = Math.sin(((t - ui.invalid.t) / 260) * Math.PI) * 0.35;
          ox = (cellX(other) - tx) * k;
          oy = (cellY(other) - ty) * k;
        }
        let scale = 1;
        if (clearSet && clearSet.has(i)) {
          const k = Math.min(1, (t - ui.phaseAt) / CLEAR_MS);
          scale = 1 + 0.25 * Math.sin(k * Math.PI) - k;
          if (scale <= 0.02) continue;
          g.globalAlpha = Math.max(0, 1 - k * 0.6);
        }
        const selected = (!ui.kb && ui.sel === i) || (ui.kb && ui.cur === i);
        if (selected) {
          rrect(g, tx - CELL / 2 + 3, ty - CELL / 2 + 3, CELL - 6, CELL - 6, 10, ui.grab ? 'rgba(250,204,21,0.25)' : 'rgba(255,255,255,0.12)', ui.grab ? '#facc15' : 'rgba(255,255,255,0.7)', 2);
        }
        const bob = selected ? Math.sin(t / 140) * 2 : 0;
        drawGem(g, view.gems[i]!, view.special[i]!, p.x + ox, p.y + oy + bob, (CELL / 2 - 4) * scale, t);
        g.globalAlpha = 1;
      }
      g.restore();
      if (ui.pos.size > 160) for (const k of ui.pos.keys()) if (!live.has(k)) ui.pos.delete(k);
      // line-gem beams
      ui.beams = ui.beams.filter((b) => t - b.t < 380);
      for (const b of ui.beams) {
        const a = 1 - (t - b.t) / 380;
        g.fillStyle = `rgba(255,255,255,${0.8 * a})`;
        const w = CELL * (0.3 + 0.7 * a);
        if (b.kind === 0) g.fillRect(BX, BY + b.idx * CELL + (CELL - w) / 2, BS, w);
        else g.fillRect(BX + b.idx * CELL + (CELL - w) / 2, BY, w, BS);
      }
      if (ui.banner && t > ui.banner.t - 400 && t - ui.banner.t < 900) {
        const a = Math.min(1, (t - ui.banner.t + 400) / 200) * Math.min(1, (900 - (t - ui.banner.t)) / 300);
        g.globalAlpha = Math.max(0, a);
        rrect(g, W / 2 - 130, BY + BS / 2 - 26, 260, 52, 26, 'rgba(15,23,42,0.85)', '#fbbf24', 2);
        label(g, ui.banner.text, W / 2, BY + BS / 2, 22, '#fde68a', 'center', 900);
        g.globalAlpha = 1;
      }
      label(g, ui.kb ? 'Arrows move · Space grabs · arrow swaps' : 'Drag a gem onto a neighbour, or tap two neighbours', W / 2, BY + BS + 34, 13, 'rgba(203,213,225,0.65)');
    },
  };

  return function GemSwapGame(props: GameEngineProps) {
    return <TickCanvasGame {...props} game={client} />;
  }
}
