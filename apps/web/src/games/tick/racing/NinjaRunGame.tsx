import { plate as artPlate, path as artPath, wash as artWash, moon as artMoon, horizon as artHorizon, constellation as artConstellation, type Paint } from '../../kit/scenery';
import { NINJA_RUN, NINJA_RUN_VIEW as V, type NinjaRunConfig, type NinjaRunSim } from '@caseno/shared/gaming';
import type { GameEngineProps } from '../../core/types';
import type { TickClientGame, TickEmit } from '../client-types';
import { circle, label, rrect } from '../fx';
import { TickCanvasGame } from '../TickCanvasGame';
import { drawButton, heartRow, inButton, rateOk } from './racing-ui';

const scenery:Paint=(g,w,h)=>{

  artWash(g,w,h,'#110d32','#512151','#c95d62');
  artMoon(g,470,104,64,'#fff6d3','#ee835e');
  artConstellation(g,w,h*.44,100,'#ffeddd77');
  artHorizon(g,w,245,'M0 0V-41H-9L18 -56H5L26 -72H15L38 -95 68 -72H53L79 -56H63L92 -41H81V0Z','#251447',95,8);

};

interface Ui {
  pending: { id: number; y: number; t: number; acted: boolean } | null;
  sent: number[];
  slidePress: number;
  jumpPress: number;
  spin: number;
  lastNow: number;
}

const SLIDE_BTN = { x: 56, y: 304, r: 34 };
const JUMP_BTN = { x: 584, y: 304, r: 34 };

const hash = (i: number): number => {
  let h = Math.imul(i ^ 0x5bd1e995, 0x2c1b3c6d);
  h ^= h >>> 12;
  h = Math.imul(h, 0x297a2d39);
  h ^= h >>> 15;
  return (h >>> 0) / 4294967296;
};

const act = (sim: NinjaRunSim, ui: Ui, a: number): TickEmit => (rateOk(ui.sent, sim.elapsedMs) ? [a] : null);

function drawSky(g: CanvasRenderingContext2D, dist: number): void {
  artPlate(g,V.w,V.h,scenery);
  // Far mountains.
  for (const [par, base, amp, color, seed] of [
    [0.08, 210, 70, '#4c1d95', 1],
    [0.2, 240, 50, '#3b0764', 2],
  ] as const) {
    const off = dist * par;
    g.fillStyle = color;
    g.beginPath();
    g.moveTo(0, V.h);
    const i0 = Math.floor(off / 40);
    const sx = -(off % 40);
    for (let k = 0; k <= Math.ceil(V.w / 40) + 1; k += 1) {
      g.lineTo(sx + k * 40, base - hash((i0 + k) * 7 + seed) * amp);
    }
    g.lineTo(V.w, V.h);
    g.closePath();
    g.fill();
  }
  // Pagoda silhouettes.
  const off = dist * 0.42;
  const spacing = 170;
  const first = Math.floor(off / spacing);
  g.fillStyle = '#2e1065';
  for (let i = first; i < first + 6; i += 1) {
    const r = hash(i * 13 + 5);
    if (r < 0.35) continue;
    const x = i * spacing - off + r * 60;
    const tiers = 2 + Math.floor(r * 3);
    let y = V.h - 70;
    for (let t = 0; t < tiers; t += 1) {
      const w = 64 - t * 12;
      g.fillRect(x - w / 2 + 8, y - 22, w - 16, 22);
      g.beginPath();
      g.moveTo(x - w / 2 - 6, y - 20);
      g.lineTo(x + w / 2 + 6, y - 20);
      g.lineTo(x + w / 2 - 6, y - 32);
      g.lineTo(x - w / 2 + 6, y - 32);
      g.closePath();
      g.fill();
      if (t === 0) {
        const lx = x + w / 2 - 4;
        const ly = y - 14;
        circle(g, lx, ly, 8, 'rgba(251, 146, 60, 0.25)');
        rrect(g, lx - 3, ly - 4, 6, 8, 2, '#fb923c', '#fde68a', 0.8);
        g.fillStyle = '#2e1065';
      }
      y -= 32;
    }
    g.fillRect(x - 2, y - 14, 4, 14);
    g.fillRect(x - 30, V.h - 70, 60, 70);
  }
}

