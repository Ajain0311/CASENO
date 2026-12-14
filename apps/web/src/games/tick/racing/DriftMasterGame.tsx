import {
  DRIFT_MASTER,
  DRIFT_MASTER_HEADINGS,
  DRIFT_MASTER_VIEW as V,
  type DriftMasterConfig,
  type DriftMasterSim,
} from '@caseno/shared/gaming';
import type { GameEngineProps } from '../../core/types';
import type { TickClientGame } from '../client-types';
import { circle, label, rrect } from '../fx';
import { TickCanvasGame } from '../TickCanvasGame';
import { drawButton, rateOk, steerFrom } from './racing-ui';

interface Mark {
  x: number;
  y: number;
  x2: number;
  y2: number;
  a: number;
}
interface Puff {
  x: number;
  y: number;
  r: number;
  life: number;
}
interface Ui {
  holds: Map<number, -1 | 1>;
  sent: number[];
  marks: Mark[];
  puffs: Puff[];
  lastNow: number;
  lastRear: [number, number, number, number] | null;
  camX: number;
  camY: number;
}

const LEFT_BTN = { x: 48, y: 312, r: 32 };
const RIGHT_BTN = { x: 592, y: 312, r: 32 };

function trackPath(g: CanvasRenderingContext2D, sim: DriftMasterSim): void {
  g.beginPath();
  g.moveTo(sim.px[0]!, sim.py[0]!);
  for (let i = 1; i < sim.px.length; i += 1) g.lineTo(sim.px[i]!, sim.py[i]!);
  g.closePath();
}

function drawCar(g: CanvasRenderingContext2D, x: number, y: number, ang: number, slide: number): void {
  g.save();
  g.translate(x, y);
  g.rotate(ang);
  // Headlight beams
  for (const hy of [-6, 6]) {
    const hg = g.createLinearGradient(14, hy, 78, hy);
    hg.addColorStop(0, 'rgba(254, 249, 195, 0.34)');
    hg.addColorStop(1, 'rgba(254, 249, 195, 0)');
    g.fillStyle = hg;
    g.beginPath();
    g.moveTo(14, hy - 2);
    g.lineTo(78, hy - 14);
    g.lineTo(78, hy + 14);
    g.lineTo(14, hy + 2);
    g.closePath();
    g.fill();
  }
  rrect(g, -14 + 2, -9 + 3, 30, 18, 5, 'rgba(0,0,0,0.45)');
  g.fillStyle = '#0b0f17';
  for (const [wx, wy] of [[-9, -10], [-9, 7], [7, -10], [7, 7]] as const) g.fillRect(wx, wy, 7, 3);
  const grd = g.createLinearGradient(0, -9, 0, 9);
  grd.addColorStop(0, '#fde047');
  grd.addColorStop(0.5, '#facc15');
  grd.addColorStop(1, '#a16207');
  rrect(g, -15, -9, 30, 18, 5, grd, '#713f12', 1.2);
  g.fillStyle = '#1d4ed8';
  g.fillRect(-15, -2, 30, 4);
  // Carbon rear wing + windshield reflection
  rrect(g, -17, -9, 3, 18, 1, '#0f172a', '#38bdf8', 0.8);
  rrect(g, -3, -7, 9, 14, 3, '#0f172a');
  g.fillStyle = 'rgba(186, 230, 253, 0.55)';
  g.fillRect(3, -5, 2, 10);
  rrect(g, -12, -6, 6, 12, 2, '#1e293b');
  g.fillStyle = '#fef9c3';
  g.fillRect(13, -7, 2, 4);
  g.fillRect(13, 3, 2, 4);
  if (slide > 0.2) {
    g.fillStyle = '#ef4444';
    g.fillRect(-15, -7, 2, 4);
    g.fillRect(-15, 3, 2, 4);
  }
  g.restore();
}

