import { plate as artPlate, path as artPath, wash as artWash, moon as artMoon, horizon as artHorizon, type Paint } from '../../kit/scenery';
import {
  BIKE_RUSH,
  BIKE_RUSH_TARGET_STEPS,
  BIKE_RUSH_WORLD,
  type BikeRushConfig,
  type BikeRushSim,
} from '@caseno/shared/gaming';
import type { GameEngineProps } from '../../core/types';
import type { TickClientGame, TickEmit } from '../client-types';
import { circle, label, rrect } from '../fx';
import { TickCanvasGame } from '../TickCanvasGame';
import { drawButton, heartRow, inButton, rateOk, RACING_CAR_COLORS, steerFrom } from './racing-ui';

const SW = 640;
const SH = 360;
const HORIZON = 150;
/** Projection constants: screen y = HORIZON + CAM_H / dz, half road width = ROAD_W / dz. */
const CAM_H = 46800;
const ROAD_W = 59800;
const CAM_BACK = 260;
const SEG = BIKE_RUSH_WORLD.segment;
const CURVE_K = 600;
const DRAW_SEGS = 70;

const scenery:Paint=(g,w,h)=>{

  artWash(g,w,h,'#2e77a5','#afe8df','#fff3ca');
  artHorizon(g,w,h,'M0 0 16 -83 34 -61 69 -135 75 -74 101 -37V0Z','#6184a4',134,3);
  for(let j=0;j<3;j++){
    artPath(g,'M-5 0 -1 -70 -26 -86 0 -75 25 -90 4 -70 9 -43 0 -64 5 0Z','#fff7eb',53+j*89,h,1-j*.19);
  }

};

interface Ui {
  drag: { id: number; x: number; base: number; lastStep: number; lastT: number } | null;
  btn: Map<number, -1 | 1>;
  keySteering: boolean;
  sent: number[];
  lean: number;
  prevX: number;
  skyOff: number;
  lastNow: number;
}

const LEFT_BTN = { x: 48, y: 312, r: 32 };
const RIGHT_BTN = { x: 592, y: 312, r: 32 };

const hash = (i: number): number => {
  let h = Math.imul(i ^ 0x3c6ef372, 0x7feb352d);
  h ^= h >>> 15;
  h = Math.imul(h, 0x846ca68b);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
};

const toStep = (x: number): number => Math.max(0, Math.min(BIKE_RUSH_TARGET_STEPS, Math.round(((x + 1.25) * BIKE_RUSH_TARGET_STEPS) / 2.5)));

interface Proj {
  z: number;
  dz: number;
  y: number;
  cx: number;
  hw: number;
}

/** Project road segments from the camera forward (index 0 = nearest). */
function projectRoad(sim: BikeRushSim): Proj[] {
  const camZ = sim.z - CAM_BACK;
  const startZ = Math.floor(camZ / SEG) * SEG + SEG;
  const out: Proj[] = [];
  let dd = 0;
  let xc = 0;
  // Offset so the road centre under the bike sits where the camera expects it.
  const camX = sim.x * ROAD_W * 0.7;
  for (let i = 0; i < DRAW_SEGS; i += 1) {
    const z = startZ + i * SEG;
    const dz = z - camZ;
    dd += sim.curveAt(z) * CURVE_K;
    xc += dd;
    out.push({ z, dz, y: HORIZON + CAM_H / dz, cx: SW / 2 + (xc - camX) / dz, hw: ROAD_W / dz });
  }
  return out;
}

function at(proj: Proj[], z: number): Proj | null {
  const f = (z - proj[0]!.z) / SEG;
  if (f < -2 || f >= proj.length - 1) return null;
  const i = Math.max(0, Math.floor(f));
  const k = f - i;
  const a = proj[i]!;
  const b = proj[i + 1]!;
  if (f < 0) {
    // Slightly behind the first projected segment: extrapolate with the near geometry.
    const camZ = a.z - a.dz;
    const dz = z - camZ;
    if (dz < 40) return null;
    return { z, dz, y: HORIZON + CAM_H / dz, cx: a.cx, hw: ROAD_W / dz };
  }
  return { z, dz: a.dz + (b.dz - a.dz) * k, y: a.y + (b.y - a.y) * k, cx: a.cx + (b.cx - a.cx) * k, hw: a.hw + (b.hw - a.hw) * k };
}

