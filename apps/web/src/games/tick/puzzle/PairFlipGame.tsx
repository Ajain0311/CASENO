import { plate as artPlate, path as artPath, wash as artWash, moon as artMoon, constellation as artConstellation, type Paint } from '../../kit/scenery';
import {
  PAIR_FLIP,
  PAIR_FLIP_BREAK_MS,
  PAIR_FLIP_HIDDEN,
  PAIR_FLIP_MATCHED,
  type PairFlipConfig,
  type PairFlipSim,
} from '@caseno/shared/gaming';
import type { GameEngineProps } from '../../core/types';
import type { TickClientGame } from '../client-types';
import { label, rrect } from '../fx';
import { TickCanvasGame } from '../TickCanvasGame';
import { puzzleInputAllowed } from './input-rate';

const W = 480;
const H = 640;
const AREA = { x: 20, y: 64, w: 440, h: 548 };

const scenery:Paint=(g,w,h)=>{

  artWash(g,w,h,'#203e4d','#121438','#16282f');
  artConstellation(g,w,h,180,'#94ffec77');
  for(let j=0;j<10;j++){
    artPath(g,'M0 0Q20 -57 51 -40Q43 -6 0 0Z','#98ffe117',j*56,h);
  }

};

interface Ui {
  face: number[];
  matchedAt: Map<number, number>;
  missAt: Map<number, number>;
  dealAt: number;
  cur: number;
  showCur: boolean;
  last: number;
  stamps: number[];
}

const now = () => (typeof performance !== 'undefined' ? performance.now() : 0);

function layout(sim: PairFlipSim) {
  const cw = AREA.w / sim.cols;
  const ch = AREA.h / sim.rows;
  const w = Math.min(cw - 10, (ch - 10) * 0.78);
  const h = w / 0.78;
  const gx = AREA.x + (AREA.w - cw * sim.cols) / 2;
  const gy = AREA.y + (AREA.h - ch * sim.rows) / 2;
  return { cw, ch, w, h, gx, gy };
}
function cardCenter(sim: PairFlipSim, i: number) {
  const L = layout(sim);
  return { x: L.gx + (i % sim.cols) * L.cw + L.cw / 2, y: L.gy + Math.floor(i / sim.cols) * L.ch + L.ch / 2, w: L.w, h: L.h };
}
function cardAt(sim: PairFlipSim, x: number, y: number): number {
  for (let i = 0; i < sim.cards.length; i += 1) {
    const c = cardCenter(sim, i);
    if (Math.abs(x - c.x) <= c.w / 2 + 4 && Math.abs(y - c.y) <= c.h / 2 + 4) return i;
  }
  return -1;
}

const SYMBOL_COLORS = [
  '#f43f5e', '#f97316', '#eab308', '#22c55e', '#06b6d4', '#ec4899', '#8b5cf6', '#3b82f6',
  '#14b8a6', '#facc15', '#f59e0b', '#0ea5e9', '#84cc16', '#d946ef', '#ef4444',
];

function poly(g: CanvasRenderingContext2D, cx: number, cy: number, r: number, n: number, rot: number, inner = 0) {
  g.beginPath();
  const steps = inner ? n * 2 : n;
  for (let k = 0; k < steps; k += 1) {
    const a = rot + (k * Math.PI * 2) / steps;
    const rr = inner && k % 2 === 1 ? inner : r;
    const px = cx + Math.cos(a) * rr;
    const py = cy + Math.sin(a) * rr;
    if (k === 0) g.moveTo(px, py);
    else g.lineTo(px, py);
  }
  g.closePath();
}

