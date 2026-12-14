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

interface Ui {
  want: { x: number; y: number };
  sent: { x: number; y: number; at: number };
  trail: { x: number; y: number }[];
  table: HTMLCanvasElement | null;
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
  g.fillStyle = '#070b18';
  g.fillRect(0, 0, HOCKEY_W, HOCKEY_H);
  // rails
  rrect(g, T.left - 14, T.top - 14, T.right - T.left + 28, T.bottom - T.top + 28, 26, '#1e293b', '#38bdf8', 2);
  const surf = g.createLinearGradient(0, T.top, 0, T.bottom);
  surf.addColorStop(0, '#dbeafe');
  surf.addColorStop(0.5, '#f0f9ff');
  surf.addColorStop(1, '#dbeafe');
  rrect(g, T.left, T.top, T.right - T.left, T.bottom - T.top, 16, surf);
  // air holes
  g.fillStyle = 'rgba(100,116,139,0.25)';
  for (let y = T.top + 14; y < T.bottom; y += 18) for (let x = T.left + 14; x < T.right; x += 18) g.fillRect(x, y, 1.6, 1.6);
  // markings
  g.strokeStyle = 'rgba(239,68,68,0.7)';
  g.lineWidth = 3;
  g.beginPath();
  g.moveTo(T.left, HOCKEY_MID);
  g.lineTo(T.right, HOCKEY_MID);
  g.stroke();
  circle(g, 210, HOCKEY_MID, 54, undefined, 'rgba(239,68,68,0.6)', 3);
  circle(g, 210, HOCKEY_MID, 6, 'rgba(239,68,68,0.7)');
  g.strokeStyle = 'rgba(37,99,235,0.6)';
  for (const [y, a0, a1] of [[T.top, 0, Math.PI], [T.bottom, Math.PI, Math.PI * 2]] as const) {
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
  circle(g, x, y, HOCKEY_MALLET_R, gloss(g, x, y, HOCKEY_MALLET_R, light, dark));
  circle(g, x, y, HOCKEY_MALLET_R * 0.62, undefined, 'rgba(255,255,255,0.35)', 2);
  circle(g, x, y, HOCKEY_MALLET_R * 0.42, gloss(g, x, y, HOCKEY_MALLET_R * 0.42, light, dark));
}

const client: TickClientGame<AirHockeyConfig, AirHockeySim, Ui> = {
  def: AIR_HOCKEY,
  backdrop: '#070b18',
  initUi: () => ({ want: { x: 210, y: 560 }, sent: { x: 210, y: 560, at: -1e9 }, trail: [], table: renderTable() }),
  pointerDown: (_s, p, ui) => {
    ui.want = clampWant(p.x, p.y);
    return null;
  },
  pointerMove: (_s, p, ui) => {
    ui.want = clampWant(p.x, p.y);
    return null;
  },
  tick: (sim, ui, keys) => {
    const dx = (keys.has('ArrowRight') || keys.has('d') ? 1 : 0) - (keys.has('ArrowLeft') || keys.has('a') ? 1 : 0);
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
    switch (fx.kind) {
      case 'hit':
        api.sfx((fx.v ?? 0) > 700 ? 'shoot' : 'hit');
        api.burst(x, y, '#38bdf8', (fx.v ?? 0) > 700 ? 10 : 4, 120);
        break;
      case 'wall':
        api.sfx('bounce');
        break;
      case 'goal':
        api.sfx('great');
        api.shake(7);
        api.burst(x, y + 10, '#22c55e', 30, 240);
        api.pop(210, 200, `GOAL! +${fx.v}`, '#4ade80', 28);
        ui.trail = [];
        break;
      case 'conceded':
        api.sfx('bad');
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
  draw: (g, sim, ui) => {
    if (!ui.table) ui.table = renderTable();
    if (ui.table) g.drawImage(ui.table, 0, 0, HOCKEY_W, HOCKEY_H);
    // score watermark
    label(g, String(sim.aiGoals), 210, HOCKEY_MID - 90, 64, 'rgba(217,70,239,0.16)', 'center', 900);
    label(g, String(sim.myGoals), 210, HOCKEY_MID + 90, 64, 'rgba(14,165,233,0.18)', 'center', 900);
    // puck trail
    const p = sim.puck;
    ui.trail.push({ x: p.x, y: p.y });
    if (ui.trail.length > 10) ui.trail.shift();
    const sp = Math.sqrt(p.vx * p.vx + p.vy * p.vy);
    if (sp > 300) {
      ui.trail.forEach((q, i) => circle(g, q.x, q.y, HOCKEY_PUCK_R * (0.4 + (i / ui.trail.length) * 0.5), `rgba(56,189,248,${(i / ui.trail.length) * 0.25})`));
    }
    // mallets + puck
    drawMallet(g, sim.ai.x, sim.ai.y, '#f0abfc', '#86198f');
    drawMallet(g, sim.me.x, sim.me.y, '#7dd3fc', '#075985');
    g.fillStyle = 'rgba(15,23,42,0.3)';
    g.beginPath();
    g.ellipse(p.x + 2, p.y + 4, HOCKEY_PUCK_R, HOCKEY_PUCK_R * 0.85, 0, 0, Math.PI * 2);
    g.fill();
    circle(g, p.x, p.y, HOCKEY_PUCK_R, gloss(g, p.x, p.y, HOCKEY_PUCK_R, '#475569', '#0f172a'));
    circle(g, p.x, p.y, HOCKEY_PUCK_R - 3, undefined, sp > 700 ? '#fde047' : '#38bdf8', 2);
    // target ghost for the player's mallet
    circle(g, ui.want.x, ui.want.y, 6, undefined, 'rgba(14,165,233,0.45)', 1.5);
    if (sim.phase === 'goal') {
      rrect(g, 110, HOCKEY_MID - 26, 200, 52, 14, 'rgba(2,6,23,0.8)', '#38bdf8', 2);
      label(g, `${sim.myGoals}  :  ${sim.aiGoals}`, 210, HOCKEY_MID, 26, '#f8fafc', 'center', 900);
    } else if (sim.elapsedMs < 2500 && sim.myGoals + sim.aiGoals === 0) {
      label(g, 'Drag your mallet · score in the top slot', 210, HOCKEY_MID + 140, 13, 'rgba(15,23,42,0.7)', 'center', 800);
    }
  },
};

export default function AirHockeyGame(props: GameEngineProps) {
  return <TickCanvasGame {...props} game={client} />;
}
