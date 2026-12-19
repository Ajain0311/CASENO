import { plate as artPlate, path as artPath, wash as artWash, moon as artMoon, constellation as artConstellation, type Paint } from '../../kit/scenery';
import { ROCKET_DASH, ROCKET_DASH_VIEW as V, type RocketDashConfig, type RocketDashSim } from '@caseno/shared/gaming';
import type { GameEngineProps } from '../../core/types';
import type { TickClientGame } from '../client-types';
import { circle, label, rrect } from '../fx';
import { TickCanvasGame } from '../TickCanvasGame';
import { drawStar, heartRow } from './racing-ui';

const scenery:Paint=(g,w,h)=>{

  artWash(g,w,h,'#110a2c','#453170','#20152e');
  artMoon(g,w*.73,h*.42,93,'#f1947a','#6c376f');
  artConstellation(g,w,h,240,'#fce0ff66');
  for(let i=0;i<10;i++){
    g.strokeStyle='#edaf9d77';
    g.beginPath();
    g.ellipse(w*.73,h*.42,115+i*4,18+i*2,-.3,0,Math.PI);
    g.stroke();
  }

};

interface Ui {
  holds: Set<number>;
  trail: { x: number; y: number; age: number }[];
  lastNow: number;
}

const HOLD_KEYS = [' ', 'ArrowUp', 'w', 'W'];

/** Cosmetic hash for background scenery. */
const hash = (i: number): number => {
  let h = Math.imul(i ^ 0x27d4eb2d, 0x165667b1);
  h ^= h >>> 15;
  h = Math.imul(h, 0x85ebca77);
  h ^= h >>> 13;
  return (h >>> 0) / 4294967296;
};

function drawBackdrop(g: CanvasRenderingContext2D, dist: number, now: number): void {
  artPlate(g,V.w,V.h,scenery);

  // Twinkling parallax starfield + procedural nebula glow.
  for (let s = 0; s < 28; s += 1) {
    const sx = ((hash(s * 17) * V.w * 2 - dist * 0.12) % V.w + V.w) % V.w;
    const sy = hash(s * 31) * V.h;
    const tw = 0.4 + 0.5 * Math.sin(now * 0.004 + s);
    circle(g, sx, sy, 0.8 + (s % 2) * 0.7, `rgba(224,242,254,${tw})`);
  }
  const neb = g.createRadialGradient(V.w * 0.72, V.h * 0.35, 10, V.w * 0.72, V.h * 0.35, 160);
  neb.addColorStop(0, 'rgba(56, 189, 248, 0.16)');
  neb.addColorStop(0.5, 'rgba(168, 85, 247, 0.10)');
  neb.addColorStop(1, 'rgba(168, 85, 247, 0)');
  g.fillStyle = neb;
  g.fillRect(0, 0, V.w, V.h);

  // Distant ringed planet with atmospheric edge.
  const px = ((V.w * 0.75 - dist * 0.04) % (V.w + 160) + (V.w + 160)) % (V.w + 160) - 80;
  circle(g, px, 110, 34, 'rgba(99, 102, 241, 0.25)', 'rgba(165, 180, 252, 0.35)', 1.5);
  g.strokeStyle = 'rgba(196, 181, 253, 0.28)';
  g.lineWidth = 2.5;
  g.beginPath();
  g.ellipse(px, 110, 52, 11, -0.25, 0, Math.PI * 2);
  g.stroke();
  // Far glowing crystals (parallax 0.25).
  for (let layer = 0; layer < 2; layer += 1) {
    const par = layer === 0 ? 0.22 : 0.5;
    const spacing = layer === 0 ? 90 : 140;
    const off = dist * par;
    const first = Math.floor(off / spacing);
    for (let i = first; i < first + Math.ceil(V.w / spacing) + 2; i += 1) {
      const r = hash(i * 3 + layer * 977);
      const x = i * spacing - off;
      const fromTop = r < 0.5;
      const len = 30 + r * (layer === 0 ? 70 : 110);
      const w = 14 + r * 18;
      g.fillStyle = layer === 0 ? 'rgba(76,29,149,0.55)' : 'rgba(46,16,101,0.9)';
      g.beginPath();
      if (fromTop) {
        g.moveTo(x - w, 0);
        g.lineTo(x + w, 0);
        g.lineTo(x, len);
      } else {
        g.moveTo(x - w, V.h);
        g.lineTo(x + w, V.h);
        g.lineTo(x, V.h - len);
      }
      g.closePath();
      g.fill();
      if (layer === 0 && r > 0.7) circle(g, x, fromTop ? len - 6 : V.h - len + 6, 3 + Math.sin(now / 300 + i) * 1.2, 'rgba(192,132,252,0.7)');
    }
  }
}