function drawGround(g: CanvasRenderingContext2D, sim: NinjaRunSim): void {
  for (const gr of sim.grounds) {
    const x0 = gr.x0 - sim.dist;
    const x1 = gr.x1 - sim.dist;
    if (x1 < -20 || x0 > V.w + 20) continue;
    const grd = g.createLinearGradient(0, gr.y, 0, V.h);
    grd.addColorStop(0, '#1f2937');
    grd.addColorStop(1, '#030712');
    g.fillStyle = grd;
    g.fillRect(x0, gr.y, x1 - x0, V.h - gr.y);
    // Windows.
    for (let wx = Math.ceil(gr.x0 / 46) * 46; wx < gr.x1 - 20; wx += 46) {
      for (let wy = gr.y + 30; wy < V.h; wy += 38) {
        const lit = hash(Math.floor(wx) * 3 + wy) > 0.62;
        g.fillStyle = lit ? 'rgba(253,224,71,0.55)' : 'rgba(148,163,184,0.12)';
        g.fillRect(wx - sim.dist, wy, 14, 18);
      }
    }
    // Tiled roof lip.
    rrect(g, x0 - 6, gr.y - 4, x1 - x0 + 12, 12, 4, '#7f1d1d', '#450a0a', 1.5);
    g.fillStyle = 'rgba(0,0,0,0.25)';
    for (let tx = x0 - 2; tx < x1 + 4; tx += 12) g.fillRect(tx, gr.y - 3, 2, 10);
  }
}

function drawSaw(g: CanvasRenderingContext2D, x: number, y: number, r: number, rot: number): void {
  g.save();
  g.translate(x, y);
  g.rotate(rot);
  g.fillStyle = '#cbd5e1';
  g.beginPath();
  for (let i = 0; i < 24; i += 1) {
    const a = (i * Math.PI) / 12;
    const rr = i % 2 === 0 ? r + 4 : r - 1;
    if (i === 0) g.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
    else g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
  }
  g.closePath();
  g.fill();
  circle(g, 0, 0, r - 5, '#64748b');
  circle(g, 0, 0, 5, '#ef4444', '#7f1d1d', 1.5);
  g.restore();
}

function drawShuriken(g: CanvasRenderingContext2D, x: number, y: number, s: number, rot: number): void {
  g.save();
  g.translate(x, y);
  g.rotate(rot);
  g.fillStyle = '#fbbf24';
  g.strokeStyle = '#78350f';
  g.lineWidth = 1.2;
  g.beginPath();
  for (let i = 0; i < 8; i += 1) {
    const a = (i * Math.PI) / 4;
    const rr = i % 2 === 0 ? s : s * 0.32;
    if (i === 0) g.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
    else g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
  }
  g.closePath();
  g.fill();
  g.stroke();
  circle(g, 0, 0, s * 0.18, '#78350f');
  g.restore();
}

function drawNinja(g: CanvasRenderingContext2D, sim: NinjaRunSim, ui: Ui, now: number): void {
  const x = V.x;
  const y = sim.y;
  const blink = sim.invulnMs > 0 && Math.floor(now / 90) % 2 === 0;
  g.save();
  g.globalAlpha = blink ? 0.35 : 1;
  const sliding = sim.sliding;
  if (sliding) {
    // Low slide pose.
    g.translate(x, y);
    rrect(g, -18, -20, 36, 18, 8, '#111827');
    circle(g, 12, -22, 9, '#111827');
    g.fillStyle = '#dc2626';
    g.fillRect(4, -26, 17, 4);
    g.fillRect(-14, -26, 18, 3);
    g.fillStyle = '#fde68a';
    g.fillRect(14, -24, 6, 2);
    g.restore();
    return;
  }
  g.translate(x, y - 22);
  if (sim.jumps === 2 && !sim.onGround) g.rotate(ui.spin);
  const phase = sim.onGround ? (sim.dist / 18) % (Math.PI * 2) : 0.6;
  const legA = Math.sin(phase) * 0.8;
  g.strokeStyle = '#111827';
  g.lineCap = 'round';
  g.lineWidth = 6;
  // Legs.
  for (const s of [1, -1]) {
    g.beginPath();
    g.moveTo(0, 6);
    g.lineTo(Math.sin(legA * s) * 12, 16 + Math.cos(legA * s) * 4);
    g.stroke();
  }
  // Body + arms.
  rrect(g, -8, -12, 16, 22, 6, '#111827');
  g.lineWidth = 4.5;
  g.beginPath();
  g.moveTo(0, -6);
  g.lineTo(-Math.sin(legA) * 11 - 2, 4);
  g.moveTo(0, -6);
  g.lineTo(Math.sin(legA) * 11 + 4, 2);
  g.stroke();

  artPath(g,'M-7 -15 -8 -29 -2 -24 8 -28 12 -16 5 -9Z','#faf5d2');
  artPath(g,'M-6 -20 9 -21 6 -15 0 -16Z','#aa152d');
  artPath(g,'M-6 -25H10L11 -22H-6Z','#f33945');
  g.fillStyle='#dc2626';
  const flap = Math.sin(now / 70) * 4;
  g.beginPath();
  g.moveTo(-7, -23);
  g.quadraticCurveTo(-18, -26 + flap, -26, -20 + flap);
  g.lineTo(-24, -17 + flap);
  g.quadraticCurveTo(-16, -21 + flap, -7, -20);
  g.closePath();
  g.fill();
  g.restore();
}

