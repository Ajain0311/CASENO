import { type Art, note, sprite, vista } from '../../kit/materials';
import { wash as artWash, moon as artMoon } from '../../kit/scenery';
import {
  POOL_BALL_R,
  POOL_DRAG_OFFSET,
  POOL_H,
  POOL_MAX_DRAG,
  POOL_POCKETS,
  POOL_SHOT,
  POOL_T,
  POOL_W,
  type PoolShotConfig,
  type PoolShotSim,
} from '@caseno/shared/gaming';
import type { GameEngineProps } from '../../core/types';
import type { TickClientGame } from '../client-types';
import { circle, gloss, label, rrect } from '../fx';
import { TickCanvasGame } from '../TickCanvasGame';

interface PoolRipple {
  x: number;
  y: number;
  start: number;
  until: number;
  color: string;
}

interface Ui {
  drag: { sx: number; sy: number; cx: number; cy: number } | null;
  key: { ang: number; pow: number; active: boolean };
  table: HTMLCanvasElement | null;
  ripples: PoolRipple[];
}

const T = POOL_T;
const BALL_COLORS: [string, string][] = [
  ['#fde047', '#a16207'],
  ['#60a5fa', '#1e3a8a'],
  ['#f87171', '#991b1b'],
  ['#c084fc', '#581c87'],
  ['#fb923c', '#9a3412'],
  ['#4ade80', '#166534'],
  ['#f472b6', '#9d174d'],
  ['#2dd4bf', '#115e59'],
  ['#a3e635', '#3f6212'],
  ['#94a3b8', '#1e293b'],
];

function renderTable(): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  const s = 2;
  c.width = POOL_W * s;
  c.height = POOL_H * s;
  const g = c.getContext('2d');
  if (!g) return null;
  g.scale(s, s);
  g.fillStyle = '#0c0a09';
  g.fillRect(0, 0, POOL_W, POOL_H);

  artWash(g, POOL_W, POOL_H, '#181325', '#321921');
  for (let i = 0; i < 13; i++) {
    const d = 34 - i * 1.8;
    rrect(
      g,
      T.left - d,
      T.top - d,
      T.right - T.left + 2 * d,
      T.bottom - T.top + 2 * d,
      20 - i,
      i === 1 || i === 10 ? '#dfac63' : i % 2 ? '#502325' : '#632d28',
    );
  }
  rrect(g, T.left - 12, T.top - 12, T.right - T.left + 24, T.bottom - T.top + 24, 9, '#123743');
  const felt = g.createRadialGradient(320, 166, 12, 320, 200, 356);
  felt.addColorStop(0, '#21948d');
  felt.addColorStop(1, '#07505e');
  g.fillStyle = felt;
  g.fillRect(T.left, T.top, T.right - T.left, T.bottom - T.top);
  for (let y = T.top; y < T.bottom; y += 4) {
    g.fillStyle = '#ffffff08';
    g.fillRect(T.left, y, T.right - T.left, 1);
  }
  // cushion shadow
  g.strokeStyle = 'rgba(0,0,0,0.35)';
  g.lineWidth = 4;
  g.strokeRect(T.left + 1, T.top + 1, T.right - T.left - 2, T.bottom - T.top - 2);
  g.lineWidth = 1;
  // head string + spot
  g.strokeStyle = 'rgba(255,255,255,0.12)';
  g.beginPath();
  g.moveTo(180, T.top);
  g.lineTo(180, T.bottom);
  g.stroke();
  circle(g, 180, 200, 2, 'rgba(255,255,255,0.3)');
  circle(g, 430, 200, 2, 'rgba(255,255,255,0.3)');
  // diamonds
  g.fillStyle = '#fde68a';
  for (let i = 1; i < 8; i += 1) {
    if (i === 4) continue;
    const x = T.left + ((T.right - T.left) * i) / 8;
    g.beginPath();
    g.arc(x, T.top - 24, 2.5, 0, Math.PI * 2);
    g.arc(x, T.bottom + 24, 2.5, 0, Math.PI * 2);
    g.fill();
  }
  for (let i = 1; i < 4; i += 1) {
    const y = T.top + ((T.bottom - T.top) * i) / 4;
    g.beginPath();
    g.arc(T.left - 24, y, 2.5, 0, Math.PI * 2);
    g.arc(T.right + 24, y, 2.5, 0, Math.PI * 2);
    g.fill();
  }
  // pockets with brass leather rim
  for (const p of POOL_POCKETS) {
    circle(g, p.x, p.y, p.r + 5, '#b45309', '#fde68a', 1);
    circle(g, p.x, p.y, p.r + 3, '#1c1917');
    circle(g, p.x, p.y, p.r, '#020617');
  }
  return c;
}

