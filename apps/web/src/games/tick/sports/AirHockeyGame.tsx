import { type Art, note, sprite, vista } from '../../kit/materials';
import { path as artPath, wash as artWash, moon as artMoon } from '../../kit/scenery';
import {
  AIR_HOCKEY,
  HOCKEY_GOAL_HALF,
  HOCKEY_H,
  HOCKEY_MALLET_R,
  HOCKEY_MID,
  HOCKEY_PUCK_R,
  HOCKEY_T,
  HOCKEY_W,
  type AirHockeyConfig,
  type AirHockeySim,
} from '@caseno/shared/gaming';
import type { GameEngineProps } from '../../core/types';
import type { TickClientGame } from '../client-types';
import { circle, gloss, label, rrect } from '../fx';
import { TickCanvasGame } from '../TickCanvasGame';

interface Impact {
  x: number;
  y: number;
  start: number;
  until: number;
  color: string;
}

interface Ui {
  want: { x: number; y: number };
  sent: { x: number; y: number; at: number };
  trail: { x: number; y: number }[];
  table: HTMLCanvasElement | null;
  impacts: Impact[];
}

const T = HOCKEY_T;
const clampWant = (x: number, y: number) => ({
  x: Math.max(T.left + HOCKEY_MALLET_R, Math.min(T.right - HOCKEY_MALLET_R, x)),
  y: Math.max(HOCKEY_MID + HOCKEY_MALLET_R, Math.min(T.bottom - HOCKEY_MALLET_R, y)),
});

function renderTable(): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  const s = 2;
  c.width = HOCKEY_W * s;
  c.height = HOCKEY_H * s;
  const g = c.getContext('2d');
  if (!g) return null;
  g.scale(s, s);

  artWash(g, HOCKEY_W, HOCKEY_H, '#54133b', '#0a1020', '#075466');
  for (let i = 0; i < 42; i++) {
    for (const x of [0, HOCKEY_W - 14]) {
      artPath(g, 'M0 0 14 6V12L0 6Z', i < 21 ? '#ff6a99' : '#61ffff', x, i * 17);
    }
  }
  // rails with cyan/magenta neon trim
  rrect(g, T.left - 14, T.top - 14, T.right - T.left + 28, T.bottom - T.top + 28, 26, '#131b2e', '#38bdf8', 2.2);
  const surf = g.createLinearGradient(0, T.top, 0, T.bottom);
  surf.addColorStop(0, '#0c162e');
  surf.addColorStop(0.5, '#132242');
  surf.addColorStop(1, '#0c162e');
  rrect(g, T.left, T.top, T.right - T.left, T.bottom - T.top, 16, surf, 'rgba(232,121,249,0.45)', 1.5);
  // air holes
  g.fillStyle = 'rgba(148,163,184,0.16)';
  for (let y = T.top + 14; y < T.bottom; y += 18)
    for (let x = T.left + 14; x < T.right; x += 18) g.fillRect(x, y, 1.6, 1.6);
  // center & goal markings
  g.strokeStyle = 'rgba(232,121,249,0.55)';
  g.lineWidth = 2.5;
  g.beginPath();
  g.moveTo(T.left, HOCKEY_MID);
  g.lineTo(T.right, HOCKEY_MID);
  g.stroke();
  circle(g, 210, HOCKEY_MID, 54, undefined, 'rgba(56,189,248,0.55)', 2.5);
  circle(g, 210, HOCKEY_MID, 6, 'rgba(56,189,248,0.75)');
  for (const [y, a0, a1, col] of [
    [T.top, 0, Math.PI, 'rgba(232,121,249,0.65)'],
    [T.bottom, Math.PI, Math.PI * 2, 'rgba(56,189,248,0.65)'],
  ] as const) {
    g.strokeStyle = col;
    g.beginPath();
    g.arc(210, y, HOCKEY_GOAL_HALF + 14, a0, a1);
    g.stroke();
  }
  // goal slots
  for (const y of [T.top - 14, T.bottom]) {
    rrect(g, 210 - HOCKEY_GOAL_HALF, y, HOCKEY_GOAL_HALF * 2, 14, 4, '#020617');
  }
  return c;
}