function quad(g: CanvasRenderingContext2D, x1: number, y1: number, w1: number, x2: number, y2: number, w2: number, color: string): void {
  g.fillStyle = color;
  g.beginPath();
  g.moveTo(x1 - w1, y1 + 0.8);
  g.lineTo(x1 + w1, y1 + 0.8);
  g.lineTo(x2 + w2, y2);
  g.lineTo(x2 - w2, y2);
  g.closePath();
  g.fill();
}

function drawSky(g: CanvasRenderingContext2D, off: number): void {
  artPlate(g,SW,HORIZON+2,scenery);
  circle(g, 470 - off * 0.2, 70, 26, '#fff7ed');
  circle(g, 470 - off * 0.2, 70, 40, 'rgba(255,247,237,0.25)');
  for (const [par, base, amp, color, seed] of [
    [0.35, HORIZON - 10, 50, '#7c9cbf', 3],
    [0.7, HORIZON, 30, '#4d7c0f', 9],
  ] as const) {
    const o = off * par;
    g.fillStyle = color;
    g.beginPath();
    g.moveTo(0, HORIZON + 2);
    const i0 = Math.floor(o / 60);
    const sx = -(((o % 60) + 60) % 60);
    for (let k = 0; k <= SW / 60 + 2; k += 1) g.lineTo(sx + k * 60, base - hash((i0 + k) * 5 + seed) * amp);
    g.lineTo(SW, HORIZON + 2);
    g.closePath();
    g.fill();
  }
  // Distant urban skyline silhouettes
  const co = off * 0.55;
  const c0 = Math.floor(co / 48);
  const cx0 = -(((co % 48) + 48) % 48);
  g.fillStyle = 'rgba(15, 23, 42, 0.35)';
  for (let k = 0; k <= SW / 48 + 2; k += 1) {
    const bh = 14 + hash((c0 + k) * 11 + 7) * 32;
    g.fillRect(cx0 + k * 48 + 4, HORIZON + 2 - bh, 38, bh);
  }
}

function drawCarSprite(g: CanvasRenderingContext2D, x: number, y: number, s: number, kind: number): void {
  const [body, dark] = RACING_CAR_COLORS[kind % RACING_CAR_COLORS.length]!;
  const w = 150 * s;
  const h = 92 * s;
  g.fillStyle = 'rgba(0,0,0,0.3)';
  g.beginPath();
  g.ellipse(x, y, w * 0.55, h * 0.12, 0, 0, Math.PI * 2);
  g.fill();
  rrect(g, x - w / 2, y - h * 0.62, w, h * 0.55, 8 * s, body, dark, Math.max(1, 2 * s));
  rrect(g, x - w * 0.36, y - h, w * 0.72, h * 0.42, 10 * s, dark);
  rrect(g, x - w * 0.3, y - h * 0.94, w * 0.6, h * 0.28, 6 * s, '#1e293b');
  g.fillStyle = '#ef4444';
  g.fillRect(x - w * 0.46, y - h * 0.5, w * 0.16, h * 0.1);
  g.fillRect(x + w * 0.3, y - h * 0.5, w * 0.16, h * 0.1);
  g.fillStyle = '#0b0f17';
  g.fillRect(x - w * 0.46, y - h * 0.1, w * 0.18, h * 0.12);
  g.fillRect(x + w * 0.28, y - h * 0.1, w * 0.18, h * 0.12);
}

