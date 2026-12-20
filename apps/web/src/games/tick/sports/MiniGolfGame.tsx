import { type Art, note, sprite, vista } from '../../kit/materials';
import { path as artPath, wash as artWash, moon as artMoon } from '../../kit/scenery';
import {
  GOLF_BALL_R,
  GOLF_CUP_R,
  GOLF_DRAG_OFFSET,
  GOLF_H,
  GOLF_MAX_DRAG,
  GOLF_W,
  MINI_GOLF,
  type GolfHole,
  type MiniGolfConfig,
  type MiniGolfSim,
} from '@caseno/shared/gaming';
import type { GameEngineProps } from '../../core/types';
import type { TickClientGame } from '../client-types';
import { circle, gloss, label, rrect } from '../fx';
import { TickCanvasGame } from '../TickCanvasGame';

interface Ui {
  drag: { sx: number; sy: number; cx: number; cy: number } | null;
  key: { ang: number; pow: number; active: boolean };
  cache: { hole: GolfHole; canvas: HTMLCanvasElement | null } | null;
  sunkAt: number;
}

function tracePath(g: CanvasRenderingContext2D, o: [number, number][]) {
  g.beginPath();
  o.forEach(([x, y], i) => (i === 0 ? g.moveTo(x, y) : g.lineTo(x, y)));
  g.closePath();
}

function renderHole(h: GolfHole): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  const s = 2;
  c.width = GOLF_W * s;
  c.height = GOLF_H * s;
  const g = c.getContext('2d');
  if (!g) return null;
  g.scale(s, s);

  artWash(g, GOLF_W, GOLF_H, '#216786', '#0e3a49', '#0a263b');
  for (let i = 0; i < 79; i++) {
    const x = (i * 71) % GOLF_W,
      y = (i * 117) % GOLF_H;
    artPath(g, 'M-18 0Q-6 6 1 0Q8 5 20 0Q8 9 1 3Q-10 8 -18 0Z', '#96fff94a', x, y);
  }
  for (let i = 0; i < 24; i++) {
    const x = i % 2 ? GOLF_W - 9 : 9,
      y = (i * 89) % GOLF_H;
    artMoon(g, x, y, 17, '#a1d858', '#125534');
    for (let j = 0; j < 5; j++) {
      const a = j * 1.256;
      circle(g, x + 5 * Math.cos(a), y + 5 * Math.sin(a), 3.6, i % 3 ? '#f5afbb' : '#fff4a4');
    }
  }
  // shadow + green
  g.save();
  g.shadowColor = 'rgba(0,0,0,0.55)';
  g.shadowBlur = 16;
  g.shadowOffsetY = 6;
  tracePath(g, h.outline);
  g.fillStyle = '#16a34a';
  g.fill();
  g.restore();
  g.save();
  tracePath(g, h.outline);
  g.clip();
  const grn = g.createRadialGradient(210, 300, 40, 210, 300, 420);
  grn.addColorStop(0, '#8ed965');
  grn.addColorStop(1, '#287a45');
  g.fillStyle = grn;
  g.fillRect(0, 0, GOLF_W, GOLF_H);
  g.fillStyle = 'rgba(255,255,255,0.05)';
  for (let y = 0; y < GOLF_H; y += 36) g.fillRect(0, y, GOLF_W, 18);
  // slopes
  for (const sl of h.slopes) {
    g.fillStyle = 'rgba(234,179,8,0.16)';
    g.fillRect(sl.x0, sl.y0, sl.x1 - sl.x0, sl.y1 - sl.y0);
  }
  // water
  for (const w of h.water) {
    const wg = g.createLinearGradient(w.x0, w.y0, w.x1, w.y1);
    wg.addColorStop(0, '#0ea5e9');
    wg.addColorStop(1, '#1d4ed8');
    rrect(g, w.x0, w.y0, w.x1 - w.x0, w.y1 - w.y0, 10, wg, 'rgba(186,230,253,0.6)', 2);
  }
  g.restore();
  // rails
  g.lineJoin = 'round';
  tracePath(g, h.outline);
  g.strokeStyle = '#78350f';
  g.lineWidth = 9;
  g.stroke();
  g.strokeStyle = '#b45309';
  g.lineWidth = 4;
  g.stroke();
  for (const w of h.walls) {
    g.lineCap = 'round';
    g.strokeStyle = '#78350f';
    g.lineWidth = 9;
    g.beginPath();
    g.moveTo(w[0], w[1]);
    g.lineTo(w[2], w[3]);
    g.stroke();
    g.strokeStyle = '#d97706';
    g.lineWidth = 4;
    g.stroke();
  }
  g.lineCap = 'butt';
  return c;
}