function drawCave(g: CanvasRenderingContext2D, sim: RocketDashSim): void {
  const n = sim.top.length;
  const x0 = sim.base * V.sample - sim.dist;
  const rock = (top: boolean) => {
    const grd = g.createLinearGradient(0, top ? 0 : V.h, 0, top ? 140 : V.h - 140);
    grd.addColorStop(0, '#040208');
    grd.addColorStop(1, '#1c1233');
    g.fillStyle = grd;
    g.beginPath();
    g.moveTo(x0, top ? -2 : V.h + 2);
    for (let i = 0; i < n; i += 1) {
      const x = x0 + i * V.sample;
      if (x < -V.sample * 2 || x > V.w + V.sample * 2) continue;
      g.lineTo(x, top ? sim.top[i]! : sim.bot[i]!);
    }
    g.lineTo(x0 + (n - 1) * V.sample, top ? -2 : V.h + 2);
    g.closePath();
    g.fill();
    // Glowing edge.
    g.strokeStyle = top ? '#a78bfa' : '#22d3ee';
    g.lineWidth = 2.5;
    g.shadowColor = g.strokeStyle;
    g.shadowBlur = 8;
    g.beginPath();
    let started = false;
    for (let i = 0; i < n; i += 1) {
      const x = x0 + i * V.sample;
      if (x < -V.sample * 2 || x > V.w + V.sample * 2) continue;
      const y = top ? sim.top[i]! : sim.bot[i]!;
      if (!started) {
        g.moveTo(x, y);
        started = true;
      } else g.lineTo(x, y);
    }
    g.stroke();
    g.shadowBlur = 0;
  };
  rock(true);
  rock(false);
}

function drawObstacles(g: CanvasRenderingContext2D, sim: RocketDashSim, now: number): void {
  for (const o of sim.obstacles) {
    const x = o.x - sim.dist;
    if (x > V.w + 40 || x + o.w < -40) continue;
    if (o.kind === 'mine') {
      const y = sim.mineY(o);
      g.strokeStyle = '#f87171';
      g.lineWidth = 3;
      for (let k = 0; k < 8; k += 1) {
        const a = (k * Math.PI) / 4 + now / 900;
        g.beginPath();
        g.moveTo(x + Math.cos(a) * o.w * 0.8, y + Math.sin(a) * o.w * 0.8);
        g.lineTo(x + Math.cos(a) * (o.w + 6), y + Math.sin(a) * (o.w + 6));
        g.stroke();
      }
      const grd = g.createRadialGradient(x - 4, y - 4, 2, x, y, o.w);
      grd.addColorStop(0, '#fca5a5');
      grd.addColorStop(1, '#7f1d1d');
      circle(g, x, y, o.w, grd, '#450a0a', 2);
      circle(g, x, y, 4, Math.floor(now / 250) % 2 ? '#fef08a' : '#ef4444');
      continue;
    }
    const h = o.y1 - o.y0;
    if (o.kind === 'block') {
      rrect(g, x, o.y0, o.w, h, 6, '#475569', '#0f172a', 2);
      g.fillStyle = '#facc15';
      for (let yy = o.y0 + 4; yy < o.y1 - 6; yy += 14) {
        g.beginPath();
        g.moveTo(x + 4, yy);
        g.lineTo(x + o.w - 4, yy + 6);
        g.lineTo(x + o.w - 4, yy + 10);
        g.lineTo(x + 4, yy + 4);
        g.closePath();
        g.fill();
      }
      for (const [cx, cy] of [[x + 5, o.y0 + 5], [x + o.w - 5, o.y0 + 5], [x + 5, o.y1 - 5], [x + o.w - 5, o.y1 - 5]] as const) circle(g, cx, cy, 2, '#cbd5e1');
    } else {
      const grd = g.createLinearGradient(x, 0, x + o.w, 0);
      grd.addColorStop(0, '#312e81');
      grd.addColorStop(0.5, '#6366f1');
      grd.addColorStop(1, '#312e81');
      rrect(g, x, o.y0, o.w, h, 5, grd, '#1e1b4b', 2);
      const tipY = o.kind === 'top' ? o.y1 : o.y0;
      g.fillStyle = '#e0e7ff';
      g.beginPath();
      if (o.kind === 'top') {
        g.moveTo(x, tipY - 10);
        g.lineTo(x + o.w, tipY - 10);
        g.lineTo(x + o.w / 2, tipY + 4);
      } else {
        g.moveTo(x, tipY + 10);
        g.lineTo(x + o.w, tipY + 10);
        g.lineTo(x + o.w / 2, tipY - 4);
      }
      g.closePath();
      g.fill();
    }
  }
}

