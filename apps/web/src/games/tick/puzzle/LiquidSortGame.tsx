import { type Art, note, sprite, vista } from '../../kit/materials';

import {
  LIQUID_SORT,
  LIQUID_SORT_BREAK_MS,
  LIQUID_SORT_CAP,
  LIQUID_SORT_POUR,
  LIQUID_SORT_RESTART,
  LIQUID_SORT_UNDO,
  type LiquidSortConfig,
  type LiquidSortSim,
} from '@caseno/shared/gaming';
import type { GameEngineProps } from '../../core/types';
import type { TickClientGame } from '../client-types';
import { label, rrect } from '../fx';
import { TickCanvasGame } from '../TickCanvasGame';
import { puzzleInputAllowed } from './input-rate';

const W = 480;
const H = 640;
const UNIT = 34;
const TUBE_W = 46;
const TUBE_H = UNIT * LIQUID_SORT_CAP + 22;
const BTN_Y = 572;
const BTN = { undo: { x: 60, w: 170 }, restart: { x: 250, w: 170 } };

const LIQ = ['#ef4444', '#f97316', '#facc15', '#22c55e', '#14b8a6', '#3b82f6', '#8b5cf6', '#ec4899', '#a16207', '#e2e8f0'];


interface Ui {
  sel: number;
  cur: number;
  kb: boolean;
  pour: { from: number; to: number; n: number; color: number; t: number } | null;
  shake: { i: number; t: number } | null;
  doneAt: Map<number, number>;
  levelAt: number;
  stamps: number[];
}

const now = () => (typeof performance !== 'undefined' ? performance.now() : 0);

function layout(n: number, i: number) {
  const rows = n > 7 ? 2 : 1;
  const perRow = Math.ceil(n / rows);
  const row = Math.floor(i / perRow);
  const inRow = row === rows - 1 ? n - perRow * (rows - 1) : perRow;
  const k = i - row * perRow;
  const gap = Math.min(64, (W - 40) / inRow);
  const x = W / 2 + (k - (inRow - 1) / 2) * gap;
  const y = rows === 1 ? 200 : 96 + row * 230;
  return { x, y };
}
function tubeAt(n: number, px: number, py: number): number {
  for (let i = 0; i < n; i += 1) {
    const { x, y } = layout(n, i);
    if (Math.abs(px - x) <= TUBE_W / 2 + 8 && py >= y - 30 && py <= y + TUBE_H + 10) return i;
  }
  return -1;
}

function pick(sim: LiquidSortSim, ui: Ui, i: number): [number, number, number] | null {
  if (sim.breakMs > 0 || i < 0) return null;
  if (ui.sel < 0) {
    if (sim.tubes[i]!.length > 0) ui.sel = i;
    return null;
  }
  if (ui.sel === i) {
    ui.sel = -1;
    return null;
  }
  const from = ui.sel;
  if (!sim.canPour(from, i)) {
    ui.shake = { i, t: now() };
    if (sim.tubes[i]!.length > 0) ui.sel = i;
    return null;
  }
  ui.sel = -1;
  return puzzleInputAllowed(ui.stamps, sim.elapsedMs) ? [LIQUID_SORT_POUR, from, i] : null;
}

function action(sim: LiquidSortSim, ui: Ui, a: number): [number, number, number] | null {
  if (sim.breakMs > 0 || !puzzleInputAllowed(ui.stamps, sim.elapsedMs)) return null;
  ui.sel = -1;
  return [a, 0, 0];
}