/** Original, simple vector symbols — each pair differs in both shape and colour. */
function drawSymbol(g: CanvasRenderingContext2D, id: number, cx: number, cy: number, r: number) {
  const col = SYMBOL_COLORS[id % SYMBOL_COLORS.length]!;
  const grd = g.createRadialGradient(cx - r * 0.3, cy - r * 0.35, r * 0.1, cx, cy, r * 1.1);
  grd.addColorStop(0, '#ffffff');
  grd.addColorStop(0.25, col);
  grd.addColorStop(1, col);
  g.fillStyle = grd;
  g.strokeStyle = 'rgba(15,23,42,0.35)';
  g.lineWidth = Math.max(1.5, r * 0.07);
  const P = Math.PI;
  switch (id) {
    case 0:
      g.beginPath();
      g.arc(cx, cy, r * 0.8, 0, P * 2);
      break;
    case 1:
      g.beginPath();
      g.roundRect(cx - r * 0.72, cy - r * 0.72, r * 1.44, r * 1.44, r * 0.18);
      break;
    case 2:
      poly(g, cx, cy + r * 0.12, r * 0.9, 3, -P / 2);
      break;
    case 3:
      poly(g, cx, cy, r * 0.9, 4, -P / 2);
      break;
    case 4:
      poly(g, cx, cy + r * 0.05, r * 0.92, 5, -P / 2, r * 0.4);
      break;
    case 5:
      g.beginPath();
      g.moveTo(cx, cy + r * 0.8);
      g.bezierCurveTo(cx - r * 1.2, cy - r * 0.1, cx - r * 0.55, cy - r * 1.05, cx, cy - r * 0.38);
      g.bezierCurveTo(cx + r * 0.55, cy - r * 1.05, cx + r * 1.2, cy - r * 0.1, cx, cy + r * 0.8);
      g.closePath();
      break;
    case 6:
      poly(g, cx, cy, r * 0.85, 6, 0);
      break;
    case 7:
      g.beginPath();
      g.arc(cx, cy, r * 0.82, 0, P * 2);
      g.arc(cx, cy, r * 0.42, 0, P * 2, true);
      break;
    case 8: {
      const a = r * 0.28;
      const b = r * 0.82;
      g.beginPath();
      g.moveTo(cx - a, cy - b);
      g.lineTo(cx + a, cy - b);
      g.lineTo(cx + a, cy - a);
      g.lineTo(cx + b, cy - a);
      g.lineTo(cx + b, cy + a);
      g.lineTo(cx + a, cy + a);
      g.lineTo(cx + a, cy + b);
      g.lineTo(cx - a, cy + b);
      g.lineTo(cx - a, cy + a);
      g.lineTo(cx - b, cy + a);
      g.lineTo(cx - b, cy - a);
      g.lineTo(cx - a, cy - a);
      g.closePath();
      break;
    }
    case 9:
      g.beginPath();
      g.arc(cx, cy, r * 0.82, P * 0.25, P * 1.75, false);
      g.arc(cx + r * 0.38, cy - r * 0.1, r * 0.6, P * 1.55, P * 0.45, true);
      g.closePath();
      break;
    case 10:
      g.beginPath();
      g.moveTo(cx + r * 0.2, cy - r * 0.9);
      g.lineTo(cx - r * 0.55, cy + r * 0.12);
      g.lineTo(cx - r * 0.02, cy + r * 0.12);
      g.lineTo(cx - r * 0.25, cy + r * 0.9);
      g.lineTo(cx + r * 0.6, cy - r * 0.18);
      g.lineTo(cx + r * 0.06, cy - r * 0.18);
      g.closePath();
      break;
    case 11:
      g.beginPath();
      g.moveTo(cx, cy - r * 0.92);
      g.bezierCurveTo(cx + r * 0.25, cy - r * 0.4, cx + r * 0.72, cy, cx + r * 0.72, cy + r * 0.3);
      g.arc(cx, cy + r * 0.3, r * 0.72, 0, P, false);
      g.bezierCurveTo(cx - r * 0.72, cy, cx - r * 0.25, cy - r * 0.4, cx, cy - r * 0.92);
      g.closePath();
      break;
    case 12:
      g.beginPath();
      g.moveTo(cx - r * 0.75, cy + r * 0.75);
      g.quadraticCurveTo(cx - r * 0.85, cy - r * 0.85, cx + r * 0.8, cy - r * 0.8);
      g.quadraticCurveTo(cx + r * 0.85, cy + r * 0.85, cx - r * 0.75, cy + r * 0.75);
      g.closePath();
      break;
    case 13:
      g.beginPath();
      for (let k = 0; k < 4; k += 1) {
        const a = (k * P) / 2 + P / 4;
        g.moveTo(cx + Math.cos(a) * r * 0.42 + r * 0.38, cy + Math.sin(a) * r * 0.42);
        g.arc(cx + Math.cos(a) * r * 0.42, cy + Math.sin(a) * r * 0.42, r * 0.38, 0, P * 2);
      }
      break;
    default:
      g.beginPath();
      g.moveTo(cx - r * 0.85, cy + r * 0.6);
      g.lineTo(cx - r * 0.85, cy - r * 0.5);
      g.lineTo(cx - r * 0.42, cy - r * 0.05);
      g.lineTo(cx, cy - r * 0.75);
      g.lineTo(cx + r * 0.42, cy - r * 0.05);
      g.lineTo(cx + r * 0.85, cy - r * 0.5);
      g.lineTo(cx + r * 0.85, cy + r * 0.6);
      g.closePath();
      break;
  }
  g.fill('evenodd');
  g.stroke();
  if (id === 13) {
    g.beginPath();
    g.arc(cx, cy, r * 0.26, 0, P * 2);
    g.fillStyle = '#fef9c3';
    g.fill();
  }
}