function drawBike(g: CanvasRenderingContext2D, x: number, y: number, lean: number, lift: number, blink: boolean): void {
  g.save();
  g.fillStyle = 'rgba(0,0,0,0.35)';
  g.beginPath();
  g.ellipse(x, y + 2, 26 - lift * 0.15, 6, 0, 0, Math.PI * 2);
  g.fill();
  g.translate(x, y - lift);
  g.rotate(lean);
  if (blink) g.globalAlpha = 0.4;
  // Rear wheel with animated tread + dual exhaust pipes
  rrect(g, -7, -26, 14, 28, 6, '#0b0f17', '#334155', 1);
  g.fillStyle = Math.floor(Date.now() / 60) % 2 === 0 ? '#475569' : '#1e293b';
  g.fillRect(-4, -22, 8, 4);
  g.fillRect(-4, -10, 8, 4);
  rrect(g, -18, -28, 5, 16, 2, '#94a3b8');
  rrect(g, 13, -28, 5, 16, 2, '#94a3b8');
  // Contoured fairing + specular highlight
  rrect(g, -16, -52, 32, 26, 8, '#f97316', '#7c2d12', 1.5);
  rrect(g, -12, -50, 24, 5, 3, 'rgba(255,255,255,0.28)');
  g.fillStyle = '#fde68a';
  g.fillRect(-12, -40, 24, 4);
  rrect(g, -5, -34, 10, 6, 2, '#ef4444');
  // Handlebars
  rrect(g, -24, -56, 48, 4, 2, '#334155');

  artPath(g,'M-11 -48 -16 -72 0 -82 16 -72 11 -48Z','#19274e');
  artPath(g,'M-14 -72 0 -63 14 -72 9 -61 0 -55 -9 -61Z','#ff4738');
  artMoon(g,0,-86,12,'#fff9d4','#cb4632');
  artPath(g,'M-12 -89Q0 -94 12 -89L8 -82H-8Z','#09213a');
  artPath(g,'M-9 -89H6L-4 -87Z','#bbffff');
  g.strokeStyle = '#1e3a8a';
  g.lineWidth = 5;
  g.lineCap = 'round';
  g.beginPath();
  g.moveTo(-11, -70);
  g.lineTo(-20, -54);
  g.moveTo(11, -70);
  g.lineTo(20, -54);
  g.stroke();
  g.restore();
}

