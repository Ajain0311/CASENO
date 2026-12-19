import { plate as artPlate, path as artPath, wash as artWash, horizon as artHorizon, type Paint } from '../../kit/scenery';
import { MAZE_ESCAPE, MAZE_ESCAPE_BREAK_MS, type MazeEscapeConfig, type MazeEscapeSim } from '@caseno/shared/gaming';
import type { GameEngineProps } from '../../core/types';
import type { TickClientGame, TickEmit } from '../client-types';
import { circle, label, rrect } from '../fx';
import { TickCanvasGame } from '../TickCanvasGame';
import { puzzleInputAllowed } from './input-rate';

const W = 480;
const H = 640;
const AREA = { x: 16, y: 64, w: 448, h: 552 };
const DX = [0, 1, 0, -1];
const DY = [-1, 0, 1, 0];
const KEY_DIR: Record<string, number> = {
  ArrowUp: 0, w: 0, W: 0, ArrowRight: 1, d: 1, D: 1, ArrowDown: 2, s: 2, S: 2, ArrowLeft: 3, a: 3, A: 3,
};

const scenery:Paint=(g,w,h)=>{

  artWash(g,w,h,'#103a42','#071825','#09231f');
  for(let n=0;n<34;n++){
    const x=n%2?4:w-4;
    artPath(g,'M0 0 24 -26 7 -10 16 5Z','#36b59255',x,n*23,n%2?1:-1,1);
  }
  artHorizon(g,w,h,'M0 0 19 -29 29 -10 46 -46 73 -4 101 -21V0Z','#32847055',63,4);

};

interface Ui {
  start: { x: number; y: number } | null;
  heldTag: number;
  trail: { x: number; y: number; t: number }[];
  mazeAt: number;
  stamps: number[];
  cfg: MazeEscapeConfig;
}

const now = () => (typeof performance !== 'undefined' ? performance.now() : 0);

function geo(sim: MazeEscapeSim) {
  const cs = Math.floor(Math.min(AREA.w / sim.cols, AREA.h / sim.rows));
  const ox = W / 2 - (sim.cols * cs) / 2;
  const oy = AREA.y + (AREA.h - sim.rows * cs) / 2;
  return { cs, ox, oy };
}
function playerXY(sim: MazeEscapeSim, cfg: MazeEscapeConfig) {
  const { cs, ox, oy } = geo(sim);
  let x = sim.pos % sim.cols;
  let y = Math.floor(sim.pos / sim.cols);
  if (sim.dir >= 0) {
    const f = Math.min(1, sim.prog / cfg.cellMs);
    x += DX[sim.dir]! * f;
    y += DY[sim.dir]! * f;
  }
  return { x: ox + (x + 0.5) * cs, y: oy + (y + 0.5) * cs };
}

const send = (sim: MazeEscapeSim, ui: Ui, a: number): TickEmit =>
  sim.breakMs <= 0 && puzzleInputAllowed(ui.stamps, sim.elapsedMs) ? [a] : null;

