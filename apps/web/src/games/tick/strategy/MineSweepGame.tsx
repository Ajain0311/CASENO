import { type Art, note, sprite, vista } from '../../kit/materials';
import { path as artPath } from '../../kit/scenery';
import {
  MINE_SWEEP,
  MINE_SWEEP_FLAG,
  MINE_SWEEP_HIDDEN,
  MINE_SWEEP_OPEN,
  type MineSweepConfig,
  type MineSweepSim,
} from '@caseno/shared/gaming';
import type { GameEngineProps } from '../../core/types';
import type { TickClientGame } from '../client-types';
import { circle, label, rrect } from '../fx';
import { TickCanvasGame } from '../TickCanvasGame';
import { banner, button, clamp01, easeOutCubic, hit, statChip, type Btn } from './board-kit';

const W = 480;
const H = 680;
const AREA = { x: 12, y: 124, w: 456, h: 476 };
const LONG_PRESS_MS = 420;
const BTN_REVEAL: Btn = { x: 40, y: 614, w: 190, h: 48 };
const BTN_FLAG: Btn = { x: 250, y: 614, w: 190, h: 48 };
const NUM_COLORS = ['', '#38bdf8', '#4ade80', '#f87171', '#a78bfa', '#fb923c', '#22d3ee', '#f472b6', '#e2e8f0'];

interface Ripple {
  x: number;
  y: number;
  start: number;
  until: number;
}


interface Ui {
  flagMode: boolean;
  cursor: { x: number; y: number };
  hover: { x: number; y: number } | null;
  press: { x: number; y: number; at: number; done: boolean } | null;
  /** Cell -> reveal animation start (ms, performance clock). */
  openAt: Map<number, number>;
  flagAt: Map<number, number>;
  ripples: Ripple[];
  origin: number;
  boardKey: number;
  phaseAt: number;
  lastPhase: string;
}

function layout(sim: MineSweepSim) {
  const cell = Math.floor(Math.min(AREA.w / sim.cols, AREA.h / sim.rows));
  const bw = cell * sim.cols;
  const bh = cell * sim.rows;
  return { cell, x0: AREA.x + Math.floor((AREA.w - bw) / 2), y0: AREA.y + Math.floor((AREA.h - bh) / 2), bw, bh };
}

function cellAt(sim: MineSweepSim, px: number, py: number): { x: number; y: number } | null {
  const L = layout(sim);
  const x = Math.floor((px - L.x0) / L.cell);
  const y = Math.floor((py - L.y0) / L.cell);
  return sim.inBounds(x, y) ? { x, y } : null;
}

function drawFlag(g: CanvasRenderingContext2D, cx: number, cy: number, s: number): void {

  g.save();
  g.translate(cx,cy);
  g.scale(s/36,s/36);
  artPath(g,'M-11 11 -7 7H-5V-13H-2V7H6L10 11Z','#faf2c5');
  artPath(g,'M-3 -13 14 -8 -3 0Z','#ff4143');
  artPath(g,'M-2 -12 10 -8 -2 -9Z','#ffa37e');
  g.restore();
}

function drawMine(g: CanvasRenderingContext2D, cx: number, cy: number, s: number): void {
  g.strokeStyle = '#0f172a';
  g.lineWidth = Math.max(1.5, s * 0.07);
  for (let k = 0; k < 4; k += 1) {
    const a = (k * Math.PI) / 4;
    g.beginPath();
    g.moveTo(cx - Math.cos(a) * s * 0.34, cy - Math.sin(a) * s * 0.34);
    g.lineTo(cx + Math.cos(a) * s * 0.34, cy + Math.sin(a) * s * 0.34);
    g.stroke();
  }
  const grd = g.createRadialGradient(cx - s * 0.08, cy - s * 0.08, 1, cx, cy, s * 0.24);
  grd.addColorStop(0, '#64748b');
  grd.addColorStop(1, '#020617');
  circle(g, cx, cy, s * 0.22, grd);
  circle(g, cx - s * 0.07, cy - s * 0.07, s * 0.05, 'rgba(255,255,255,0.8)');
}

function act(sim: MineSweepSim, ui: Ui, x: number, y: number, flag: boolean): [number, number, number] | null {
  if (sim.phase !== 'play') return null;
  const i = sim.idx(x, y);
  const st = sim.state[i];
  ui.cursor = { x, y };
  if (st === MINE_SWEEP_OPEN) return sim.adj[i]! > 0 ? [2, x, y] : null;
  if (flag) return sim.generated ? [1, x, y] : null;
  if (st === MINE_SWEEP_FLAG) return null;
  ui.origin = i;
  return [0, x, y];
}