function aimDrag(sim: MiniGolfSim, ui: Ui): { dx: number; dy: number } | null {
  if (sim.phase !== 'aim') return null;
  if (ui.drag) return { dx: Math.round(ui.drag.cx - ui.drag.sx), dy: Math.round(ui.drag.cy - ui.drag.sy) };
  if (ui.key.active)
    return {
      dx: Math.round(-Math.cos(ui.key.ang) * ui.key.pow),
      dy: Math.round(-Math.sin(ui.key.ang) * ui.key.pow),
    };
  return null;
}

const enc = (v: number) => Math.max(0, Math.min(600, v + GOLF_DRAG_OFFSET));

export function create(art: Art) {
  const client: TickClientGame<MiniGolfConfig, MiniGolfSim, Ui> = {
    environment: art.world.src,
    cue: note('sine', [784, 523, 262], 0.12, 0.076, 1720),
    def: MINI_GOLF,
    backdrop: '#052e16',
    initUi: () => ({ drag: null, key: { ang: -Math.PI / 2, pow: 70, active: false }, cache: null, sunkAt: -1e9 }),
    pointerDown: (sim, p, ui) => {
      if (sim.phase !== 'aim') return null;
      ui.drag = { sx: p.x, sy: p.y, cx: p.x, cy: p.y };
      ui.key.active = false;
      return null;
    },
    pointerMove: (_s, p, ui) => {
      if (ui.drag) {
        ui.drag.cx = p.x;
        ui.drag.cy = p.y;
      }
      return null;
    },
    pointerUp: (sim, p, ui) => {
      const d = ui.drag;
      ui.drag = null;
      if (!d || sim.phase !== 'aim') return null;
      const dx = Math.round(p.x - d.sx);
      const dy = Math.round(p.y - d.sy);
      if (dx * dx + dy * dy < 144) return null;
      return [1, enc(dx), enc(dy)];
    },
    tick: (_s, ui, keys) => {
      const k = ui.key;
      const turn =
        (keys.has('ArrowRight') || keys.has('d') ? 1 : 0) - (keys.has('ArrowLeft') || keys.has('a') ? 1 : 0);
      const pw = (keys.has('ArrowUp') || keys.has('w') ? 1 : 0) - (keys.has('ArrowDown') || keys.has('s') ? 1 : 0);
      const used = turn !== 0 || pw !== 0;
      k.ang += turn * 0.03;
      k.pow = Math.max(14, Math.min(GOLF_MAX_DRAG, k.pow + pw * 1.5));
      if (used) k.active = true;
      return null;
    },
    keyDown: (sim, key, ui) => {
      if ((key === ' ' || key === 'Enter') && sim.phase === 'aim') {
        ui.key.active = true;
        const dx = Math.round(-Math.cos(ui.key.ang) * ui.key.pow);
        const dy = Math.round(-Math.sin(ui.key.ang) * ui.key.pow);
        return [1, enc(dx), enc(dy)];
      }
      return null;
    },
    captureKeys: ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' ', 'Enter'],
    hud: (sim) => [
      { label: 'Hole', value: `${Math.min(sim.holeIdx + 1, sim.holeCount)}/${sim.holeCount}`, tone: 'accent' },
      { label: 'Par', value: sim.hole.par },
      { label: 'Strokes', value: sim.strokes, tone: sim.strokes > sim.hole.par ? 'bad' : 'good' },
    ],
    onFx: (fx, api, _sim, ui) => {
      const x = fx.x ?? 210;
      const y = fx.y ?? 300;
      const pan = (x / GOLF_W) * 2 - 1;
      switch (fx.kind) {
        case 'putt':
          api.gameSfx?.('puttStrike', { pan });
          break;
        case 'wall':
          api.gameSfx?.('railBounce', { pan });
          api.burst(x, y, '#fde68a', 4, 60);
          break;
        case 'blade':
          api.gameSfx?.('railBounce', { pan, pitchShift: 1.25 });
          api.shake(3);
          break;
        case 'lip':
          api.gameSfx?.('railBounce', { pan, pitchShift: 1.4 });
          api.pop(x, y - 16, 'Too fast!', '#fef08a', 13);
          break;
        case 'splash':
          api.sfx('drop');
          api.burst(x, y, '#7dd3fc', 18, 150);
          api.pop(x, y - 18, 'SPLASH +1', '#bae6fd', 16);
          break;
        case 'sunk': {
          ui.sunkAt = performance.now();
          const big = (fx.v ?? 0) >= 165;
          api.gameSfx?.('cupDrop', { pan });
          if (big || fx.text === 'HOLE IN ONE!') api.gameSfx?.('holeBirdie');
          api.burst(x, y, big ? '#fde047' : '#f8fafc', big ? 30 : 14, big ? 220 : 140);
          api.pop(x, y - 30, fx.text ?? '', big ? '#fde047' : '#f8fafc', 22);
          api.pop(x, y - 6, `+${fx.v}`, '#bbf7d0', 16);
          if (fx.text === 'HOLE IN ONE!') api.shake(6);
          break;
        }
        case 'pickup':
          api.sfx('lose');
          api.pop(x, y - 20, 'PICKED UP', '#fca5a5', 18);
          break;
        case 'hole':
          if ((fx.x ?? 1) > 1) api.gameSfx?.('holeBirdie');
          api.pop(GOLF_W / 2, 330, `HOLE ${fx.x} · PAR ${fx.v}`, '#f8fafc', 22);
          break;
        default:
          break;
      }
    },
    draw: (g, sim, ui, t, _cfg, still, low) => {
      const seconds = still ? 0 : sim.elapsedMs / 1000;
      vista(
        { ...art, g, time: seconds, width: client.def.meta.width, height: client.def.meta.height, low, still },
        '#22430e44',
        '#081c1277',
      );
      if (!ui.cache || ui.cache.hole !== sim.hole) ui.cache = { hole: sim.hole, canvas: renderHole(sim.hole) };
      g.globalAlpha = 0.81;
      if (ui.cache.canvas) g.drawImage(ui.cache.canvas, 0, 0, GOLF_W, GOLF_H);
      g.globalAlpha = 1;
      const h = sim.hole;
      // animated slope chevrons + water ripples
      for (const sl of h.slopes) {
        const off = ((t / 18) % 30) - 30;
        g.strokeStyle = 'rgba(250,204,21,0.45)';
        g.lineWidth = 2;
        g.save();
        g.beginPath();
        g.rect(sl.x0, sl.y0, sl.x1 - sl.x0, sl.y1 - sl.y0);
        g.clip();
        for (let a = 0; a < 16; a += 1) {
          for (let b = 0; b < 8; b += 1) {
            const cx = sl.ax !== 0 ? sl.x0 + a * 30 + off * sl.ax : sl.x0 + 20 + b * 30;
            const cy = sl.ay !== 0 ? sl.y0 + a * 30 + off * sl.ay : sl.y0 + 20 + b * 30;
            if (cx < sl.x0 - 20 || cx > sl.x1 + 20 || cy < sl.y0 - 20 || cy > sl.y1 + 20) continue;
            g.beginPath();
            g.moveTo(cx - 6 * sl.ax - 6 * sl.ay, cy - 6 * sl.ay - 6 * sl.ax);
            g.lineTo(cx, cy);
            g.lineTo(cx - 6 * sl.ax + 6 * sl.ay, cy - 6 * sl.ay + 6 * sl.ax);
            g.stroke();
          }
        }
        g.restore();
      }
      for (const w of h.water) {
        for (let i = 0; i < 3; i += 1) {
          const ph = (t / 900 + i / 3) % 1;
          const cx = (w.x0 + w.x1) / 2 + Math.sin(i * 2.1) * (w.x1 - w.x0) * 0.3;
          const cy = (w.y0 + w.y1) / 2;
          g.strokeStyle = `rgba(224,242,254,${0.5 * (1 - ph)})`;
          g.lineWidth = 1.5;
          g.beginPath();
          g.ellipse(cx, cy, 6 + ph * 26, 3 + ph * 9, 0, 0, Math.PI * 2);
          g.stroke();
        }
      }
      // cup + flag + sunk ripple
      const sunkAge = t - ui.sunkAt;
      if (sunkAge >= 0 && sunkAge < 520) {
        const sp = sunkAge / 520;
        circle(
          g,
          sim.cup.x,
          sim.cup.y,
          GOLF_CUP_R + sp * 28,
          undefined,
          `rgba(253,224,71,${(1 - sp) * 0.85})`,
          2.5,
        );
      }
      circle(g, sim.cup.x, sim.cup.y, GOLF_CUP_R + 2, 'rgba(255,255,255,0.35)');
      circle(g, sim.cup.x, sim.cup.y, GOLF_CUP_R, '#0a0a0a');
      if (sim.phase !== 'holed') {
        sprite(g, art.prop, sim.cup.x + 8, sim.cup.y - 25, 54, 54, 0.04 * Math.sin(t / 170));
      }
      // tee marker
      rrect(g, sim.tee.x - 9, sim.tee.y + 10, 18, 5, 2, 'rgba(255,255,255,0.5)');
      // windmill
      const bl = sim.bladeAt(sim.elapsedMs);
      if (bl && h.blade) {
        rrect(g, h.blade.x - 26, h.blade.y - 10, 52, 20, 6, '#7c2d12', '#451a03', 2);
        g.lineCap = 'round';
        g.strokeStyle = '#f8fafc';
        g.lineWidth = 8;
        g.beginPath();
        g.moveTo(bl[0], bl[1]);
        g.lineTo(bl[2], bl[3]);
        g.stroke();
        g.strokeStyle = '#dc2626';
        g.lineWidth = 3;
        g.stroke();
        g.lineCap = 'butt';
        circle(g, h.blade.x, h.blade.y, 6, '#fbbf24', '#78350f', 2);
      }
      // aim
      const b = sim.ball;
      const ad = aimDrag(sim, ui);
      if (ad) {
        const len = Math.sqrt(ad.dx * ad.dx + ad.dy * ad.dy);
        if (len >= 12) {
          const p = Math.min(len, GOLF_MAX_DRAG) / GOLF_MAX_DRAG;
          const ux = -ad.dx / len;
          const uy = -ad.dy / len;
          for (let i = 1; i <= 7; i += 1) {
            const d = 10 + i * (8 + p * 14);
            circle(g, b.x + ux * d, b.y + uy * d, 3 - i * 0.25, `rgba(255,255,255,${0.95 - i * 0.11})`);
          }
          const col = p < 0.5 ? '#8ed965' : p < 0.8 ? '#facc15' : '#f87171';
          g.strokeStyle = col;
          g.lineWidth = 3;
          g.beginPath();
          g.moveTo(b.x, b.y);
          g.lineTo(b.x - ux * (14 + p * 50), b.y - uy * (14 + p * 50));
          g.stroke();
          rrect(g, GOLF_W / 2 - 60, 606, 120, 10, 5, 'rgba(0,0,0,0.5)');
          rrect(g, GOLF_W / 2 - 60, 606, 120 * p, 10, 5, col);
        }
      } else if (sim.phase === 'aim') {
        const pulse = 0.5 + 0.5 * Math.sin(t / 220);
        circle(g, b.x, b.y, GOLF_BALL_R + 6 + pulse * 4, undefined, `rgba(255,255,255,${0.3 + pulse * 0.4})`, 1.5);
        if (sim.totalStrokes === 0)
          label(g, 'Pull back and release to putt', GOLF_W / 2, 612, 13, '#f8fafc', 'center', 800);
      }
      // ball with dimples & rolling rotation
      if (sim.phase !== 'holed') {
        g.fillStyle = 'rgba(0,0,0,0.3)';
        g.beginPath();
        g.ellipse(b.x + 2, b.y + 3, GOLF_BALL_R, GOLF_BALL_R * 0.8, 0, 0, Math.PI * 2);
        g.fill();
        sprite(g, art.hero, b.x, b.y, GOLF_BALL_R * 2.53, GOLF_BALL_R * 2.53, (b.x + b.y) * 0.08);
      }
      // header + card
      rrect(g, 8, 6, GOLF_W - 16, 50, 12, 'rgba(2,44,34,0.85)', 'rgba(187,247,208,0.3)');
      label(g, `HOLE ${Math.min(sim.holeIdx + 1, sim.holeCount)}`, 20, 22, 14, '#bbf7d0', 'left', 900);
      label(g, h.name, 20, 41, 12, '#f0fdf4', 'left', 700);
      label(g, `PAR ${h.par}`, 200, 22, 13, '#fde68a', 'center', 900);
      label(g, `STROKE ${sim.strokes}/${sim.maxStrokes()}`, 200, 41, 11, '#d1fae5', 'center', 700);
      for (let i = 0; i < sim.holeCount; i += 1) {
        const x = 268 + i * 22;
        const v = sim.card[i];
        rrect(g, x, 16, 19, 30, 5, i === sim.holeIdx ? 'rgba(250,204,21,0.25)' : 'rgba(255,255,255,0.07)');
        label(g, String(i + 1), x + 9.5, 23, 8, '#86efac', 'center', 700);
        if (v !== undefined) label(g, String(v), x + 9.5, 37, 12, '#f8fafc', 'center', 900);
      }
    },
  };

  return function MiniGolfGame(props: GameEngineProps) {
    return <TickCanvasGame {...props} game={client} />;
  };
}
