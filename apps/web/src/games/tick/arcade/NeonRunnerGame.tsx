import { plate as artPlate, path as artPath, wash as artWash, horizon as artHorizon, type Paint } from '../../kit/scenery';
import {
  NEON_RUNNER,
  NEON_RUNNER_ACTION,
  NEON_RUNNER_H,
  NEON_RUNNER_W,
  type NeonRunnerConfig,
  type NeonRunnerObstacle,
  type NeonRunnerSim,
} from '@caseno/shared/gaming';
import type { GameEngineProps } from '../../core/types';
import type { TickClientGame, TickEmit } from '../client-types';
import { circle, gloss, label, rrect } from '../fx';
import { TickCanvasGame } from '../TickCanvasGame';

const W = NEON_RUNNER_W;
const H = NEON_RUNNER_H;
const HORIZON = 214;
const PLAYER_Y = 528;
const FOCAL = 240;
const LANE = 104;
const FAR = 2300;

const scenery:Paint=(g,w,h)=>{

  artWash(g,w,h,'#0a0735','#321469','#de397b');
  artHorizon(g,w,h,'M0 0V-84H13V-108H24V-84H30V-20H61V-54L80 -79 82 -30H101V0Z','#261049',109,9);
  for(let x=0;x<w;x+=29){
    g.fillStyle='#7dfff588';
    g.fillRect(x,h-62+18*Math.sin(x),2,46);
  }

};

interface Ui {
  start: { x: number; y: number } | null;
  swiped: boolean;
  stars: { x: number; y: number; r: number }[];
  hurtAt: number;
}

const sc = (z: number) => FOCAL / (Math.max(-FOCAL * 0.6, z) + FOCAL);
const py = (z: number) => HORIZON + (PLAYER_Y - HORIZON) * sc(z);
const px = (lane: number, z: number) => W / 2 + (lane - 1) * LANE * sc(z);

const KEY_ACT: Record<string, number> = {
  ArrowLeft: 0, a: 0, A: 0,
  ArrowRight: 1, d: 1, D: 1,
  ArrowUp: 2, w: 2, W: 2, ' ': 2,
  ArrowDown: 3, s: 3, S: 3,
};

const act = (sim: NeonRunnerSim, a: number): TickEmit => {
  if (sim.over || !sim.meter.room(sim.elapsedMs)) return null;
  if ((a === NEON_RUNNER_ACTION.left && sim.lane === 0) || (a === NEON_RUNNER_ACTION.right && sim.lane === 2)) return null;
  return [a];
};

function drawSky(g: CanvasRenderingContext2D, sim: NeonRunnerSim, ui: Ui, now: number): void {
  artPlate(g,W,HORIZON,scenery);
  for (const s of ui.stars) circle(g, s.x, s.y, s.r * (0.7 + 0.3 * Math.sin(now / 400 + s.x)), 'rgba(248,250,252,0.85)');
  // striped synth sun
  const sx = W / 2 - (sim.laneF - 1) * 10;
  const sunG = g.createLinearGradient(0, HORIZON - 120, 0, HORIZON);
  sunG.addColorStop(0, '#fde047');
  sunG.addColorStop(1, '#ec4899');
  g.save();
  g.beginPath();
  g.arc(sx, HORIZON, 92, Math.PI, 0);
  g.closePath();
  g.clip();
  g.fillStyle = sunG;
  g.fillRect(sx - 92, HORIZON - 92, 184, 92);
  g.fillStyle = '#2e0532';
  for (let i = 0; i < 6; i += 1) {
    const yy = HORIZON - 8 - i * 13 + ((now / 80) % 13);
    g.fillRect(sx - 92, yy, 184, 2 + i * 0.6);
  }
  g.restore();
  // wireframe ridge
  g.strokeStyle = 'rgba(232,121,249,0.55)';
  g.lineWidth = 1.5;
  g.beginPath();
  const off = sim.laneF * 14;
  for (let x = -20; x <= W + 20; x += 20) {
    const h = 26 + 22 * Math.abs(Math.sin((x + off) * 0.019)) + 12 * Math.sin((x + off) * 0.051);
    if (x === -20) g.moveTo(x, HORIZON - h);
    else g.lineTo(x, HORIZON - h);
  }
  g.stroke();
}