const KEY_MOVE: Record<string, [number, number]> = {
  ArrowUp: [0, -1], w: [0, -1], W: [0, -1],
  ArrowDown: [0, 1], s: [0, 1], S: [0, 1],
  ArrowLeft: [-1, 0], a: [-1, 0], A: [-1, 0],
  ArrowRight: [1, 0], d: [1, 0], D: [1, 0],
};

const client: TickClientGame<PairFlipConfig, PairFlipSim, Ui> = {
  def: PAIR_FLIP,
  backdrop: '#0a1020',
  initUi: () => ({ face: [], matchedAt: new Map(), missAt: new Map(), dealAt: now(), cur: 0, showCur: false, last: now(), stamps: [] }),
  pointerDown: (sim, p, ui) => {
    ui.showCur = false;
    const i = cardAt(sim, p.x, p.y);
    if (i < 0) return null;
    ui.cur = i;
    return sim.state[i] === PAIR_FLIP_HIDDEN && puzzleInputAllowed(ui.stamps, sim.elapsedMs) ? [0, i] : null;
  },
  keyDown: (sim, key, ui) => {
    const mv = KEY_MOVE[key];
    const n = sim.cards.length;
    if (mv) {
      ui.showCur = true;
      const c = ui.cur % sim.cols;
      const r = Math.floor(ui.cur / sim.cols);
      ui.cur = ((r + mv[1] + sim.rows) % sim.rows) * sim.cols + ((c + mv[0] + sim.cols) % sim.cols);
      return null;
    }
    if ((key === 'Enter' || key === ' ') && ui.cur < n) {
      ui.showCur = true;
      return sim.state[ui.cur] === PAIR_FLIP_HIDDEN && puzzleInputAllowed(ui.stamps, sim.elapsedMs) ? [0, ui.cur] : null;
    }
    return null;
  },
  captureKeys: ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' ', 'Enter'],
  hud: (sim) => [
    { label: 'Level', value: sim.level, tone: 'accent' },
    { label: 'Streak', value: sim.streak > 0 ? `x${Math.min(sim.streak, 99)}` : '–', tone: sim.streak >= 2 ? 'good' : undefined },
    { label: 'Pairs', value: sim.pairsLeft },
  ],
  onFx: (fx, api, sim, ui) => {
    const t = now();
    if (fx.kind === 'flip') api.gameSfx?.('cardFlip');
    else if (fx.kind === 'match' && fx.x !== undefined && fx.y !== undefined) {
      for (const i of [fx.x, fx.y]) {
        ui.matchedAt.set(i, t);
        const c = cardCenter(sim, i);
        api.burst(c.x, c.y, '#fde68a', 12, 150);
      }
      const c = cardCenter(sim, fx.y);
      api.pop(c.x, c.y - c.h / 2 - 6, `+${fx.v} ${fx.text ?? ''}`, '#fde68a', 18);
      api.gameSfx?.(sim.streak >= 3 ? 'streakMatch' : 'pairMatch', { pan: (c.x / W) * 2 - 1, step: Math.min(6, sim.streak) });
    } else if (fx.kind === 'miss' && fx.x !== undefined && fx.y !== undefined) {
      ui.missAt.set(fx.x, t);
      ui.missAt.set(fx.y, t);
      api.gameSfx?.('pairMismatch');
    } else if (fx.kind === 'clear') {
      api.pop(W / 2, H / 2 - 30, fx.text === 'perfect' ? 'PERFECT GRID!' : 'GRID CLEARED!', '#86efac', 30);
      api.burst(W / 2, H / 2, '#86efac', 36, 240);
      api.gameSfx?.('streakMatch');
    } else if (fx.kind === 'deal') {
      ui.dealAt = t;
      ui.face = [];
      ui.matchedAt.clear();
      ui.missAt.clear();
      ui.cur = Math.min(ui.cur, sim.cards.length - 1);
      if (sim.level > 1) api.gameSfx?.('cardFlip');
    }
  },
  draw: (g, sim, ui, t) => {
    const dt = Math.min(64, Math.max(0, t - ui.last));
    ui.last = t;
    artPlate(g,W,H,scenery);
    // soft lattice backdrop
    g.strokeStyle = 'rgba(56,189,248,0.05)';
    g.lineWidth = 1;
    for (let k = -H; k < W; k += 36) {
      g.beginPath();
      g.moveTo(k, 0);
      g.lineTo(k + H, H);
      g.stroke();
    }
    label(g, 'PAIR FLIP', 22, 32, 22, '#5eead4', 'left', 900);
    label(g, `Level ${sim.level} · ${sim.cols}×${sim.rows}`, 150, 33, 14, 'rgba(204,251,241,0.7)', 'left', 700);
    if (sim.streak >= 2) {
      const pulse = 1 + 0.06 * Math.sin(t / 120);
      rrect(g, W - 112, 18, 92, 30, 15, 'rgba(245,158,11,0.18)', '#f59e0b', 1.5);
      label(g, `STREAK x${Math.min(sim.streak, 99)}`, W - 66, 33, 13 * pulse, '#fcd34d', 'center', 900);
    }
    const n = sim.cards.length;
    if (ui.face.length !== n) ui.face = new Array<number>(n).fill(0);
    for (let i = 0; i < n; i += 1) {
      const target = sim.state[i] === PAIR_FLIP_HIDDEN ? 0 : 1;
      const f = ui.face[i] ?? 0;
      ui.face[i] = target > f ? Math.min(1, f + dt / 170) : Math.max(0, f - dt / 170);
    }
    for (let i = 0; i < n; i += 1) {
      const c = cardCenter(sim, i);
      const deal = Math.min(1, Math.max(0, (t - ui.dealAt - i * 28) / 260));
      if (deal <= 0) continue;
      const ease = 1 - (1 - deal) * (1 - deal);
      const p = ui.face[i] ?? 0;
      const sx = Math.max(0.04, Math.abs(Math.cos(p * Math.PI)));
      const miss = ui.missAt.get(i);
      const shake = miss !== undefined && t - miss < 320 ? Math.sin((t - miss) / 18) * 4 * (1 - (t - miss) / 320) : 0;
      const matched = sim.state[i] === PAIR_FLIP_MATCHED;
      const ma = ui.matchedAt.get(i);
      const glow = ma !== undefined ? Math.max(0, 1 - (t - ma) / 600) : 0;
      const cw = c.w * sx * ease;
      const chh = c.h * ease;
      const lift = Math.sin(p * Math.PI) * 7;
      const x = c.x - cw / 2 + shake;
      const y = c.y - chh / 2 + (1 - ease) * 30 - lift;
      // Soft contact shadow
      g.fillStyle = `rgba(0,0,0,${0.32 * ease})`;
      g.beginPath();
      g.roundRect(x + 2, y + 4 + lift * 0.6, cw, chh, 10);
      g.fill();
      g.save();
      g.globalAlpha = ease * (matched && glow === 0 ? 0.55 : 1);
      if (glow > 0) {
        g.shadowColor = '#fde68a';
        g.shadowBlur = 24 * glow;
      }
      if (p < 0.5) {
        const grd = g.createLinearGradient(x, y, x + cw, y + chh);
        grd.addColorStop(0, '#0f766e');
        grd.addColorStop(1, '#1e3a8a');
        rrect(g, x, y, cw, chh, 10, grd, 'rgba(94,234,212,0.65)', 2);
        g.shadowBlur = 0;
        // Metallic inner frame & corner pips
        if (cw > 18) {
          rrect(g, x + 5 * sx, y + 5, Math.max(2, cw - 10 * sx), chh - 10, 6, undefined, 'rgba(253,230,138,0.28)', 1);
        }

        g.save();
        g.translate(c.x+shake,c.y);
        g.scale(cw/82,chh/96);
        for(let n=0;n<8;n++){
          g.rotate(Math.PI/4);
          artPath(g,'M0 -32 8 -14 0 -4 -8 -14Z M0 -25 4 -14 0 -9 -4 -14Z','#fbd99f');
        }
        artMoon(g,0,0,8,'#fffbd4','#db9143');
        g.restore();
      } else {
        const grd = g.createLinearGradient(x, y, x, y + chh);
        grd.addColorStop(0, matched ? '#fefce8' : '#f8fafc');
        grd.addColorStop(1, matched ? '#fde68a' : '#cbd5e1');
        rrect(g, x, y, cw, chh, 10, grd, matched ? '#f59e0b' : 'rgba(148,163,184,0.8)', 2);
        g.shadowBlur = 0;
        g.save();
        g.translate(c.x + shake, c.y);
        g.scale(sx, 1);
        drawSymbol(g, sim.cards[i]!, 0, 0, Math.min(c.w, c.h) * 0.36);
        g.restore();
        if (matched) label(g, '✓', x + cw - 12, y + 13, 13, '#b45309', 'center', 900);
      }
      g.restore();
      if (ui.showCur && i === ui.cur) rrect(g, c.x - c.w / 2 - 4, c.y - c.h / 2 - 4, c.w + 8, c.h + 8, 13, undefined, '#fbbf24', 3);
    }
    label(g, 'Find every matching pair · streaks multiply points', W / 2, H - 14, 12, 'rgba(203,213,225,0.6)');

    if (sim.breakMs > 0) {
      const a = Math.min(1, (PAIR_FLIP_BREAK_MS - sim.breakMs) / 250);
      g.globalAlpha = a;
      g.fillStyle = 'rgba(5,10,20,0.6)';
      g.fillRect(0, AREA.y, W, AREA.h);
      rrect(g, W / 2 - 150, H / 2 - 50, 300, 100, 18, '#134e4a', '#5eead4', 2);
      label(g, `LEVEL ${sim.level} CLEAR`, W / 2, H / 2 - 16, 24, '#f0fdfa', 'center', 900);
      label(g, `Bonus +${sim.lastLevelBonus} · bigger grid next`, W / 2, H / 2 + 18, 14, '#99f6e4', 'center', 700);
      g.globalAlpha = 1;
    }
  },
};

export default function PairFlipGame(props: GameEngineProps) {
  return <TickCanvasGame {...props} game={client} />;
}