export function create(art:Art){
  const client: TickClientGame<LiquidSortConfig, LiquidSortSim, Ui> = {
    environment: art.world.src,
    cue: note('sine',[294,588,882],.16,.094,2700),
    def: LIQUID_SORT,
    backdrop: '#0a0f1c',
    initUi: () => ({ sel: -1, cur: 0, kb: false, pour: null, shake: null, doneAt: new Map(), levelAt: now(), stamps: [] }),
    pointerDown: (sim, p, ui) => {
      ui.kb = false;
      if (p.y >= BTN_Y && p.y <= BTN_Y + 44) {
        if (p.x >= BTN.undo.x && p.x <= BTN.undo.x + BTN.undo.w) return action(sim, ui, LIQUID_SORT_UNDO);
        if (p.x >= BTN.restart.x && p.x <= BTN.restart.x + BTN.restart.w) return action(sim, ui, LIQUID_SORT_RESTART);
      }
      return pick(sim, ui, tubeAt(sim.tubes.length, p.x, p.y));
    },
    keyDown: (sim, key, ui) => {
      const n = sim.tubes.length;
      if (key === 'u' || key === 'U' || key === 'Backspace') return action(sim, ui, LIQUID_SORT_UNDO);
      if (key === 'r' || key === 'R') return action(sim, ui, LIQUID_SORT_RESTART);
      if (key >= '0' && key <= '9' && key.length === 1) {
        const i = key === '0' ? 9 : Number(key) - 1;
        return i < n ? pick(sim, ui, i) : null;
      }
      if (key === 'ArrowLeft' || key === 'ArrowRight' || key === 'ArrowUp' || key === 'ArrowDown') {
        ui.kb = true;
        const d = key === 'ArrowLeft' || key === 'ArrowUp' ? -1 : 1;
        ui.cur = (ui.cur + d + n) % n;
        return null;
      }
      if (key === 'Enter' || key === ' ') {
        ui.kb = true;
        return pick(sim, ui, ui.cur);
      }
      if (key === 'Escape') ui.sel = -1;
      return null;
    },
    captureKeys: ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' ', 'Enter', 'Backspace'],
    hud: (sim) => [
      { label: 'Level', value: sim.level, tone: 'accent' },
      { label: 'Pours', value: `${sim.moves}/${sim.par}`, tone: sim.moves <= sim.par ? 'good' : undefined },
    ],
    onFx: (fx, api, sim, ui) => {
      const t = now();
      if (fx.kind === 'pour' && fx.x !== undefined && fx.y !== undefined) {
        ui.pour = { from: fx.x, to: fx.y, n: fx.v ?? 1, color: Number(fx.text ?? 0), t };
        const { x } = layout(sim.tubes.length, fx.y);
        api.gameSfx?.('liquidPour', { pan: (x / W) * 2 - 1 });
      } else if (fx.kind === 'tube' && fx.x !== undefined) {
        ui.doneAt.set(fx.x, t);
        const { x, y } = layout(sim.tubes.length, fx.x);
        api.burst(x, y + 10, '#fde68a', 14, 150);
        if (fx.v) api.pop(x, y - 22, `+${fx.v}`, '#fde68a', 16);
        api.gameSfx?.('tubeComplete', { pan: (x / W) * 2 - 1 });
      } else if (fx.kind === 'solved') {
        api.pop(W / 2, 300, 'SORTED!', '#86efac', 34);
        api.burst(W / 2, 300, '#86efac', 36, 240);
        api.gameSfx?.('tubeComplete', { pitchShift: 1.15 });
      } else if (fx.kind === 'undo') api.gameSfx?.('tubeSelect');
      else if (fx.kind === 'restart') {
        api.gameSfx?.('invalidPour');
        ui.doneAt.clear();
      } else if (fx.kind === 'level') {
        ui.levelAt = t;
        ui.doneAt.clear();
        ui.sel = -1;
        ui.pour = null;
        if (sim.level > 1) api.gameSfx?.('tubeSelect', { pitchShift: 1.2 });
      }
    },
    draw: (g, sim, ui, t, _cfg, still, low) => {
      const seconds=still?0:sim.elapsedMs/1000;
      vista({...art,g,time:seconds,width:W,height:H,low,still},'#16074488','#050623cc');
      sprite(g,art.hero,43,33,72,64);
      sprite(g,art.prop,258,33,55,57,.11*Math.sin(seconds*2));
      label(g, 'LIQUID SORT', 89, 34, 22, '#7dd3fc', 'left', 900);
      label(g, `Level ${sim.level} · ${sim.colors} colours`, W - 22, 35, 13, 'rgba(186,230,253,0.7)', 'right', 700);
      const n = sim.tubes.length;
      const pour = ui.pour && t - ui.pour.t < 380 ? ui.pour : null;
      const pp = pour ? (t - pour.t) / 380 : 1;
      for (let i = 0; i < n; i += 1) {
        const { x } = layout(n, i);
        let { y } = layout(n, i);
        const intro = Math.min(1, Math.max(0, (t - ui.levelAt - i * 40) / 300));
        y += (1 - intro) * 40;
        if (ui.sel === i) y -= 22;
        let sx = 0;
        if (ui.shake && ui.shake.i === i && t - ui.shake.t < 300) sx = Math.sin((t - ui.shake.t) / 25) * 5 * (1 - (t - ui.shake.t) / 300);
        const left = x - TUBE_W / 2 + sx;
        const tube = sim.tubes[i]!;
        g.globalAlpha = intro;
        // Soft contact shadow below tube
        g.fillStyle = 'rgba(0,0,0,0.36)';
        g.beginPath();
        g.ellipse(x + sx, y + TUBE_H + 5, TUBE_W * 0.44, 5, 0, 0, Math.PI * 2);
        g.fill();
        // liquid
        const base = y + TUBE_H - 8;
        g.save();
        g.beginPath();
        g.roundRect(left + 4, y + 6, TUBE_W - 8, TUBE_H - 10, [4, 4, TUBE_W / 2 - 4, TUBE_W / 2 - 4]);
        g.clip();
        const units = tube.map((c) => ({ c, h: 1 }));
        if (pour && pour.to === i) for (let k = 0; k < pour.n && units.length - 1 - k >= 0; k += 1) units[units.length - 1 - k]!.h = pp;
        if (pour && pour.from === i) for (let k = 0; k < pour.n; k += 1) units.push({ c: pour.color, h: 1 - pp });
        let yy = base;
        units.forEach((u, k) => {
          const hgt = UNIT * u.h;
          yy -= hgt;
          const col = LIQ[u.c % LIQ.length]!;
          const grd = g.createLinearGradient(left, 0, left + TUBE_W, 0);
          grd.addColorStop(0, col);
          grd.addColorStop(0.35, '#ffffff55');
          grd.addColorStop(0.45, col);
          grd.addColorStop(1, '#00000066');
          g.fillStyle = col;
          g.fillRect(left + 4, yy, TUBE_W - 8, hgt + 0.5);
          g.fillStyle = grd;
          g.globalAlpha = intro * 0.45;
          g.fillRect(left + 4, yy, TUBE_W - 8, hgt + 0.5);
          g.globalAlpha = intro;
          if (k === units.length - 1 && hgt > 3) {
            g.fillStyle = 'rgba(255,255,255,0.4)';
            g.beginPath();
            g.ellipse(x + sx, yy + 1 + Math.sin(t / 160 + i) * 0.8, (TUBE_W - 10) / 2, 3.2, 0, 0, Math.PI * 2);
            g.fill();
          }
        });
        g.restore();

        for(let k=1;k<=7;k++){
          const tick=y+TUBE_H*k/8;
          g.fillStyle='#faffffbb';
          g.fillRect(left+4,tick,k%2?5:10,1.5);
        }
        // glass + flared top lip + dual edge reflections
        g.beginPath();
        g.roundRect(left, y, TUBE_W, TUBE_H, [6, 6, TUBE_W / 2, TUBE_W / 2]);
        g.strokeStyle = ui.sel === i ? '#fde68a' : ui.kb && ui.cur === i ? '#7dd3fc' : 'rgba(203,213,225,0.65)';
        g.lineWidth = ui.sel === i || (ui.kb && ui.cur === i) ? 3 : 2;
        g.stroke();
        rrect(g, left - 3, y - 3, TUBE_W + 6, 6, 3, 'rgba(255,255,255,0.14)', 'rgba(226,232,240,0.45)', 1);
        g.fillStyle = 'rgba(255,255,255,0.12)';
        g.fillRect(left + 6, y + 8, 5, TUBE_H - 28);
        g.fillStyle = 'rgba(255,255,255,0.06)';
        g.fillRect(left + TUBE_W - 9, y + 12, 3, TUBE_H - 34);
        const full = tube.length === LIQUID_SORT_CAP && tube.every((c) => c === tube[0]);
        if (full) {
          const da = ui.doneAt.get(i);
          const glow = da !== undefined ? Math.max(0, 1 - (t - da) / 700) : 0;
          if (glow > 0) {
            g.shadowColor = '#fde68a';
            g.shadowBlur = 20 * glow;
          }
          rrect(g, left - 3, y - 8, TUBE_W + 6, 12, 4, '#b45309', '#fcd34d', 1.5);
          g.shadowBlur = 0;
        }
        label(g, String((i + 1) % 10), x + sx, y + TUBE_H + 14, 11, 'rgba(148,163,184,0.6)', 'center', 700);
        g.globalAlpha = 1;
      }
      // pour stream
      if (pour) {
        const a = layout(n, pour.from);
        const b = layout(n, pour.to);
        g.strokeStyle = LIQ[pour.color % LIQ.length]!;
        g.lineWidth = 6 * (1 - pp) + 2;
        g.globalAlpha = 1 - pp * 0.6;
        g.beginPath();
        g.moveTo(a.x, a.y - 4);
        g.quadraticCurveTo((a.x + b.x) / 2, Math.min(a.y, b.y) - 70, b.x, b.y + 6);
        g.stroke();
        g.globalAlpha = 1;
      }
      // buttons
      const btn = (b: { x: number; w: number }, text: string, ok: boolean) => {
        rrect(g, b.x, BTN_Y, b.w, 44, 14, ok ? '#1e3a5f' : '#111827', ok ? 'rgba(125,211,252,0.5)' : 'rgba(148,163,184,0.2)', 1.5);
        label(g, text, b.x + b.w / 2, BTN_Y + 22, 15, ok ? '#e0f2fe' : 'rgba(148,163,184,0.5)', 'center', 800);
      };
      btn(BTN.undo, '↶ Undo (U)', sim.breakMs <= 0);
      btn(BTN.restart, '⟲ Restart (R)', sim.breakMs <= 0 && sim.moves > 0);
      label(g, 'Tap a tube, then another to pour onto the same colour', W / 2, H - 14, 12, 'rgba(203,213,225,0.6)');
      if (sim.breakMs > 0) {
        const a = Math.min(1, (LIQUID_SORT_BREAK_MS - sim.breakMs) / 250);
        g.globalAlpha = a;
        rrect(g, W / 2 - 150, 250, 300, 96, 18, '#0c4a6e', '#7dd3fc', 2);
        label(g, `LEVEL ${sim.level} SORTED`, W / 2, 284, 24, '#f0f9ff', 'center', 900);
        label(g, `+${sim.lastLevelGain} · one more colour next`, W / 2, 318, 14, '#bae6fd', 'center', 700);
        g.globalAlpha = 1;
      }
    },
  };

  return function LiquidSortGame(props: GameEngineProps) {
    return <TickCanvasGame {...props} game={client} />;
  }
}