function drawFloor(g: CanvasRenderingContext2D, sim: NeonRunnerSim): void {
  const fl = g.createLinearGradient(0, HORIZON, 0, H);
  fl.addColorStop(0, '#12002b');
  fl.addColorStop(1, '#1e0b3d');
  g.fillStyle = fl;
  g.fillRect(0, HORIZON, W, H - HORIZON);
  // scrolling cross lines
  g.strokeStyle = 'rgba(168,85,247,0.35)';
  g.lineWidth = 1;
  const spacing = 90;
  const off = sim.dist % spacing;
  for (let z = -off; z < FAR; z += spacing) {
    if (z < -60) continue;
    const y = py(z);
    g.globalAlpha = Math.min(1, sc(z) * 2.2);
    g.beginPath();
    g.moveTo(0, y);
    g.lineTo(W, y);
    g.stroke();
  }
  g.globalAlpha = 1;
  // lane rails
  for (const edge of [-0.5, 0.5, 1.5, 2.5]) {
    const outer = edge === -0.5 || edge === 2.5;
    g.save();
    g.shadowColor = outer ? '#22d3ee' : '#e879f9';
    g.shadowBlur = 10;
    g.strokeStyle = outer ? 'rgba(34,211,238,0.9)' : 'rgba(232,121,249,0.55)';
    g.lineWidth = outer ? 2.5 : 1.5;
    g.beginPath();
    g.moveTo(px(edge, FAR), py(FAR));
    g.lineTo(px(edge, -100), py(-100));
    g.stroke();
    g.restore();
  }
}

function drawObstacle(g: CanvasRenderingContext2D, o: NeonRunnerObstacle): void {
  const zf = o.z;
  const zb = o.z + o.len;
  if (zb < -100 || zf > FAR) return;
  const s = sc(zf);
  const x = px(o.lane, zf);
  const y = py(zf);
  const w = LANE * 0.78 * s;
  const fade = Math.min(1, s * 3);
  g.globalAlpha = o.hit ? 0.35 : fade;
  if (o.kind === 'block') {
    const h = 118 * s;
    const sb = sc(zb);
    const xb = px(o.lane, zb);
    const yb = py(zb);
    const wb = LANE * 0.78 * sb;
    // top face
    g.fillStyle = 'rgba(103,232,249,0.55)';
    g.beginPath();
    g.moveTo(x - w / 2, y - h);
    g.lineTo(x + w / 2, y - h);
    g.lineTo(xb + wb / 2, yb - 118 * sb);
    g.lineTo(xb - wb / 2, yb - 118 * sb);
    g.closePath();
    g.fill();
    const grd = g.createLinearGradient(0, y - h, 0, y);
    grd.addColorStop(0, '#0e7490');
    grd.addColorStop(1, '#082f49');
    g.save();
    g.shadowColor = '#22d3ee';
    g.shadowBlur = 16 * s;
    rrect(g, x - w / 2, y - h, w, h, 4 * s, grd, '#67e8f9', 2 * s + 0.5);
    g.restore();
    g.strokeStyle = 'rgba(103,232,249,0.45)';
    g.lineWidth = 1;
    for (let i = 1; i < 4; i += 1) {
      g.beginPath();
      g.moveTo(x - w / 2 + 4 * s, y - (h * i) / 4);
      g.lineTo(x + w / 2 - 4 * s, y - (h * i) / 4);
      g.stroke();
    }
  } else if (o.kind === 'low') {
    const h = 34 * s;
    g.fillStyle = '#7c2d12';
    g.fillRect(x - w / 2, y - h, 4 * s, h);
    g.fillRect(x + w / 2 - 4 * s, y - h, 4 * s, h);
    g.save();
    g.shadowColor = '#fb923c';
    g.shadowBlur = 14 * s;
    rrect(g, x - w / 2, y - h, w, 13 * s, 3 * s, '#f97316', '#fdba74', 1.5 * s);
    g.restore();
    g.fillStyle = 'rgba(15,23,42,0.6)';
    for (let i = 0; i < 4; i += 1) g.fillRect(x - w / 2 + (i * 2 + 0.5) * (w / 8), y - h, w / 16, 13 * s);
  } else {
    const top = 92 * s;
    const barY = y - 52 * s;
    g.fillStyle = '#581c87';
    g.fillRect(x - w / 2, y - top, 4 * s, top);
    g.fillRect(x + w / 2 - 4 * s, y - top, 4 * s, top);
    g.save();
    g.shadowColor = '#f0abfc';
    g.shadowBlur = 18 * s;
    g.fillStyle = '#f0abfc';
    g.fillRect(x - w / 2, barY - 22 * s, w, 22 * s);
    g.fillStyle = '#fff';
    g.fillRect(x - w / 2, barY - 13 * s, w, 3 * s);
    g.restore();
  }
  g.globalAlpha = 1;
}