const client: TickClientGame<DriftMasterConfig, DriftMasterSim, Ui> = {
  def: DRIFT_MASTER,
  backdrop: '#14532d',
  initUi: (sim) => ({ holds: new Map(), sent: [], marks: [], puffs: [], lastNow: 0, lastRear: null, camX: sim.x, camY: sim.y }),
  pointerDown: (_s, p, ui) => {
    ui.holds.set(p.id, p.x < V.w / 2 ? -1 : 1);
  },
  pointerUp: (_s, p, ui) => {
    ui.holds.delete(p.id);
  },
  tick: (sim, ui, keys) => {
    let l = false;
    let r = false;
    for (const v of ui.holds.values()) {
      if (v < 0) l = true;
      else r = true;
    }
    const s = steerFrom(keys, l, r);
    if (s !== sim.steer && rateOk(ui.sent, sim.elapsedMs)) return [1, s + 1];
    return null;
  },
  captureKeys: ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', ' '],
  hud: (sim) => [
    { label: 'Lap', value: sim.laps + 1, tone: 'accent' },
    { label: 'Best lap', value: sim.bestLapMs ? `${(sim.bestLapMs / 1000).toFixed(1)}s` : '--' },
    { label: 'Best drift', value: sim.bestChain, tone: 'good' },
  ],
  audioParams: (sim) => ({
    speed: Math.min(1, Math.hypot(sim.vx, sim.vy) / 280),
    intensity: 0.72,
  }),
  onFx: (fx, api, _sim, ui) => {
    const sx = (fx.x ?? 0) - ui.camX + V.w / 2;
    const sy = (fx.y ?? 0) - ui.camY + V.h / 2;
    const pan = Math.max(-1, Math.min(1, (sx / V.w) * 2 - 1));
    switch (fx.kind) {
      case 'driftStart':
        api.gameSfx?.('tireScreech', { pan });
        break;
      case 'drift':
        api.gameSfx?.('driftCombo', { pan, step: (fx.v ?? 0) >= 150 ? 4 : 0 });
        api.pop(sx, sy - 30, `DRIFT +${fx.v}`, (fx.v ?? 0) >= 150 ? '#fb923c' : '#fde68a', (fx.v ?? 0) >= 150 ? 22 : 18);
        break;
      case 'lost':
        api.pop(sx, sy - 40, `CHAIN LOST (${fx.v})`, '#fca5a5', 16);
        break;
      case 'bump':
        api.gameSfx?.('barrierScrape', { pan });
        api.shake(7);
        api.burst(sx, sy, '#e5e7eb', 10, 150);
        break;
      case 'lap':
        api.gameSfx?.('apexBoost');
        api.pop(V.w / 2, 120, `${fx.text ?? 'LAP'} +${fx.v}`, '#a7f3d0', 24);
        api.burst(sx, sy, '#22c55e', 20, 200);
        break;
      default:
        break;
    }
  },
  draw: (g, sim, ui, now) => {
    const dt = ui.lastNow ? Math.min(0.1, (now - ui.lastNow) / 1000) : 0;
    ui.lastNow = now;
    // Camera leads slightly in the direction of travel.
    const tx = sim.x + sim.vx * 0.25;
    const ty = sim.y + sim.vy * 0.25;
    ui.camX += (tx - ui.camX) * Math.min(1, dt * 6);
    ui.camY += (ty - ui.camY) * Math.min(1, dt * 6);

    // Nighttime dark-grid backdrop
    g.fillStyle = '#091122';
    g.fillRect(0, 0, V.w, V.h);
    const tile = 64;
    const wx0 = Math.floor((ui.camX - V.w / 2) / tile);
    const wy0 = Math.floor((ui.camY - V.h / 2) / tile);
    g.fillStyle = '#0d172d';
    for (let iy = wy0; iy <= wy0 + V.h / tile + 1; iy += 1) {
      for (let ix = wx0; ix <= wx0 + V.w / tile + 1; ix += 1) {
        if (((ix + iy) & 1) === 0) g.fillRect(ix * tile - ui.camX + V.w / 2, iy * tile - ui.camY + V.h / 2, tile, tile);
      }
    }

    g.save();
    g.translate(V.w / 2 - ui.camX, V.h / 2 - ui.camY);
    g.lineJoin = 'round';
    g.lineCap = 'round';
    // Neon outer barrier glow + kerbs + dark asphalt
    trackPath(g, sim);
    g.strokeStyle = 'rgba(56, 189, 248, 0.25)';
    g.lineWidth = sim.halfW * 2 + 44;
    g.stroke();
    g.strokeStyle = '#38bdf8';
    g.lineWidth = sim.halfW * 2 + 16;
    g.stroke();
    g.setLineDash([18, 18]);
    g.strokeStyle = '#f43f5e';
    g.stroke();
    g.setLineDash([]);
    g.strokeStyle = '#1e293b';
    g.lineWidth = sim.halfW * 2;
    g.stroke();
    const onLine = sim.off < sim.halfW * 0.4;
    g.strokeStyle = onLine && sim.drifting ? 'rgba(250,204,21,0.4)' : 'rgba(250,204,21,0.09)';
    g.lineWidth = sim.halfW * 0.8;
    g.stroke();
    g.setLineDash([14, 16]);
    g.strokeStyle = 'rgba(255,255,255,0.35)';
    g.lineWidth = 2;
    g.stroke();
    g.setLineDash([]);
    // Start / finish line.
    const [sx0, sy0] = sim.pointAt(0);
    const [sx1, sy1] = sim.pointAt(4);
    const dxs = sx1 - sx0;
    const dys = sy1 - sy0;
    const ls = Math.sqrt(dxs * dxs + dys * dys) || 1;
    const nx = -dys / ls;
    const ny = dxs / ls;
    for (let k = -6; k < 6; k += 1) {
      for (let r = 0; r < 2; r += 1) {
        g.fillStyle = (k + r) % 2 === 0 ? '#f8fafc' : '#0f172a';
        const t = (k / 6) * sim.halfW;
        g.fillRect(sx0 + nx * t + (dxs / ls) * r * 7 - 3.5, sy0 + ny * t + (dys / ls) * r * 7 - 3.5, 7, 7);
      }
    }

    // Tyre marks (cosmetic, client time).
    const ang = (sim.heading * 2 * Math.PI) / DRIFT_MASTER_HEADINGS;
    const ca = Math.cos(ang);
    const sa = Math.sin(ang);
    const rear: [number, number, number, number] = [
      sim.x - ca * 9 + sa * 8,
      sim.y - sa * 9 - ca * 8,
      sim.x - ca * 9 - sa * 8,
      sim.y - sa * 9 + ca * 8,
    ];
    if (sim.drifting && ui.lastRear) {
      ui.marks.push({ x: ui.lastRear[0], y: ui.lastRear[1], x2: rear[0], y2: rear[1], a: 0.5 });
      ui.marks.push({ x: ui.lastRear[2], y: ui.lastRear[3], x2: rear[2], y2: rear[3], a: 0.5 });
      if (Math.random() < 0.6) ui.puffs.push({ x: rear[0], y: rear[1], r: 4, life: 0.7 });
    }
    ui.lastRear = rear;
    if (ui.marks.length > 700) ui.marks.splice(0, ui.marks.length - 700);
    g.lineWidth = 3;
    for (const m of ui.marks) {
      m.a = Math.max(0, m.a - dt * 0.03);
      g.strokeStyle = `rgba(15,23,42,${m.a})`;
      g.beginPath();
      g.moveTo(m.x, m.y);
      g.lineTo(m.x2, m.y2);
      g.stroke();
    }

    drawCar(g, sim.x, sim.y, ang, sim.driftAngle);

    for (const p of ui.puffs) {
      p.life -= dt;
      p.r += dt * 26;
      circle(g, p.x, p.y, p.r, `rgba(226,232,240,${Math.max(0, p.life) * 0.45})`);
    }
    ui.puffs = ui.puffs.filter((p) => p.life > 0).slice(-80);
    g.restore();

    // Minimap.
    let minX = 1e9;
    let maxX = -1e9;
    let minY = 1e9;
    let maxY = -1e9;
    for (let i = 0; i < sim.px.length; i += 1) {
      minX = Math.min(minX, sim.px[i]!);
      maxX = Math.max(maxX, sim.px[i]!);
      minY = Math.min(minY, sim.py[i]!);
      maxY = Math.max(maxY, sim.py[i]!);
    }
    const mw = 120;
    const mh = 80;
    const sc = Math.min(mw / (maxX - minX), mh / (maxY - minY));
    const mx = V.w - mw - 14;
    const my = 12;
    rrect(g, mx - 6, my - 6, mw + 12, mh + 12, 10, 'rgba(2,6,23,0.55)', 'rgba(255,255,255,0.15)');
    g.save();
    g.translate(mx + (mw - (maxX - minX) * sc) / 2 - minX * sc, my + (mh - (maxY - minY) * sc) / 2 - minY * sc);
    g.scale(sc, sc);
    trackPath(g, sim);
    g.strokeStyle = 'rgba(203,213,225,0.8)';
    g.lineWidth = 3 / sc;
    g.stroke();
    circle(g, sim.x, sim.y, 5 / sc, '#facc15');
    g.restore();

    // Drift chain meter.
    if (sim.chain >= 1) {
      const pts = Math.floor(sim.chain);
      const x2 = sim.off < sim.halfW * 0.4;
      rrect(g, V.w / 2 - 80, 14, 160, 36, 12, 'rgba(2,6,23,0.6)', x2 ? '#facc15' : '#fb923c', 2);
      label(g, `DRIFT ${pts}${x2 ? '  x2' : ''}`, V.w / 2, 32, 18, x2 ? '#fde047' : '#fdba74', 'center', 900);
    }
    rrect(g, 10, 10, 120, 26, 9, 'rgba(2,6,23,0.55)', 'rgba(255,255,255,0.15)');
    label(g, `${Math.round(sim.speed * 0.45)} km/h`, 70, 23.5, 14, '#fef3c7', 'center', 900);

    let l = false;
    let r = false;
    for (const v of ui.holds.values()) {
      if (v < 0) l = true;
      else r = true;
    }
    drawButton(g, LEFT_BTN, '↺', '#eab308', l || sim.steer < 0);
    drawButton(g, RIGHT_BTN, '↻', '#eab308', r || sim.steer > 0);
    if (sim.elapsedMs < 4000) {
      g.globalAlpha = 1 - sim.elapsedMs / 4000;
      label(g, 'Hold left / right side to steer · slide through the bends', V.w / 2, 80, 16, '#f8fafc', 'center', 800);
      g.globalAlpha = 1;
    }
  },
};

export default function DriftMasterGame(props: GameEngineProps) {
  return <TickCanvasGame {...props} game={client} />;
}