const client: TickClientGame<BikeRushConfig, BikeRushSim, Ui> = {
  def: BIKE_RUSH,
  backdrop: '#0c4a6e',
  initUi: () => ({ drag: null, btn: new Map(), keySteering: false, sent: [], lean: 0, prevX: 0, skyOff: 0, lastNow: 0 }),
  pointerDown: (sim, p, ui) => {
    if (inButton(LEFT_BTN, p.x, p.y)) ui.btn.set(p.id, -1);
    else if (inButton(RIGHT_BTN, p.x, p.y)) ui.btn.set(p.id, 1);
    else ui.drag = { id: p.id, x: p.x, base: sim.x, lastStep: sim.target === null ? -1 : toStep(sim.target), lastT: -1000 };
    return null;
  },
  pointerMove: (sim, p, ui) => {
    const d = ui.drag;
    if (!d || d.id !== p.id) return null;
    const step = toStep(d.base + (p.x - d.x) / 170);
    // Quantised and throttled: only on a changed step, at most every 80ms of sim time.
    if (step === d.lastStep || sim.elapsedMs - d.lastT < 80 || !rateOk(ui.sent, sim.elapsedMs)) return null;
    d.lastStep = step;
    d.lastT = sim.elapsedMs;
    return [1, step];
  },
  pointerUp: (_sim, p, ui) => {
    if (ui.drag?.id === p.id) ui.drag = null;
    ui.btn.delete(p.id);
  },
  tick: (sim, ui, keys): TickEmit => {
    let bl = false;
    let br = false;
    for (const v of ui.btn.values()) {
      if (v < 0) bl = true;
      else br = true;
    }
    const s = steerFrom(keys, bl, br);
    if (s !== 0) {
      ui.keySteering = true;
      if ((sim.steer !== s || sim.target !== null) && rateOk(ui.sent, sim.elapsedMs)) return [2, s + 1];
    } else if (ui.keySteering) {
      if (sim.steer === 0 && sim.target === null) ui.keySteering = false;
      else if (rateOk(ui.sent, sim.elapsedMs)) {
        ui.keySteering = false;
        return [2, 1];
      }
    }
    return null;
  },
  captureKeys: ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', ' '],
  hud: (sim) => [
    { label: 'Lives', value: sim.lives, tone: sim.lives <= 1 ? 'bad' : undefined },
    { label: 'Passed', value: sim.overtakes, tone: 'accent' },
    { label: 'km/h', value: Math.round(sim.speed / 8) },
  ],
  audioParams: (sim) => ({
    speed: Math.max(0.18, Math.min(1, sim.speed / 1200)),
    intensity: 0.7,
  }),
  onFx: (fx, api) => {
    switch (fx.kind) {
      case 'pass':
        api.gameSfx?.('nearPass', { volumeScale: 0.65 });
        break;
      case 'near':
        api.gameSfx?.('nearPass');
        api.pop(SW / 2, 200, `CLOSE PASS +${fx.v}`, '#fde68a', 17);
        break;
      case 'orb':
        api.gameSfx?.('milestoneChime');
        api.burst(SW / 2, 270, '#a78bfa', 8, 120);
        break;
      case 'jump':
        api.gameSfx?.('bikeLean', { pitchShift: 1.2 });
        api.pop(SW / 2, 180, 'AIR!', '#7dd3fc', 20);
        break;
      case 'land':
        api.gameSfx?.('milestoneChime');
        api.shake(4);
        api.burst(SW / 2, 330, '#d6d3d1', 12, 150);
        api.pop(SW / 2, 190, `JUMP +${fx.v}`, '#bae6fd', 18);
        break;
      case 'crash':
        api.gameSfx?.('bikeCrash');
        api.shake(14);
        api.burst(SW / 2, 290, '#f97316', 26, 260);
        api.pop(SW / 2, 200, 'CRASH!', '#fca5a5', 24);
        break;
      case 'wreck':
        api.sfx('lose');
        break;
      default:
        break;
    }
  },
  draw: (g, sim, ui, now) => {
    const dt = ui.lastNow ? Math.min(0.1, (now - ui.lastNow) / 1000) : 0;
    ui.lastNow = now;
    ui.skyOff += sim.curveAt(sim.z) * sim.speed * dt * 0.12;
    drawSky(g, ui.skyOff);

    const proj = projectRoad(sim);
    // Ground fill below the horizon.
    g.fillStyle = '#65a30d';
    g.fillRect(0, HORIZON, SW, SH - HORIZON);
    for (let i = proj.length - 1; i > 0; i -= 1) {
      const far = proj[i]!;
      const near = proj[i - 1]!;
      if (near.y <= far.y) continue;
      const stripe = Math.floor(near.z / (SEG * 2)) % 2 === 0;
      g.fillStyle = stripe ? '#65a30d' : '#4d7c0f';
      g.fillRect(0, far.y, SW, near.y - far.y + 1);
      quad(g, near.cx, near.y, near.hw * 1.5, far.cx, far.y, far.hw * 1.5, stripe ? '#a8a29e' : '#78716c');
      quad(g, near.cx, near.y, near.hw * 1.12, far.cx, far.y, far.hw * 1.12, stripe ? '#ef4444' : '#f8fafc');
      quad(g, near.cx, near.y, near.hw, far.cx, far.y, far.hw, stripe ? '#475569' : '#3f4b5b');
      if (stripe) {
        for (const lx of [-0.31, 0.31]) quad(g, near.cx + lx * near.hw, near.y, near.hw * 0.018, far.cx + lx * far.hw, far.y, far.hw * 0.018, '#f1f5f9');
      }
    }
    // Fog toward the horizon.
    const fog = g.createLinearGradient(0, HORIZON, 0, HORIZON + 40);
    fog.addColorStop(0, 'rgba(253,230,138,0.7)');
    fog.addColorStop(1, 'rgba(253,230,138,0)');
    g.fillStyle = fog;
    g.fillRect(0, HORIZON, SW, 40);

    // Sprites far -> near: roadside trees, ramps, orbs, cars.
    type Spr = { dz: number; draw: () => void };
    const sprites: Spr[] = [];
    const camZ = sim.z - CAM_BACK;
    const firstTree = Math.floor(camZ / 300) + 1;
    for (let i = firstTree; i < firstTree + 22; i += 1) {
      const p = at(proj, i * 300);
      if (!p) continue;
      const side = hash(i) < 0.5 ? -1 : 1;
      const s = p.hw / 230;
      const x = p.cx + side * p.hw * (1.9 + hash(i + 7) * 0.8);
      sprites.push({
        dz: p.dz,
        draw: () => {
          rrect(g, x - 6 * s, p.y - 60 * s, 12 * s, 60 * s, 2, '#78350f');
          circle(g, x, p.y - 78 * s, 34 * s, '#166534');
          circle(g, x - 10 * s, p.y - 88 * s, 18 * s, '#22c55e');
        },
      });
    }
    for (const r of sim.ramps) {
      const p = at(proj, r.z);
      if (!p || r.used) continue;
      const x = p.cx + r.x * p.hw;
      const w = 0.26 * p.hw;
      sprites.push({
        dz: p.dz,
        draw: () => {
          g.fillStyle = '#facc15';
          g.beginPath();
          g.moveTo(x - w, p.y);
          g.lineTo(x + w, p.y);
          g.lineTo(x + w * 0.85, p.y - w * 0.45);
          g.lineTo(x - w * 0.85, p.y - w * 0.45);
          g.closePath();
          g.fill();
          g.fillStyle = '#0f172a';
          for (let k = -2; k <= 2; k += 1) g.fillRect(x + k * w * 0.36 - w * 0.08, p.y - w * 0.4, w * 0.16, w * 0.38);
        },
      });
    }
    for (const o of sim.orbs) {
      const p = at(proj, o.z);
      if (!p) continue;
      const x = p.cx + o.x * p.hw;
      const r = Math.max(2, 0.06 * p.hw);
      sprites.push({
        dz: p.dz,
        draw: () => {
          circle(g, x, p.y - r * 2.2, r * 1.8, 'rgba(167,139,250,0.3)');
          circle(g, x, p.y - r * 2.2, r, '#c4b5fd', '#6d28d9', 1.5);
        },
      });
    }
    for (const c of sim.cars) {
      const p = at(proj, c.z);
      if (!p) continue;
      const x = p.cx + c.x * p.hw;
      sprites.push({ dz: p.dz, draw: () => drawCarSprite(g, x, p.y, p.hw / 230, c.kind) });
    }
    sprites.sort((a, b) => b.dz - a.dz);
    for (const s of sprites) s.draw();

    // Bike.
    const vx = dt > 0 ? (sim.x - ui.prevX) / dt : 0;
    ui.prevX = sim.x;
    ui.lean += (Math.max(-0.45, Math.min(0.45, vx * 0.22 + sim.curveAt(sim.z) * 0.25)) - ui.lean) * 0.2;
    const bx = SW / 2 + sim.x * ROAD_W * 0.3 / CAM_BACK;
    const lift = sim.airborne ? Math.sin(Math.PI * (1 - sim.airMs / Math.max(1, sim.airTotalMs))) * 46 : 0;
    drawBike(g, bx, 336, ui.lean, lift, sim.invulnMs > 0 && Math.floor(now / 90) % 2 === 0);
    if (Math.abs(sim.x) > 1 && !sim.airborne) {
      g.fillStyle = 'rgba(214,211,209,0.5)';
      for (let k = 0; k < 4; k += 1) circle(g, bx - 12 + Math.random() * 24, 334 - Math.random() * 10, 3 + Math.random() * 5, 'rgba(214,211,209,0.45)');
    }

    // HUD.
    rrect(g, 10, 10, 120, 26, 9, 'rgba(2,6,23,0.55)', 'rgba(255,255,255,0.18)');
    label(g, `${Math.round(sim.speed / 8)} km/h`, 70, 23.5, 14, '#fef3c7', 'center', 900);
    heartRow(g, SW - 14 - 18 * Math.max(1, sim.lives), 23, sim.lives, Math.max(1, sim.lives));
    let bl = false;
    let br = false;
    for (const v of ui.btn.values()) {
      if (v < 0) bl = true;
      else br = true;
    }
    drawButton(g, LEFT_BTN, '◀', '#f97316', bl || sim.steer < 0);
    drawButton(g, RIGHT_BTN, '▶', '#f97316', br || sim.steer > 0);
    if (sim.elapsedMs < 3500) {
      g.globalAlpha = 1 - sim.elapsedMs / 3500;
      label(g, 'Drag or hold ◀ ▶ to lean · lean against the bends', SW / 2, 110, 16, '#0f172a', 'center', 800);
      g.globalAlpha = 1;
    }
  },
};

export default function BikeRushGame(props: GameEngineProps) {
  return <TickCanvasGame {...props} game={client} />;
}