const client: TickClientGame<NinjaRunConfig, NinjaRunSim, Ui> = {
  def: NINJA_RUN,
  backdrop: '#1e1b4b',
  initUi: () => ({ pending: null, sent: [], slidePress: 0, jumpPress: 0, spin: 0, lastNow: 0 }),
  pointerDown: (sim, p, ui) => {
    if (inButton(SLIDE_BTN, p.x, p.y)) {
      ui.slidePress = 150;
      return act(sim, ui, 2);
    }
    if (inButton(JUMP_BTN, p.x, p.y)) {
      ui.jumpPress = 150;
      return act(sim, ui, 1);
    }
    // Free area: jump on release / after a short hold, or slide on a downward swipe.
    ui.pending = { id: p.id, y: p.y, t: performance.now(), acted: false };
    return null;
  },
  pointerMove: (sim, p, ui) => {
    const q = ui.pending;
    if (!q || q.id !== p.id || q.acted) return null;
    if (p.y - q.y > 24) {
      q.acted = true;
      return act(sim, ui, 2);
    }
    return null;
  },
  pointerUp: (sim, p, ui) => {
    const q = ui.pending;
    if (!q || q.id !== p.id) return null;
    ui.pending = null;
    return q.acted ? null : act(sim, ui, 1);
  },
  tick: (sim, ui) => {
    const q = ui.pending;
    if (q && !q.acted && performance.now() - q.t > 70) {
      q.acted = true;
      return act(sim, ui, 1);
    }
    return null;
  },
  keyDown: (sim, key, ui) => {
    if (key === ' ' || key === 'ArrowUp' || key === 'w' || key === 'W') {
      ui.jumpPress = 150;
      return act(sim, ui, 1);
    }
    if (key === 'ArrowDown' || key === 's' || key === 'S') {
      ui.slidePress = 150;
      return act(sim, ui, 2);
    }
    return null;
  },
  captureKeys: [' ', 'ArrowUp', 'ArrowDown'],
  hud: (sim) => [
    { label: 'Lives', value: sim.lives, tone: sim.lives <= 1 ? 'bad' : undefined },
    { label: 'Shuriken', value: sim.shurikens, tone: 'accent' },
    { label: 'Speed', value: Math.round(sim.speed / 3) },
  ],
  audioParams: (sim) => ({
    speed: Math.min(1, sim.speed / 360),
    intensity: 0.65,
  }),
  onFx: (fx, api) => {
    const x = fx.x ?? V.x;
    const y = fx.y ?? 200;
    switch (fx.kind) {
      case 'jump':
        api.gameSfx?.('ninjaJump');
        break;
      case 'double':
        api.gameSfx?.('ninjaJump', { pitchShift: 1.2 });
        api.burst(x, y, '#e2e8f0', 8, 110);
        break;
      case 'slide':
        api.gameSfx?.('footstep');
        api.burst(x + 6, y, '#94a3b8', 6, 90);
        break;
      case 'dive':
        api.gameSfx?.('ninjaJump', { pitchShift: 0.85 });
        break;
      case 'land':
        api.gameSfx?.('ninjaLand');
        api.burst(x, y, '#6b7280', 4, 60);
        break;
      case 'shuriken':
        api.gameSfx?.('scrollCollect', { pitchShift: 1.1 });
        api.burst(x, y, '#fbbf24', 6, 100);
        break;
      case 'scroll':
        api.gameSfx?.('scrollCollect');
        api.burst(x, y, '#fca5a5', 16, 160);
        api.pop(x, y - 16, `SCROLL +${fx.v}`, '#fecaca', 18);
        break;
      case 'clear':
        api.pop(V.x + 30, 150, `+${fx.v}`, '#a7f3d0', 14);
        break;
      case 'hit':
        api.sfx('hit');
        api.sfx('bad');
        api.shake(10);
        api.burst(x, y, '#f87171', 18, 200);
        api.pop(x + 20, y - 20, 'OUCH!', '#fecaca', 18);
        break;
      case 'fall':
        api.sfx('bad');
        api.shake(8);
        api.pop(x + 40, 180, 'FELL!', '#fecaca', 20);
        break;
      case 'dead':
        api.sfx('lose');
        break;
      default:
        break;
    }
  },
  draw: (g, sim, ui, now) => {
    const dt = ui.lastNow ? Math.min(0.1, (now - ui.lastNow) / 1000) : 0;
    ui.lastNow = now;
    ui.spin = sim.jumps === 2 && !sim.onGround ? ui.spin + dt * 14 : 0;
    drawSky(g, sim.dist);
    drawGround(g, sim);

    const rot = now / 120;
    for (const z of sim.hazards) {
      const x = z.x - sim.dist;
      if (x < -40 || x > V.w + 40) continue;
      if (z.kind === 'spikes') {
        g.fillStyle = '#e5e7eb';
        g.strokeStyle = '#475569';
        g.lineWidth = 1;
        for (let sx = x - z.r; sx < x + z.r - 1; sx += 10) {
          g.beginPath();
          g.moveTo(sx, z.y);
          g.lineTo(sx + 5, z.y - 18);
          g.lineTo(sx + 10, z.y);
          g.closePath();
          g.fill();
          g.stroke();
        }
      } else {
        if (z.kind === 'highSaw') {
          g.strokeStyle = '#94a3b8';
          g.lineWidth = 2;
          g.setLineDash([4, 3]);
          g.beginPath();
          g.moveTo(x, 0);
          g.lineTo(x, z.y);
          g.stroke();
          g.setLineDash([]);
        } else {
          rrect(g, x - 4, z.y, 8, 12, 2, '#334155');
        }
        drawSaw(g, x, z.y, z.r, rot);
      }
    }
    for (const p of sim.pickups) {
      const x = p.x - sim.dist;
      if (x < -20 || x > V.w + 20) continue;
      if (p.scroll) {
        const by = p.y + Math.sin(now / 200 + p.id) * 3;
        circle(g, x, by, 18, 'rgba(252,165,165,0.2)');
        rrect(g, x - 14, by - 7, 28, 14, 5, '#fef3c7', '#92400e', 1.5);
        g.fillStyle = '#dc2626';
        g.fillRect(x - 2, by - 7, 4, 14);
      } else drawShuriken(g, x, p.y, 8, rot * 1.5 + p.id);
    }

    // Speed lines.
    if (sim.speed > 360) {
      g.strokeStyle = 'rgba(255,255,255,0.12)';
      g.lineWidth = 2;
      for (let i = 0; i < 8; i += 1) {
        const y = 40 + hash(i + 99) * 220;
        const x = V.w - ((sim.dist * 1.8 + hash(i) * V.w) % (V.w + 80));
        g.beginPath();
        g.moveTo(x, y);
        g.lineTo(x + 50, y);
        g.stroke();
      }
    }

    drawNinja(g, sim, ui, now);

    rrect(g, 10, 10, 112, 26, 9, 'rgba(2,6,23,0.6)', 'rgba(255,255,255,0.15)');
    label(g, `${Math.floor(sim.dist / 15)} m`, 66, 23.5, 14, '#fde68a', 'center', 900);
    heartRow(g, V.w - 14 - 18 * Math.max(1, sim.lives), 23, sim.lives, Math.max(1, sim.lives));
    if (ui.slidePress > 0) ui.slidePress -= 16;
    if (ui.jumpPress > 0) ui.jumpPress -= 16;
    drawButton(g, SLIDE_BTN, '▼', '#7c3aed', ui.slidePress > 0 || sim.sliding, true, 'SLIDE');
    drawButton(g, JUMP_BTN, '▲', '#dc2626', ui.jumpPress > 0, true, 'JUMP');
    if (sim.elapsedMs < 3500) {
      g.globalAlpha = 1 - sim.elapsedMs / 3500;
      label(g, 'Tap to jump (twice for double) · swipe down to slide', V.w / 2, 120, 16, '#fff7ed', 'center', 800);
      g.globalAlpha = 1;
    }
  },
};

export default function NinjaRunGame(props: GameEngineProps) {
  return <TickCanvasGame {...props} game={client} />;
}