function drawRunner(g: CanvasRenderingContext2D, sim: NeonRunnerSim, now: number): void {
  const x = px(sim.laneF, 0);
  const y = PLAYER_Y - sim.height;
  const hurt = sim.elapsedMs < sim.hurtUntil;
  if (hurt && Math.floor(now / 80) % 2 === 0) return;
  // shadow
  g.fillStyle = 'rgba(0,0,0,0.45)';
  g.beginPath();
  g.ellipse(x, PLAYER_Y + 4, 22 - Math.min(12, sim.height / 8), 6, 0, 0, Math.PI * 2);
  g.fill();
  if (sim.elapsedMs < sim.magnetUntil) {
    circle(g, x, y - 30, 40, undefined, `rgba(250,204,21,${0.45 + 0.3 * Math.sin(now / 90)})`, 2);
  }
  g.save();
  g.translate(x, y);
  g.shadowColor = '#22d3ee';
  g.shadowBlur = 14;
  // Trailing energy ribbons
  if (!sim.over) {
    for (let i = 1; i <= 3; i += 1) {
      circle(g, -i * 6, -34 + i * 2, 7 - i * 1.5, 'rgba(34, 211, 238, 0.16)');
    }
  }
  const run = Math.sin(sim.dist / 22);
  if (sim.sliding() && sim.height < 10) {
    rrect(g, -26, -22, 52, 20, 10, gloss(g, 0, -12, 26, '#a5f3fc', '#0891b2'));
    circle(g, 20, -20, 10, gloss(g, 20, -20, 10, '#f0abfc', '#a21caf'));
    rrect(g, 20, -24, 9, 4, 2, '#f8fafc');
  } else {
    const tuck = sim.height > 0 ? 0.5 : 0;
    // legs
    g.strokeStyle = '#a21caf';
    g.lineWidth = 6;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(-5, -24);
    g.lineTo(-5 - run * 9 * (1 - tuck), -4 - tuck * 10);
    g.moveTo(5, -24);
    g.lineTo(5 + run * 9 * (1 - tuck), -4 - tuck * 10);
    g.stroke();
    // body
    rrect(g, -13, -54, 26, 34, 11, gloss(g, 0, -40, 22, '#a5f3fc', '#0891b2'));
    // arms
    g.strokeStyle = '#22d3ee';
    g.lineWidth = 5;
    g.beginPath();
    g.moveTo(-12, -46);
    g.lineTo(-18 + run * 6, -30);
    g.moveTo(12, -46);
    g.lineTo(18 - run * 6, -30);
    g.stroke();

    artPath(g,'M-12 -58 -10 -78 0 -74 13 -80 12 -58 0 -51Z','#e835df');
    artPath(g,'M-11 -69H12L8 -60H-7Z','#1d0c3e');
    artPath(g,'M-7 -66H9L6 -63H-6Z','#70ffff');
    artPath(g,'M-5 -55 -32 -60 -41 -54 -31 -55 -7 -49Z','#ffc442',0,run*2);
  }
  g.restore();
}