export function create(art:Art){
  const client: TickClientGame<MineSweepConfig, MineSweepSim, Ui> = {
    environment: art.world.src,
    cue: note('sine',[175,350,525],.128,.047,680),
    def: MINE_SWEEP,
    backdrop: '#06121a',
    initUi: () => ({
      flagMode: false,
      cursor: { x: 3, y: 3 },
      hover: null,
      press: null,
      openAt: new Map(),
      flagAt: new Map(),
      ripples: [],
      origin: -1,
      boardKey: -1,
      phaseAt: 0,
      lastPhase: 'play',
    }),
    pointerDown: (sim, p, ui) => {
      if (hit(BTN_REVEAL, p.x, p.y)) {
        ui.flagMode = false;
        return null;
      }
      if (hit(BTN_FLAG, p.x, p.y)) {
        ui.flagMode = true;
        return null;
      }
      const c = cellAt(sim, p.x, p.y);
      ui.press = c ? { x: c.x, y: c.y, at: sim.elapsedMs, done: false } : null;
      return null;
    },
    pointerMove: (sim, p, ui) => {
      ui.hover = cellAt(sim, p.x, p.y);
      if (ui.press && (!ui.hover || ui.hover.x !== ui.press.x || ui.hover.y !== ui.press.y)) ui.press = null;
    },
    pointerUp: (sim, p, ui) => {
      const pr = ui.press;
      ui.press = null;
      if (!pr || pr.done) return null;
      const c = cellAt(sim, p.x, p.y);
      if (!c || c.x !== pr.x || c.y !== pr.y) return null;
      return act(sim, ui, c.x, c.y, ui.flagMode);
    },
    tick: (sim, ui) => {
      const pr = ui.press;
      if (!pr || pr.done || sim.elapsedMs - pr.at < LONG_PRESS_MS) return null;
      pr.done = true;
      // Long press = the opposite of the current mode's main action (flag in reveal mode).
      return act(sim, ui, pr.x, pr.y, !ui.flagMode);
    },
    keyDown: (sim, key, ui) => {
      const c = ui.cursor;
      if (key === 'ArrowLeft') c.x = Math.max(0, c.x - 1);
      else if (key === 'ArrowRight') c.x = Math.min(sim.cols - 1, c.x + 1);
      else if (key === 'ArrowUp') c.y = Math.max(0, c.y - 1);
      else if (key === 'ArrowDown') c.y = Math.min(sim.rows - 1, c.y + 1);
      else if (key === ' ' || key === 'Enter') return act(sim, ui, Math.min(c.x, sim.cols - 1), Math.min(c.y, sim.rows - 1), ui.flagMode);
      else if (key === 'f' || key === 'F') return act(sim, ui, Math.min(c.x, sim.cols - 1), Math.min(c.y, sim.rows - 1), true);
      else if (key === 'm' || key === 'M' || key === 'Tab') ui.flagMode = !ui.flagMode;
      ui.hover = null;
      return null;
    },
    captureKeys: ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', ' ', 'Enter', 'Tab'],
    hud: (sim) => [
      { label: 'Level', value: sim.level, tone: 'accent' },
      { label: 'Mines', value: Math.max(0, sim.mineCount - sim.flags) },
      { label: 'Cleared', value: sim.boardsCleared, tone: 'good' },
    ],
    onFx: (fx, api, sim, ui) => {
      const L = layout(sim);
      const i = fx.x ?? 0;
      const px = L.x0 + (i % sim.cols) * L.cell + L.cell / 2;
      const py = L.y0 + Math.floor(i / sim.cols) * L.cell + L.cell / 2;
      const pan = (px / W) * 2 - 1;
      if (fx.kind === 'open') {
        const rNow = performance.now();
        ui.ripples.push({ x: px, y: py, start: rNow, until: rNow + 320 });
        api.gameSfx?.('cellPress', { pan });
      } else if (fx.kind === 'flood') {
        const rNow = performance.now();
        ui.ripples.push({ x: px, y: py, start: rNow, until: rNow + 420 });
        api.gameSfx?.('cascadeReveal', { pan });
        api.pop(px, py - 14, `+${fx.v}`, '#99f6e4', 18);
      } else if (fx.kind === 'flag') {
        ui.flagAt.set(i, performance.now());
        api.gameSfx?.('flagToggle', { pan });
      } else if (fx.kind === 'unflag') {
        ui.flagAt.delete(i);
        api.gameSfx?.('flagToggle', { pan, pitchShift: 0.85 });
      } else if (fx.kind === 'boom') {
        api.sfx('boom');
        api.shake(10);
        api.burst(px, py, '#f97316', 30, 260);
        api.burst(px, py, '#fde047', 14, 180);
      } else if (fx.kind === 'cleared') {
        api.gameSfx?.('boardSolved');
        api.burst(W / 2, AREA.y + AREA.h / 2, '#2dd4bf', 30, 240);
      } else if (fx.kind === 'board') api.gameSfx?.('cascadeReveal', { pitchShift: 1.1 });
    },
    draw: (g, sim, ui, now, _cfg, still, low) => {
      const seconds=still?0:sim.elapsedMs/1000;
      vista({...art,g,time:seconds,width:client.def.meta.width,height:client.def.meta.height,low,still},'#2b191388','#021210dd');
      sprite(g,art.hero,431,34,89,72);
      sprite(g,art.prop,350,33,56,56,.1*Math.sin(seconds*2));

      label(g, 'MINE SWEEP', 20, 32, 24, '#5eead4', 'left', 900);
      label(g, `Field ${sim.boardIndex + 1} · ${sim.cols}×${sim.rows} · ${sim.mineCount} mines`, 20, 58, 13, '#94a3b8', 'left', 600);
      statChip(g, W - 20 - 92 * 2 - 6, 74, 'LEVEL', String(sim.level), '#5eead4');
      statChip(g, W - 20 - 92, 74, 'MINES LEFT', String(Math.max(0, sim.mineCount - sim.flags)), '#f87171');
      const secs = Math.floor(sim.boardMs / 1000);
      label(g, `⏱ ${secs}s on this field`, 20, 94, 13, '#cbd5e1', 'left', 600);

      const key = sim.boardIndex;
      if (ui.boardKey !== key) {
        ui.boardKey = key;
        ui.openAt.clear();
        ui.flagAt.clear();
        ui.origin = -1;
      }
      if (ui.lastPhase !== sim.phase) {
        ui.lastPhase = sim.phase;
        ui.phaseAt = now;
      }

      const L = layout(sim);
      rrect(g, L.x0 - 8, L.y0 - 8, L.bw + 16, L.bh + 16, 14, 'rgba(2,12,18,0.9)', 'rgba(94,234,212,0.35)', 2);
      const ox = ui.origin >= 0 ? ui.origin % sim.cols : 0;
      const oy = ui.origin >= 0 ? Math.floor(ui.origin / sim.cols) : 0;
      const showMines = sim.phase === 'boom';
      const gap = Math.max(1.5, L.cell * 0.05);
      const cur = ui.hover ?? ui.cursor;
      for (let y = 0; y < sim.rows; y += 1) {
        for (let x = 0; x < sim.cols; x += 1) {
          const i = sim.idx(x, y);
          const st = sim.state[i];
          const px = L.x0 + x * L.cell;
          const py = L.y0 + y * L.cell;
          const s = L.cell - gap * 2;
          const cx = px + L.cell / 2;
          const cy = py + L.cell / 2;
          if (st === MINE_SWEEP_OPEN) {
            if (!ui.openAt.has(i)) {
              const d = ui.origin >= 0 ? Math.max(Math.abs(x - ox), Math.abs(y - oy)) : 0;
              ui.openAt.set(i, now + d * 22);
            }
            const t = clamp01((now - ui.openAt.get(i)!) / 160);
            if (t <= 0) {
              rrect(g, px + gap, py + gap, s, s, 6, '#1f5662');
            } else {
              const k = 0.55 + 0.45 * easeOutCubic(t);
              const ss = s * k;
              rrect(g, cx - ss / 2, cy - ss / 2, ss, ss, 5, i === sim.exploded ? '#b91c1c' : 'rgba(15,42,52,0.95)', 'rgba(45,212,191,0.12)', 1);
              const n = sim.adj[i]!;
              if (n > 0) label(g, String(n), cx, cy + 1, L.cell * 0.5 * k, NUM_COLORS[n]!, 'center', 900);
            }
          } else {
            const pressing = ui.press && ui.press.x === x && ui.press.y === y && !ui.press.done;
            const inset = pressing ? 1.5 : 0;
            rrect(g, px + gap + inset, py + gap + inset, s - inset * 2, s - inset * 2, 6, pressing ? '#1d5a66' : '#246b78', 'rgba(13,42,50,0.9)', 1);
            g.fillStyle = 'rgba(255,255,255,0.16)';
            g.fillRect(px + gap + 3 + inset, py + gap + 2 + inset, s - 6 - inset * 2, 2);
            g.fillStyle = 'rgba(0,0,0,0.22)';
            g.fillRect(px + gap + 3 + inset, py + gap + s - 4 - inset, s - 6 - inset * 2, 2);
            if (showMines && sim.mines[i] && st !== MINE_SWEEP_FLAG) {
              rrect(g, px + gap, py + gap, s, s, 6, i === sim.exploded ? '#dc2626' : 'rgba(127,29,29,0.75)');
              sprite(g,art.prop,cx,cy,L.cell,L.cell);
            }
            if (st === MINE_SWEEP_FLAG) {
              const ft = clamp01((now - (ui.flagAt.get(i) ?? 0)) / 180);
              const fScale = ft < 1 ? 0.6 + 0.4 * easeOutCubic(ft) : 1;
              drawFlag(g, cx, cy, L.cell * fScale);
              if (showMines && !sim.mines[i]) {
                g.strokeStyle = '#fbbf24';
                g.lineWidth = 2.5;
                g.beginPath();
                g.moveTo(px + gap + 5, py + gap + 5);
                g.lineTo(px + gap + s - 5, py + gap + s - 5);
                g.stroke();
              }
            }
            if (st === MINE_SWEEP_HIDDEN && ui.press && ui.press.x === x && ui.press.y === y && !ui.press.done) {
              const hold = clamp01((sim.elapsedMs - ui.press.at) / LONG_PRESS_MS);
              g.strokeStyle = '#fbbf24';
              g.lineWidth = 3;
              g.beginPath();
              g.arc(cx, cy, L.cell * 0.36, -Math.PI / 2, -Math.PI / 2 + hold * Math.PI * 2);
              g.stroke();
            }
          }
          if (sim.phase === 'play' && cur.x === x && cur.y === y) {
            rrect(g, px + 1, py + 1, L.cell - 2, L.cell - 2, 7, undefined, ui.flagMode ? '#f87171' : '#fde68a', 2);
          }
        }
      }

      // selection ripples
      for (let i = ui.ripples.length - 1; i >= 0; i -= 1) {
        const rp = ui.ripples[i]!;
        if (now >= rp.until) {
          ui.ripples.splice(i, 1);
          continue;
        }
        const rt = (now - rp.start) / (rp.until - rp.start);
        circle(g, rp.x, rp.y, 6 + rt * 28, undefined, `rgba(94,234,212,${(1 - rt) * 0.75})`, 2);
      }

      if (!sim.generated && sim.phase === 'play') {
        const a = 0.6 + 0.4 * Math.sin(now / 300);
        g.globalAlpha = a;
        label(g, 'Tap anywhere — the first tap is always safe', W / 2, L.y0 + L.bh / 2, 16, '#f0fdfa', 'center', 800);
        g.globalAlpha = 1;
      }

      const since = now - ui.phaseAt;
      if (sim.phase === 'boom' && since > 350) {
        banner(g, W / 2, AREA.y + AREA.h / 2, 'BOOM!', sim.lastGain < 0 ? `${sim.lastGain} field points · new field…` : 'new field…', '#f87171', clamp01((since - 350) / 250));
      } else if (sim.phase === 'cleared' && since > 200) {
        banner(g, W / 2, AREA.y + AREA.h / 2, 'FIELD CLEAR!', `+${sim.lastGain} · bigger field next`, '#2dd4bf', clamp01((since - 200) / 250));
      }

      button(g, BTN_REVEAL, '⛏  Reveal', '#2dd4bf', { active: !ui.flagMode });
      button(g, BTN_FLAG, '⚑  Flag', '#f87171', { active: ui.flagMode });
      label(g, 'Long-press = other action · tap a number to open around it', W / 2, 672, 11, 'rgba(203,213,225,0.65)');
    },
  };

  return function MineSweepGame(props: GameEngineProps) {
    return <TickCanvasGame {...props} game={client} />;
  }
}