function drawRocket(g: CanvasRenderingContext2D, sim: RocketDashSim, now: number): void {
  const tilt = Math.max(-0.5, Math.min(0.6, sim.vy / 650));
  const blink = sim.invulnMs > 0 && Math.floor(now / 90) % 2 === 0;
  g.save();
  g.translate(V.rocketX, sim.y);
  g.rotate(tilt);
  g.globalAlpha = blink ? 0.35 : 1;
  if (sim.thrust) {
    const f = 16 + Math.random() * 12;
    const fg = g.createLinearGradient(-14, 0, -14 - f, 0);
    fg.addColorStop(0, '#fef9c3');
    fg.addColorStop(0.35, '#fb923c');
    fg.addColorStop(1, 'rgba(239,68,68,0)');
    g.fillStyle = fg;
    g.beginPath();
    g.moveTo(-12, -6);
    g.lineTo(-14 - f, 0);
    g.lineTo(-12, 6);
    g.closePath();
    g.fill();
  }
  // fins
  g.fillStyle = '#e11d48';
  g.beginPath();
  g.moveTo(-10, -6);
  g.lineTo(-18, -14);
  g.lineTo(-4, -7);
  g.closePath();
  g.fill();
  g.beginPath();
  g.moveTo(-10, 6);
  g.lineTo(-18, 14);
  g.lineTo(-4, 7);
  g.closePath();
  g.fill();

  artPath(g,'M-16 -5 -22 -12 -3 -7 9 -6 18 0 9 6 -3 7 -22 12 -16 5Z','#ec5340');
  artPath(g,'M-13 -6Q3 -12 18 0Q5 10 -13 6Z','#ffdc93');
  artPath(g,'M-13 1Q0 5 18 0L5 7H-13Z','#b94433');
  // Metallic hull panel seam & cockpit reflection.
  g.strokeStyle = 'rgba(51,65,85,0.45)';
  g.beginPath();
  g.moveTo(-4, -6.5);
  g.lineTo(-4, 6.5);
  g.stroke();
  circle(g, 3, 0, 3.8, '#38bdf8', '#0c4a6e', 1.2);
  circle(g, 2, -1, 1.3, 'rgba(255,255,255,0.75)');
  g.restore();
}