const client: TickClientGame<NeonRunnerConfig, NeonRunnerSim, Ui> = {
  def: NEON_RUNNER,
  backdrop: '#05010f',
  initUi: () => ({
    start: null,
    swiped: false,
    hurtAt: 0,
    stars: Array.from({ length: 45 }, () => ({ x: Math.random() * W, y: Math.random() * (HORIZON - 30), r: 0.5 + Math.random() * 1.2 })),
  }),
  pointerDown: (_s, p, ui) => {
    ui.start = { x: p.x, y: p.y };
    ui.swiped = false;
  },
  pointerMove: (sim, p, ui) => {
    const st = ui.start;
    if (!st || ui.swiped) return null;
    const dx = p.x - st.x;
    const dy = p.y - st.y;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) return null;
    ui.swiped = true;
    if (Math.abs(dx) > Math.abs(dy)) return act(sim, dx > 0 ? NEON_RUNNER_ACTION.right : NEON_RUNNER_ACTION.left);
    return act(sim, dy > 0 ? NEON_RUNNER_ACTION.slide : NEON_RUNNER_ACTION.jump);
  },
  pointerUp: (sim, p, ui) => {
    const tap = ui.start && !ui.swiped;
    ui.start = null;
    ui.swiped = false;
    if (!tap) return null;
    // tap: left/right third steers, middle jumps
    if (p.x < W / 3) return act(sim, NEON_RUNNER_ACTION.left);
    if (p.x > (W * 2) / 3) return act(sim, NEON_RUNNER_ACTION.right);
    return act(sim, NEON_RUNNER_ACTION.jump);
  },
  keyDown: (sim, key) => (key in KEY_ACT ? act(sim, KEY_ACT[key]!) : null),
  captureKeys: ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '],
  hud: (sim) => [
    { label: 'Lives', value: sim.lives, tone: sim.lives <= 1 ? 'bad' : 'good' },
    { label: 'Coins', value: sim.coins, tone: 'accent' },
    { label: 'Speed', value: Math.round(sim.speed / 10) },
  ],
  audioParams: (sim) => ({
    speed: Math.min(1, Math.max(0.2, sim.speed / 360)),
    intensity: 0.72,
  }),
  onFx: (fx, api, sim, ui) => {
    const x = px(fx.x ?? 1, 0);
    const pan = (x / W) * 2 - 1;
    switch (fx.kind) {
      case 'coin':
        api.burst(x, PLAYER_Y - 40 - (fx.y ?? 0), '#facc15', 6, 110);
        api.gameSfx?.('energyOrb', { pan });
        break;
      case 'magnet':
        api.burst(x, PLAYER_Y - 40, '#fde047', 18, 180);
        api.pop(x, PLAYER_Y - 90, 'MAGNET!', '#fde047', 18);
        api.gameSfx?.('speedCombo');
        break;
      case 'jump':
        api.gameSfx?.('cyberJump', { pan });
        break;
      case 'slide':
        api.burst(x, PLAYER_Y, '#e879f9', 8, 120);
        api.gameSfx?.('cyberLand', { pan });
        break;
      case 'land':
        api.burst(x, PLAYER_Y, '#67e8f9', 5, 80);
        api.gameSfx?.('cyberLand', { pan, volumeScale: 0.7 });
        break;
      case 'lane':
        api.gameSfx?.('cyberJump', { pan, pitchShift: 0.85, volumeScale: 0.65 });
        break;
      case 'hit':
        ui.hurtAt = performance.now();
        api.shake(12);
        api.burst(px(sim.laneF, 0), PLAYER_Y - 40, fx.text === 'block' ? '#22d3ee' : fx.text === 'low' ? '#fb923c' : '#f0abfc', 24, 230);
        api.pop(W / 2, PLAYER_Y - 120, (fx.v ?? 0) > 0 ? `CRASH! ${fx.v} left` : 'WIPEOUT!', '#fda4af', 20);
        api.sfx((fx.v ?? 0) > 0 ? 'hit' : 'lose');
        break;
      default:
        break;
    }
  },
  draw: (g, sim, ui, now) => {
    drawSky(g, sim, ui, now);
    drawFloor(g, sim);
    // far to near
    type Item = { z: number; draw: () => void };
    const items: Item[] = [];
    for (const o of sim.obstacles) items.push({ z: o.z, draw: () => drawObstacle(g, o) });
    for (const c of sim.pickups) {
      if (c.taken || c.z > FAR || c.z < -60) continue;
      items.push({
        z: c.z,
        draw: () => {
          const s = sc(c.z);
          const x = px(c.lane, c.z);
          const y = py(c.z) - (26 + c.h) * s;
          g.globalAlpha = Math.min(1, s * 3);
          g.save();
          g.shadowColor = c.magnet ? '#f87171' : '#facc15';
          g.shadowBlur = 10 * s;
          if (c.magnet) {
            circle(g, x, y, 13 * s, gloss(g, x, y, 13 * s, '#fecaca', '#dc2626'));
            label(g, 'U', x, y + 1, 14 * s, '#f8fafc', 'center', 900);
          } else {
            const w = Math.max(1.5, Math.abs(Math.cos(now / 180 + c.id)) * 10 * s);
            g.beginPath();
            g.ellipse(x, y, w, 10 * s, 0, 0, Math.PI * 2);
            g.fillStyle = gloss(g, x, y, 10 * s, '#fef9c3', '#d97706');
            g.fill();
          }
          g.restore();
          g.globalAlpha = 1;
        },
      });
    }
    items.sort((a, b) => b.z - a.z);
    let runnerDrawn = false;
    for (const it of items) {
      if (!runnerDrawn && it.z < 0) {
        drawRunner(g, sim, now);
        runnerDrawn = true;
      }
      it.draw();
    }
    if (!runnerDrawn) drawRunner(g, sim, now);

    // speed streaks
    const k = Math.min(1, (sim.speed - 300) / 320);
    if (k > 0.05) {
      g.strokeStyle = `rgba(255,255,255,${0.12 * k})`;
      g.lineWidth = 1;
      for (let i = 0; i < 10; i += 1) {
        const side = i % 2 === 0 ? -1 : 1;
        const t = ((now / 300 + i * 0.37) % 1) ** 2;
        const x0 = W / 2 + side * (40 + t * 220);
        const y0 = HORIZON + 20 + t * 360;
        g.beginPath();
        g.moveTo(x0, y0);
        g.lineTo(x0 + side * 24 * t, y0 + 30 * t);
        g.stroke();
      }
    }
    if (sim.elapsedMs < 3000 && !sim.over) {
      g.globalAlpha = Math.max(0, 1 - sim.elapsedMs / 3000);
      rrect(g, 30, 250, W - 60, 46, 14, 'rgba(15,23,42,0.65)');
      label(g, 'Swipe ← → to switch · ↑ jump · ↓ slide', W / 2, 273, 14, '#f8fafc', 'center', 700);
      g.globalAlpha = 1;
    }
    if (sim.over) {
      rrect(g, 30, 250, W - 60, 96, 18, 'rgba(15,23,42,0.8)', 'rgba(232,121,249,0.6)', 1.5);
      label(g, sim.lives <= 0 ? 'WIPEOUT!' : "TIME'S UP!", W / 2, 282, 30, sim.lives <= 0 ? '#f0abfc' : '#67e8f9', 'center', 900);
      label(g, `${Math.floor(sim.dist / 25)} m · ${sim.coins} coins`, W / 2, 318, 15, '#e2e8f0');
    }
  },
};

export default function NeonRunnerGame(props: GameEngineProps) {
  return <TickCanvasGame {...props} game={client} />;
}