function drawMallet(g: CanvasRenderingContext2D, x: number, y: number, light: string, dark: string) {
  g.fillStyle = 'rgba(15,23,42,0.25)';
  g.beginPath();
  g.ellipse(x + 3, y + 5, HOCKEY_MALLET_R, HOCKEY_MALLET_R * 0.9, 0, 0, Math.PI * 2);
  g.fill();

  const r = HOCKEY_MALLET_R;
  circle(g, x, y, r, dark, light, 2);
  g.save();
  g.translate(x, y);
  for (let j = 0; j < 8; j++) {
    g.rotate(Math.PI / 4);
    artPath(g, 'M-3 -17 -1 -23 4 -22 2 -17Z', light, 0, 0, r / 25);
  }
  artMoon(g, -1, -2, r * 0.59, light, dark);
  g.restore();
}

export function create(art: Art) {
  const client: TickClientGame<AirHockeyConfig, AirHockeySim, Ui> = {
    environment: art.world.src,
    cue: note('sine', [495, 742, 990], 0.068, 0.035, 4300),
    def: AIR_HOCKEY,
    backdrop: '#070b18',
    initUi: () => ({
      want: { x: 210, y: 560 },
      sent: { x: 210, y: 560, at: -1e9 },
      trail: [],
      table: renderTable(),
      impacts: [],
    }),
    pointerDown: (_s, p, ui) => {
      ui.want = clampWant(p.x, p.y);
      return null;
    },
    pointerMove: (_s, p, ui) => {
      ui.want = clampWant(p.x, p.y);
      return null;
    },
    tick: (sim, ui, keys) => {
      const dx =
        (keys.has('ArrowRight') || keys.has('d') ? 1 : 0) - (keys.has('ArrowLeft') || keys.has('a') ? 1 : 0);
      const dy = (keys.has('ArrowDown') || keys.has('s') ? 1 : 0) - (keys.has('ArrowUp') || keys.has('w') ? 1 : 0);
      if (dx || dy) ui.want = clampWant(sim.me.x + dx * 40, sim.me.y + dy * 40);
      // Log a new mallet target only on a real change, at most every 80 ms (≤ 13 inputs/s).
      const moved = Math.abs(ui.want.x - ui.sent.x) + Math.abs(ui.want.y - ui.sent.y);
      if (moved < 8 || sim.elapsedMs - ui.sent.at < 80) return null;
      ui.sent = { x: ui.want.x, y: ui.want.y, at: sim.elapsedMs };
      return [1, Math.round(ui.want.x), Math.round(ui.want.y)];
    },
    captureKeys: ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '],
    hud: (sim) => [
      { label: 'You', value: sim.myGoals, tone: 'good' },
      { label: 'AI', value: sim.aiGoals, tone: 'bad' },
      { label: 'To win', value: sim.goalsToWin },
    ],
    onFx: (fx, api, _sim, ui) => {
      const x = fx.x ?? 210;
      const y = fx.y ?? 330;
      const pan = (x / 420) * 2 - 1;
      switch (fx.kind) {
        case 'hit': {
          const iNow = performance.now();
          ui.impacts.push({ x, y, start: iNow, until: iNow + 300, color: '#38bdf8' });
          api.gameSfx?.('puckHit', { pan, pitchShift: (fx.v ?? 0) > 700 ? 1.15 : 1 });
          api.burst(x, y, '#38bdf8', (fx.v ?? 0) > 700 ? 10 : 4, 120);
          break;
        }
        case 'wall': {
          const iNow = performance.now();
          ui.impacts.push({ x, y, start: iNow, until: iNow + 260, color: '#e879f9' });
          api.gameSfx?.('railClick', { pan });
          break;
        }
        case 'goal':
          api.gameSfx?.('goalHorn');
          api.shake(7);
          api.burst(x, y + 10, '#22c55e', 30, 240);
          api.pop(210, 200, `GOAL! +${fx.v}`, '#4ade80', 28);
          ui.trail = [];
          break;
        case 'conceded':
          api.gameSfx?.('goalConcede');
          api.shake(4);
          api.burst(x, y - 10, '#ef4444', 20, 200);
          api.pop(210, 460, 'AI SCORES', '#f87171', 24);
          ui.trail = [];
          break;
        case 'win':
          api.sfx('win');
          api.pop(210, 300, 'YOU WIN THE MATCH!', '#fde047', 26);
          break;
        case 'lost':
          api.sfx('lose');
          break;
        case 'serve':
          api.sfx('tick');
          ui.trail = [];
          break;
        case 'reset':
          api.pop(210, y - 30, 'Puck reset', '#94a3b8', 14);
          ui.trail = [];
          break;
        default:
          break;
      }
    },
    draw: (g, sim, ui, t, _cfg, still, low) => {
      const seconds = still ? 0 : sim.elapsedMs / 1000;
      vista(
        { ...art, g, time: seconds, width: client.def.meta.width, height: client.def.meta.height, low, still },
        '#102c5488',
        '#031024dd',
      );
      if (!ui.table) ui.table = renderTable();
      g.globalAlpha = 0.81;
      if (ui.table) g.drawImage(ui.table, 0, 0, HOCKEY_W, HOCKEY_H);
      g.globalAlpha = 1;
      // Subtle animated LED rail strips.
      const ledAlpha = 0.35 + 0.25 * Math.sin(t / 280);
      g.fillStyle = `rgba(56, 189, 248, ${ledAlpha})`;
      g.fillRect(T.left - 8, T.top + 30, 3, HOCKEY_H - T.top * 2 - 60);
      g.fillStyle = `rgba(232, 121, 249, ${ledAlpha})`;
      g.fillRect(T.right + 5, T.top + 30, 3, HOCKEY_H - T.top * 2 - 60);
      // score watermark
      label(g, String(sim.aiGoals), 210, HOCKEY_MID - 90, 64, 'rgba(217,70,239,0.22)', 'center', 900);
      label(g, String(sim.myGoals), 210, HOCKEY_MID + 90, 64, 'rgba(56,189,248,0.24)', 'center', 900);
      // collision shockwave rings
      for (let i = ui.impacts.length - 1; i >= 0; i -= 1) {
        const imp = ui.impacts[i]!;
        if (t >= imp.until) {
          ui.impacts.splice(i, 1);
          continue;
        }
        const rt = (t - imp.start) / (imp.until - imp.start);
        circle(g, imp.x, imp.y, 8 + rt * 26, undefined, imp.color, 2 * (1 - rt));
      }
      // puck trail
      const p = sim.puck;
      ui.trail.push({ x: p.x, y: p.y });
      if (ui.trail.length > 10) ui.trail.shift();
      const sp = Math.sqrt(p.vx * p.vx + p.vy * p.vy);
      if (sp > 300) {
        ui.trail.forEach((q, i) =>
          circle(
            g,
            q.x,
            q.y,
            HOCKEY_PUCK_R * (0.4 + (i / ui.trail.length) * 0.5),
            `rgba(56,189,248,${(i / ui.trail.length) * 0.25})`,
          ),
        );
      }
      // mallets + puck
      drawMallet(g, sim.ai.x, sim.ai.y, '#f0abfc', '#86198f');
      g.drawImage(
        art.hero,
        sim.me.x - HOCKEY_MALLET_R * 1.15,
        sim.me.y - HOCKEY_MALLET_R * 1.6,
        HOCKEY_MALLET_R * 2.3,
        HOCKEY_MALLET_R * 3.05,
      );
      g.fillStyle = 'rgba(15,23,42,0.3)';
      g.beginPath();
      g.ellipse(p.x + 2, p.y + 4, HOCKEY_PUCK_R, HOCKEY_PUCK_R * 0.85, 0, 0, Math.PI * 2);
      g.fill();
      g.drawImage(
        art.prop,
        p.x - HOCKEY_PUCK_R * 1.15,
        p.y - HOCKEY_PUCK_R * 1.59,
        HOCKEY_PUCK_R * 2.3,
        HOCKEY_PUCK_R * 3.18,
      );
      // target ghost for the player's mallet
      circle(g, ui.want.x, ui.want.y, 6, undefined, 'rgba(56,189,248,0.55)', 1.5);
      if (sim.phase === 'goal') {
        rrect(g, 110, HOCKEY_MID - 26, 200, 52, 14, 'rgba(2,6,23,0.8)', '#38bdf8', 2);
        label(g, `${sim.myGoals}  :  ${sim.aiGoals}`, 210, HOCKEY_MID, 26, '#f8fafc', 'center', 900);
      } else if (sim.elapsedMs < 2500 && sim.myGoals + sim.aiGoals === 0) {
        label(
          g,
          'Drag your mallet · score in the top slot',
          210,
          HOCKEY_MID + 140,
          13,
          'rgba(226,232,240,0.8)',
          'center',
          800,
        );
      }
    },
  };

  return function AirHockeyGame(props: GameEngineProps) {
    return <TickCanvasGame {...props} game={client} />;
  };
}