const client: TickClientGame<MazeEscapeConfig, MazeEscapeSim, Ui> = {
  def: MAZE_ESCAPE,
  backdrop: '#050b14',
  initUi: (_s, cfg) => ({ start: null, heldTag: -1, trail: [], mazeAt: now(), stamps: [], cfg }),
  pointerDown: (_s, p, ui) => {
    ui.start = { x: p.x, y: p.y };
  },
  pointerUp: (sim, p, ui) => {
    const st = ui.start;
    ui.start = null;
    if (!st) return null;
    let dx = p.x - st.x;
    let dy = p.y - st.y;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 18) {
      // tap: head toward the tapped point
      const pl = playerXY(sim, ui.cfg);
      dx = p.x - pl.x;
      dy = p.y - pl.y;
      if (Math.max(Math.abs(dx), Math.abs(dy)) < 6) return send(sim, ui, 4);
    }
    return send(sim, ui, Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 1 : 3) : dy > 0 ? 2 : 0);
  },
  keyDown: (sim, key, ui) => {
    if (key === ' ') return send(sim, ui, 4);
    const d = KEY_DIR[key];
    if (d === undefined) return null;
    ui.heldTag = sim.stops * 1000 + sim.level;
    return send(sim, ui, d);
  },
  tick: (sim, ui, keys) => {
    // held key: once the runner stops at a junction, continue in the held direction
    if (sim.dir >= 0 || sim.breakMs > 0) return null;
    const tag = sim.stops * 1000 + sim.level;
    if (tag === ui.heldTag) return null;
    for (const k of keys) {
      const d = KEY_DIR[k];
      if (d !== undefined && sim.canGo(sim.pos, d)) {
        ui.heldTag = tag;
        return send(sim, ui, d);
      }
    }
    return null;
  },
  captureKeys: ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '],
  hud: (sim) => [
    { label: 'Maze', value: sim.level, tone: 'accent' },
    { label: 'Gems', value: sim.gems.size, tone: 'good' },
  ],
  audioParams: (sim) => {
    const px = sim.pos % sim.cols;
    const py = Math.floor(sim.pos / sim.cols);
    const ex = sim.exit % sim.cols;
    const ey = Math.floor(sim.exit / sim.cols);
    const dist = Math.hypot(ex - px, ey - py);
    return { intensity: Math.max(0.25, Math.min(1, 1 - dist / Math.max(4, sim.cols))) };
  },
  onFx: (fx, api, sim, ui) => {
    const { cs, ox, oy } = geo(sim);
    const cx = (c: number) => ox + ((c % sim.cols) + 0.5) * cs;
    const cy = (c: number) => oy + (Math.floor(c / sim.cols) + 0.5) * cs;
    if (fx.kind === 'gem' && fx.x !== undefined) {
      api.burst(cx(fx.x), cy(fx.x), '#f0abfc', 10, 120);
      api.pop(cx(fx.x), cy(fx.x) - 14, `+${fx.v}`, '#f5d0fe', 15);
      api.gameSfx?.('relicPickup', { pan: (cx(fx.x) / W) * 2 - 1 });
    } else if (fx.kind === 'exit') {
      api.burst(cx(sim.exit), cy(sim.exit), '#86efac', 30, 220);
      api.gameSfx?.('portalEscape');
    } else if (fx.kind === 'turn') api.gameSfx?.('stoneStep');
    else if (fx.kind === 'maze') {
      ui.mazeAt = now();
      ui.trail = [];
      if (sim.level > 1) api.gameSfx?.('portalEscape', { pitchShift: 1.1 });
    }
  },
  draw: (g, sim, ui, t, cfg) => {
    artPlate(g,W,H,scenery);
    label(g, 'MAZE ESCAPE', 18, 34, 22, '#5eead4', 'left', 900);
    label(g, `Maze ${sim.level} · ${sim.cols}×${sim.rows}`, W - 18, 35, 13, 'rgba(204,251,241,0.7)', 'right', 700);
    const { cs, ox, oy } = geo(sim);
    const reveal = Math.min(1, (t - ui.mazeAt) / 450);
    rrect(g, ox - 6, oy - 6, sim.cols * cs + 12, sim.rows * cs + 12, 10, '#07121f', 'rgba(45,212,191,0.35)', 2);
    // Textured dungeon floor tiles
    for (let c = 0; c < sim.cols * sim.rows; c += 1) {
      const col = c % sim.cols;
      const row = Math.floor(c / sim.cols);
      if ((col + row) % 2 === 0) {
        g.fillStyle = 'rgba(148, 163, 184, 0.05)';
        g.fillRect(ox + col * cs + 1, oy + row * cs + 1, cs - 2, cs - 2);
      }
    }
    // Rotating exit portal ring
    const ex = ox + ((sim.exit % sim.cols) + 0.5) * cs;
    const ey = oy + (Math.floor(sim.exit / sim.cols) + 0.5) * cs;
    const pg = g.createRadialGradient(ex, ey, 1, ex, ey, cs * 0.7);
    pg.addColorStop(0, 'rgba(134,239,172,0.95)');
    pg.addColorStop(1, 'rgba(34,197,94,0)');
    circle(g, ex, ey, cs * (0.55 + 0.08 * Math.sin(t / 180)), pg);
    g.save();
    g.translate(ex, ey);
    g.rotate(t * 0.004);
    g.strokeStyle = 'rgba(134, 239, 172, 0.75)';
    g.lineWidth = 2;
    g.setLineDash([cs * 0.25, cs * 0.18]);
    g.beginPath();
    g.arc(0, 0, cs * 0.36, 0, Math.PI * 2);
    g.stroke();
    g.restore();
    // gems
    for (const c of sim.gems) {
      const gx = ox + ((c % sim.cols) + 0.5) * cs;
      const gy = oy + (Math.floor(c / sim.cols) + 0.5) * cs;
      const r = cs * 0.22 * (1 + 0.1 * Math.sin(t / 200 + c));
      g.beginPath();
      g.moveTo(gx, gy - r * 1.3);
      g.lineTo(gx + r, gy);
      g.lineTo(gx, gy + r * 1.3);
      g.lineTo(gx - r, gy);
      g.closePath();
      g.fillStyle = '#e879f9';
      g.shadowColor = '#f0abfc';
      g.shadowBlur = 10;
      g.fill();
      g.shadowBlur = 0;
    }
    // walls
    g.save();
    g.globalAlpha = reveal;
    g.strokeStyle = '#2dd4bf';
    g.shadowColor = '#14b8a6';
    g.shadowBlur = 8;
    g.lineWidth = Math.max(2, cs * 0.12);
    g.lineCap = 'round';
    g.beginPath();
    for (let c = 0; c < sim.cols * sim.rows; c += 1) {
      const x = ox + (c % sim.cols) * cs;
      const y = oy + Math.floor(c / sim.cols) * cs;
      if (!sim.canGo(c, 0)) {
        g.moveTo(x, y);
        g.lineTo(x + cs, y);
      }
      if (!sim.canGo(c, 3)) {
        g.moveTo(x, y);
        g.lineTo(x, y + cs);
      }
      if (!sim.canGo(c, 1)) {
        g.moveTo(x + cs, y);
        g.lineTo(x + cs, y + cs);
      }
      if (!sim.canGo(c, 2)) {
        g.moveTo(x, y + cs);
        g.lineTo(x + cs, y + cs);
      }
    }
    g.stroke();
    g.restore();
    // runner + trail
    const pl = playerXY(sim, cfg);
    const lastT = ui.trail[ui.trail.length - 1];
    if (!lastT || Math.abs(lastT.x - pl.x) + Math.abs(lastT.y - pl.y) > 2) ui.trail.push({ x: pl.x, y: pl.y, t });
    ui.trail = ui.trail.filter((p) => t - p.t < 420);
    for (const p of ui.trail) circle(g, p.x, p.y, cs * 0.2 * (1 - (t - p.t) / 420), `rgba(253,224,71,${0.35 * (1 - (t - p.t) / 420)})`);
    // Torchlight aura + ground shadow + directional explorer character
    circle(g, pl.x, pl.y, cs * 0.95, 'rgba(251, 191, 36, 0.08)');
    circle(g, pl.x, pl.y + cs * 0.14, cs * 0.3, 'rgba(0,0,0,0.4)');

    artPath(g,'M-12 8 -14 -9 -6 -7 0 -16 6 -7 14 -9 12 8 0 13Z','#f88628',pl.x,pl.y,cs/36);
    artPath(g,'M-10 -4 0 -6 10 -4 7 4 0 9 -7 4Z','#fff2c4',pl.x,pl.y,cs/36);
    const fx = sim.dir >= 0 ? DX[sim.dir]! * cs * 0.12 : 0;
    const fy = sim.dir >= 0 ? DY[sim.dir]! * cs * 0.12 : 0;
    circle(g, pl.x + fx - cs * 0.08, pl.y + fy - cs * 0.04, Math.max(1.5, cs * 0.055), '#1e293b');
    circle(g, pl.x + fx + cs * 0.08, pl.y + fy - cs * 0.04, Math.max(1.5, cs * 0.055), '#1e293b');
    if (sim.dir < 0 && sim.breakMs <= 0) {
      // hint arrows for open directions while waiting
      for (let d = 0; d < 4; d += 1) {
        if (!sim.canGo(sim.pos, d)) continue;
        const a = 0.35 + 0.25 * Math.sin(t / 160);
        circle(g, pl.x + DX[d]! * cs * 0.62, pl.y + DY[d]! * cs * 0.62, Math.max(2, cs * 0.08), `rgba(253,230,138,${a})`);
      }
    }
    label(g, 'Swipe or tap a direction · arrows/WASD', W / 2, H - 12, 12, 'rgba(203,213,225,0.6)');
    if (sim.breakMs > 0) {
      const a = Math.min(1, (MAZE_ESCAPE_BREAK_MS - sim.breakMs) / 250);
      g.globalAlpha = a;
      rrect(g, W / 2 - 140, H / 2 - 48, 280, 96, 18, '#064e3b', '#5eead4', 2);
      label(g, 'ESCAPED!', W / 2, H / 2 - 14, 26, '#ecfdf5', 'center', 900);
      label(g, `+${sim.lastLevelGain} · bigger maze next`, W / 2, H / 2 + 20, 14, '#a7f3d0', 'center', 700);
      g.globalAlpha = 1;
    }
  },
};

export default function MazeEscapeGame(props: GameEngineProps) {
  return <TickCanvasGame {...props} game={client} />;
}