const client: TickClientGame<RocketDashConfig, RocketDashSim, Ui> = {
  def: ROCKET_DASH,
  backdrop: '#0c0a1d',
  initUi: () => ({ holds: new Set(), trail: [], lastNow: 0 }),
  pointerDown: (_s, p, ui) => {
    ui.holds.add(p.id);
  },
  pointerUp: (_s, p, ui) => {
    ui.holds.delete(p.id);
  },
  // Thrust state is logged only when it changes, and never faster than one toggle per 100ms.
  tick: (sim, ui, keys) => {
    const want = ui.holds.size > 0 || HOLD_KEYS.some((k) => keys.has(k));
    if (want === sim.thrust || sim.elapsedMs - sim.lastToggleMs < 100) return null;
    return [want ? 1 : 2];
  },
  captureKeys: [' ', 'ArrowUp', 'ArrowDown'],
  hud: (sim) => [
    { label: 'Hull', value: sim.hull, tone: sim.hull <= 1 ? 'bad' : undefined },
    { label: 'Stars', value: sim.stars + sim.gems, tone: 'accent' },
    { label: 'Speed', value: Math.round(sim.scroll / 2) },
  ],
  audioParams: (sim) => ({
    speed: Math.min(1, Math.max(0.2, sim.scroll / 220)),
    intensity: 0.72,
  }),
  onFx: (fx, api) => {
    const x = fx.x ?? V.rocketX;
    const y = fx.y ?? V.h / 2;
    switch (fx.kind) {
      case 'thrust':
        api.gameSfx?.('thrusterPulse');
        break;
      case 'star':
        api.gameSfx?.('energyCell');
        api.burst(x, y, '#facc15', 8, 120);
        break;
      case 'gem':
        api.gameSfx?.('speedMilestone');
        api.burst(x, y, '#22d3ee', 18, 180);
        api.pop(x, y - 16, `GEM +${fx.v}`, '#a5f3fc', 18);
        break;
      case 'graze':
        api.gameSfx?.('thrusterPulse', { pitchShift: 1.25 });
        api.pop(x + 20, y - 22, `CLOSE +${fx.v}`, '#fdba74', 15);
        break;
      case 'crash':
        api.gameSfx?.('hullDamage');
        api.shake(12);
        api.burst(x, y, '#fb923c', 24, 240);
        api.burst(x, y, '#e5e7eb', 10, 140);
        api.pop(x + 10, y - 24, (fx.v ?? 0) > 0 ? `HULL ${fx.v}` : 'WRECKED', '#fca5a5', 18);
        break;
      case 'wreck':
        api.sfx('lose');
        break;
      default:
        break;
    }
  },
  draw: (g, sim, ui, now) => {
    drawBackdrop(g, sim.dist, now);
    drawCave(g, sim);

    // Stars and gems.
    for (const s of sim.starList) {
      const x = s.x - sim.dist;
      if (x < -20 || x > V.w + 20) continue;
      if (s.gem) {
        const r = 11 + Math.sin(now / 160 + s.id) * 1.5;
        g.fillStyle = '#22d3ee';
        g.beginPath();
        g.moveTo(x, s.y - r);
        g.lineTo(x + r * 0.8, s.y);
        g.lineTo(x, s.y + r);
        g.lineTo(x - r * 0.8, s.y);
        g.closePath();
        g.fill();
        g.strokeStyle = '#ecfeff';
        g.lineWidth = 1.5;
        g.stroke();
        circle(g, x, s.y, r + 6, 'rgba(34,211,238,0.15)');
      } else {
        circle(g, x, s.y, 11, 'rgba(250,204,21,0.14)');
        drawStar(g, x, s.y, 8.5, '#facc15', now / 350 + s.id);
      }
    }
    drawObstacles(g, sim, now);

    // Exhaust trail (cosmetic, client time).
    const dt = ui.lastNow ? Math.min(0.1, (now - ui.lastNow) / 1000) : 0;
    ui.lastNow = now;
    if (sim.thrust && !sim.over) ui.trail.push({ x: V.rocketX - 14, y: sim.y, age: 0 });
    for (const p of ui.trail) {
      p.age += dt;
      p.x -= sim.scroll * dt;
    }
    ui.trail = ui.trail.filter((p) => p.age < 0.6).slice(-60);
    for (const p of ui.trail) circle(g, p.x, p.y, 3 + p.age * 10, `rgba(203,213,225,${0.32 * (1 - p.age / 0.6)})`);

    drawRocket(g, sim, now);

    // HUD overlay.
    rrect(g, 10, 10, 118, 26, 9, 'rgba(2,6,23,0.6)', 'rgba(255,255,255,0.15)');
    label(g, `${Math.floor(sim.dist / 20)} m`, 69, 23.5, 14, '#e9d5ff', 'center', 900);
    heartRow(g, V.w - 14 - 18 * Math.max(1, sim.hull), 23, sim.hull, Math.max(1, sim.hull));
    // Hold indicator (whole screen is the button).
    const on = sim.thrust;
    rrect(g, 12, V.h - 46, 96, 34, 17, on ? 'rgba(251,146,60,0.85)' : 'rgba(2,6,23,0.55)', on ? '#fed7aa' : 'rgba(255,255,255,0.25)', 2);
    label(g, on ? 'THRUST!' : 'HOLD', 60, V.h - 29, 14, '#fff7ed', 'center', 900);
    if (sim.elapsedMs < 3500) {
      g.globalAlpha = 1 - sim.elapsedMs / 3500;
      label(g, 'Hold anywhere to fly up · release to drop', V.w / 2, V.h / 2 - 60, 16, '#f5f3ff', 'center', 800);
      g.globalAlpha = 1;
    }
  },
};

export default function RocketDashGame(props: GameEngineProps) {
  return <TickCanvasGame {...props} game={client} />;
}