export function create(art: Art) {
  function drawBall(g: CanvasRenderingContext2D, x: number, y: number, id: number) {
    g.fillStyle = 'rgba(0,0,0,0.35)';
    g.beginPath();
    g.ellipse(x + 2, y + 3, POOL_BALL_R, POOL_BALL_R * 0.85, 0, 0, Math.PI * 2);
    g.fill();
    if (id === 8) {
      sprite(g, art.prop, x, y, POOL_BALL_R * 2.34, POOL_BALL_R * 2.34);
      return;
    }
    if (id === 0) {
      artMoon(g, x, y, POOL_BALL_R, '#fffef9', '#d3d1c3');
      circle(g, x - 3, y - 3, 2, 'rgba(255,255,255,0.6)');
      return;
    }
    const [l, d] = BALL_COLORS[(id - 1) % BALL_COLORS.length]!;
    const striped = id >= 9;
    if (striped) {
      artMoon(g, x, y, POOL_BALL_R, '#fffef9', '#d3d1c3');
      g.save();
      g.beginPath();
      g.arc(x, y, POOL_BALL_R, 0, Math.PI * 2);
      g.clip();
      g.fillStyle = l;
      g.fillRect(x - POOL_BALL_R, y - POOL_BALL_R * 0.48, POOL_BALL_R * 2, POOL_BALL_R * 0.96);
      g.restore();
    } else {
      circle(g, x, y, POOL_BALL_R, gloss(g, x, y, POOL_BALL_R, l, d));
    }
    const rollOx = Math.sin((x + y) * 0.06) * 1.4;
    circle(g, x + rollOx, y, 4.6, '#f8fafc');
    label(g, String(id), x + rollOx, y + 0.5, 6.5, '#0f172a', 'center', 900);
  }

  function dragOf(sim: PoolShotSim, ui: Ui): { dx: number; dy: number } | null {
    if (sim.phase !== 'aim') return null;
    if (ui.drag) return { dx: Math.round(ui.drag.cx - ui.drag.sx), dy: Math.round(ui.drag.cy - ui.drag.sy) };
    if (ui.key.active)
      return {
        dx: Math.round(-Math.cos(ui.key.ang) * ui.key.pow),
        dy: Math.round(-Math.sin(ui.key.ang) * ui.key.pow),
      };
    return null;
  }

  const enc = (v: number) => Math.max(0, Math.min(600, v + POOL_DRAG_OFFSET));

  const client: TickClientGame<PoolShotConfig, PoolShotSim, Ui> = {
    environment: art.world.src,
    cue: note('triangle', [196, 392, 586], 0.071, 0.033, 5160),
    def: POOL_SHOT,
    backdrop: '#0c0a09',
    initUi: () => ({ drag: null, key: { ang: 0, pow: 80, active: false }, table: renderTable(), ripples: [] }),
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
      if (dx * dx + dy * dy < 14 * 14) return null;
      return [1, enc(dx), enc(dy)];
    },
    tick: (_s, ui, keys) => {
      const turn =
        (keys.has('ArrowRight') || keys.has('d') ? 1 : 0) - (keys.has('ArrowLeft') || keys.has('a') ? 1 : 0);
      const pw = (keys.has('ArrowUp') || keys.has('w') ? 1 : 0) - (keys.has('ArrowDown') || keys.has('s') ? 1 : 0);
      if (turn || pw) {
        ui.key.ang += turn * (keys.has('Shift') ? 0.004 : 0.02);
        ui.key.pow = Math.max(16, Math.min(POOL_MAX_DRAG, ui.key.pow + pw * 1.5));
        ui.key.active = true;
      }
      return null;
    },
    keyDown: (sim, key, ui) => {
      if ((key === ' ' || key === 'Enter') && sim.phase === 'aim') {
        ui.key.active = true;
        return [
          1,
          enc(Math.round(-Math.cos(ui.key.ang) * ui.key.pow)),
          enc(Math.round(-Math.sin(ui.key.ang) * ui.key.pow)),
        ];
      }
      return null;
    },
    captureKeys: ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' ', 'Enter'],
    hud: (sim) => [
      { label: 'Rack', value: sim.rack, tone: 'accent' },
      { label: 'Shots', value: sim.shotsLeft, tone: sim.shotsLeft <= 2 ? 'bad' : undefined },
      { label: 'Streak', value: sim.streak, tone: sim.streak >= 2 ? 'good' : undefined },
    ],
    onFx: (fx, api, _sim, ui) => {
      const x = fx.x ?? 320;
      const y = fx.y ?? 200;
      const pan = (x / 640) * 2 - 1;
      switch (fx.kind) {
        case 'shot':
          api.gameSfx?.('cueStrike', { pan });
          break;
        case 'click': {
          const cNow = performance.now();
          ui.ripples.push({ x, y, start: cNow, until: cNow + 260, color: '#f8fafc' });
          api.gameSfx?.('ballClack', { pan });
          break;
        }
        case 'cushion':
          api.gameSfx?.('cushionThud', { pan });
          break;
        case 'pot': {
          const pNow = performance.now();
          ui.ripples.push({ x, y, start: pNow, until: pNow + 420, color: '#fde047' });
          api.gameSfx?.('pocketDrop', { pan, step: fx.text ? 3 : 0 });
          api.burst(x, y, '#fde047', fx.text ? 22 : 12, 150);
          api.pop(x, y + (y < 200 ? 30 : -30), `+${fx.v}`, '#fde68a', 18);
          if (fx.text) {
            api.pop(320, 200, fx.text, '#f0abfc', 26);
            api.shake(4);
          }
          break;
        }
        case 'scratch':
          api.sfx('bad');
          api.pop(x, y + (y < 200 ? 30 : -30), 'SCRATCH −1 shot', '#fca5a5', 16);
          break;
        case 'cleared':
          api.sfx('win');
          api.shake(6);
          api.burst(320, 200, '#fde047', 40, 260);
          api.pop(320, 190, `RACK CLEARED +${fx.v}`, '#fde047', 26);
          break;
        case 'outOfShots':
          api.sfx('lose');
          api.pop(320, 200, `Out of shots · ${fx.v} left`, '#fca5a5', 20);
          break;
        case 'rack':
          if ((fx.x ?? 1) > 1) api.sfx('level');
          api.pop(320, 160, `RACK ${fx.x} · ${fx.v} BALLS`, '#e2e8f0', 20);
          break;
        default:
          break;
      }
    },
    draw: (g, sim, ui, t, _cfg, still, low) => {
      const seconds = still ? 0 : sim.elapsedMs / 1000;
      vista(
        { ...art, g, time: seconds, width: client.def.meta.width, height: client.def.meta.height, low, still },
        '#35170a77',
        '#0e1e13cc',
      );
      if (!ui.table) ui.table = renderTable();
      g.globalAlpha = 0.81;
      if (ui.table) g.drawImage(ui.table, 0, 0, POOL_W, POOL_H);
      g.globalAlpha = 1;
      for (let i = ui.ripples.length - 1; i >= 0; i -= 1) {
        const rp = ui.ripples[i]!;
        if (t >= rp.until) {
          ui.ripples.splice(i, 1);
          continue;
        }
        const rt = (t - rp.start) / (rp.until - rp.start);
        circle(g, rp.x, rp.y, 6 + rt * 22, undefined, rp.color, 2 * (1 - rt));
      }
      const c = sim.cue;
      const d = dragOf(sim, ui);
      let pull = 0;
      let ux = 0;
      let uy = 0;
      if (d) {
        const len = Math.sqrt(d.dx * d.dx + d.dy * d.dy);
        if (len >= 14) {
          ux = -d.dx / len;
          uy = -d.dy / len;
          pull = Math.min(len, POOL_MAX_DRAG) / POOL_MAX_DRAG;
          const gd = sim.aimGuide(ux, uy);
          g.setLineDash([5, 5]);
          g.strokeStyle = 'rgba(255,255,255,0.6)';
          g.lineWidth = 1.5;
          g.beginPath();
          g.moveTo(c.x, c.y);
          g.lineTo(gd.gx, gd.gy);
          g.stroke();
          g.setLineDash([]);
          circle(g, gd.gx, gd.gy, POOL_BALL_R, undefined, 'rgba(255,255,255,0.75)', 1.5);
          if (gd.ball) {
            g.strokeStyle = 'rgba(253,224,71,0.85)';
            g.lineWidth = 2;
            g.beginPath();
            g.moveTo(gd.ball.x, gd.ball.y);
            g.lineTo(gd.ball.x + gd.ox * 46, gd.ball.y + gd.oy * 46);
            g.stroke();
          }
        }
      }
      for (const b of sim.balls) if (!b.potted) drawBall(g, b.x, b.y, b.id);
      if (!c.potted) drawBall(g, c.x, c.y, 0);
      // cue stick
      if (sim.phase === 'aim' && (ux || uy)) {
        const back = 16 + pull * 50;
        const sx = c.x - ux * back;
        const sy = c.y - uy * back;
        g.save();
        g.translate(sx, sy);
        g.rotate(Math.atan2(uy, ux));
        g.drawImage(art.hero, -234, -37, 238, 74);
        g.restore();
        // power meter
        rrect(g, 220, 378, 200, 12, 6, 'rgba(255,255,255,0.12)');
        const pg = g.createLinearGradient(220, 0, 420, 0);
        pg.addColorStop(0, '#22c55e');
        pg.addColorStop(0.7, '#facc15');
        pg.addColorStop(1, '#ef4444');
        rrect(g, 220, 378, 200 * pull, 12, 6, pg);
      } else if (sim.phase === 'aim' && sim.shots === 0) {
        label(g, 'Pull back from anywhere and release to shoot', 320, 384, 13, '#fef3c7', 'center', 800);
      }
      // rack status (top rail)
      label(g, `RACK ${sim.rack}`, T.left, 14, 12, '#fde68a', 'left', 900);
      for (let i = 0; i < sim.shotsLeft && i < 16; i += 1) rrect(g, T.left + 64 + i * 12, 8, 8, 12, 2, '#38bdf8');
      label(g, `${sim.remaining()} balls left`, T.right, 14, 12, '#e2e8f0', 'right', 800);
      if (sim.streak >= 2) label(g, `STREAK x${sim.streak}`, 320, 14, 12, '#4ade80', 'center', 900);
    },
  };

  return function PoolShotGame(props: GameEngineProps) {
    return <TickCanvasGame {...props} game={client} />;
  };
}
