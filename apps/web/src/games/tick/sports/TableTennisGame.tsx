import { type Art, note, sprite, vista } from '../../kit/materials';
import { path as artPath, wash as artWash } from '../../kit/scenery';
import {
  TABLE_TENNIS,
  TT_AI_Y,
  TT_BALL_R,
  TT_H,
  TT_ME_Y,
  TT_NET_Y,
  TT_PADDLE_HALF,
  TT_TABLE,
  TT_W,
  type TableTennisConfig,
  type TableTennisSim,
} from '@caseno/shared/gaming';
import type { GameEngineProps } from '../../core/types';
import type { TickClientGame } from '../client-types';
import { circle, gloss, label, rrect } from '../fx';
import { TickCanvasGame } from '../TickCanvasGame';

interface BounceFx {
  x: number;
  y: number;
  start: number;
  until: number;
}

interface Ui {
  want: { x: number; y: number };
  sent: { x: number; y: number; at: number };
  from: { x: number; y: number };
  scene: HTMLCanvasElement | null;
  trail: { x: number; y: number; h: number }[];
  bounces: BounceFx[];
}

const TB = TT_TABLE;
const clampWant = (x: number, y: number) => ({
  x: Math.max(30, Math.min(390, x)),
  y: Math.max(TT_ME_Y.min, Math.min(TT_ME_Y.max, y)),
});

function renderScene(): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  const s = 2;
  c.width = TT_W * s;
  c.height = TT_H * s;
  const g = c.getContext('2d');
  if (!g) return null;
  g.scale(s, s);

  artWash(g, TT_W, TT_H, '#221233', '#9f3559', '#4c1833');
  for (let y = 0; y < TT_H; y += 64) {
    for (const x of [9, TT_W - 9]) artPath(g, 'M-7 -19 0 -9 7 -19 7 -8 0 3 -7 -8Z', '#ff95999a', x, y);
  }
  // audience silhouettes & stadium spotlights
  g.fillStyle = 'rgba(15, 6, 10, 0.55)';
  for (let i = 0; i < 16; i += 1) {
    const ax = i * 28 + ((i * 17) % 9);
    circle(g, ax, 54, 7, 'rgba(15,6,10,0.55)');
    g.fillRect(ax - 9, 59, 18, 18);
  }
  const spot = g.createRadialGradient(210, 330, 40, 210, 330, 260);
  spot.addColorStop(0, 'rgba(255, 255, 255, 0.09)');
  spot.addColorStop(1, 'rgba(255, 255, 255, 0)');
  g.fillStyle = spot;
  g.fillRect(0, 0, TT_W, TT_H);
  // table shadow + dimensional front apron + top
  rrect(g, TB.left + 6, TB.top + 10, TB.right - TB.left, TB.bottom - TB.top + 10, 6, 'rgba(0,0,0,0.45)');
  rrect(g, TB.left, TB.bottom - 2, TB.right - TB.left, 12, 3, '#1e3a8a', '#0f172a', 1);
  const top = g.createLinearGradient(0, TB.top, 0, TB.bottom);
  top.addColorStop(0, '#1d4ed8');
  top.addColorStop(0.5, '#2563eb');
  top.addColorStop(1, '#1d4ed8');
  rrect(g, TB.left, TB.top, TB.right - TB.left, TB.bottom - TB.top, 4, top);
  g.strokeStyle = '#f8fafc';
  g.lineWidth = 3;
  g.strokeRect(TB.left + 1.5, TB.top + 1.5, TB.right - TB.left - 3, TB.bottom - TB.top - 3);
  g.lineWidth = 1.5;
  g.beginPath();
  g.moveTo(210, TB.top);
  g.lineTo(210, TB.bottom);
  g.stroke();
  // legs hint
  g.fillStyle = 'rgba(15,23,42,0.6)';
  for (const [x, y] of [
    [TB.left + 10, TB.top - 4],
    [TB.right - 18, TB.top - 4],
    [TB.left + 10, TB.bottom - 4],
    [TB.right - 18, TB.bottom - 4],
  ] as const)
    g.fillRect(x, y, 8, 8);
  return c;
}

function drawPaddle(g: CanvasRenderingContext2D, x: number, y: number, rubber: string, flip: boolean) {
  g.fillStyle = 'rgba(0,0,0,0.3)';
  g.beginPath();
  g.ellipse(x + 3, y + 5, TT_PADDLE_HALF, 11, 0, 0, Math.PI * 2);
  g.fill();

  g.save();
  g.translate(x, y);
  g.scale(1, flip ? -1 : 1);
  artPath(g, 'M-5 0H5L8 32H-8Z', '#e9ac65');
  artPath(g, 'M-2 5H2V30H-2Z', '#753124');
  g.scale(TT_PADDLE_HALF / 48, 1);
  artPath(g, 'M-48 0Q-38 -20 0 -12Q38 -20 48 0Q44 16 0 13Q-44 16 -48 0Z', '#ffc893');
  artPath(g, 'M-48 -2Q-40 -15 0 -14Q40 -15 48 -2Q43 11 0 10Q-43 11 -48 -2Z', rubber);
  artPath(g, 'M-35 -7Q0 -18 27 -7Q5 -11 -35 -7Z', '#ffffff88');
  g.restore();
}

export function create(art: Art) {
  const client: TickClientGame<TableTennisConfig, TableTennisSim, Ui> = {
    environment: art.world.src,
    cue: note('sine', [934, 700, 467], 0.055, 0.04, 4770),
    def: TABLE_TENNIS,
    backdrop: '#3f0d12',
    initUi: () => ({
      want: { x: 210, y: 600 },
      sent: { x: 210, y: 600, at: -1e9 },
      from: { x: 210, y: 600 },
      scene: renderScene(),
      trail: [],
      bounces: [],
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
      if (dx || dy) ui.want = clampWant(sim.me.x + dx * 40, sim.me.y + dy * 20);
      // Log a new paddle target only on a real change, at most every 80 ms (≤ 13 inputs/s).
      const moved = Math.abs(ui.want.x - ui.sent.x) + Math.abs(ui.want.y - ui.sent.y);
      if (moved < 8 || sim.elapsedMs - ui.sent.at < 80) return null;
      ui.sent = { x: ui.want.x, y: ui.want.y, at: sim.elapsedMs };
      return [1, Math.round(ui.want.x), Math.round(ui.want.y)];
    },
    captureKeys: ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '],
    hud: (sim) => [
      { label: 'Game', value: `${sim.myPoints}-${sim.aiPoints}`, tone: 'accent' },
      { label: 'Won', value: sim.gamesWon, tone: 'good' },
      { label: 'Rally', value: sim.rally },
    ],
    onFx: (fx, api, sim, ui) => {
      switch (fx.kind) {
        case 'hit':
          ui.from = { x: fx.x ?? sim.ball.x, y: fx.y ?? sim.ball.y };
          api.gameSfx?.('paddlePing', {
            pan: ((fx.x ?? 210) / 420) * 2 - 1,
            pitchShift: fx.text === 'SMASH' ? 1.2 : 1,
          });
          if (fx.text === 'SMASH') {
            api.pop(fx.x ?? 210, (fx.y ?? 600) - 30, 'SMASH!', '#fde047', 16);
            api.burst(fx.x ?? 210, fx.y ?? 600, '#fde047', 8, 120);
          }
          break;
        case 'aiHit':
          ui.from = { x: fx.x ?? sim.ball.x, y: fx.y ?? TT_AI_Y };
          api.gameSfx?.('paddlePing', { pan: ((fx.x ?? 210) / 420) * 2 - 1, pitchShift: 0.9 });
          break;
        case 'bounce': {
          const bNow = performance.now();
          ui.bounces.push({ x: fx.x ?? 210, y: fx.y ?? 330, start: bNow, until: bNow + 300 });
          api.gameSfx?.('tablePong', { pan: ((fx.x ?? 210) / 420) * 2 - 1 });
          api.burst(fx.x ?? 210, fx.y ?? 330, 'rgba(255,255,255,0.8)', 3, 40);
          break;
        }
        case 'out':
          api.gameSfx?.('pointLost');
          api.pop(fx.x ?? 210, fx.y ?? 330, 'OUT', '#fca5a5', 16);
          break;
        case 'point':
          if (fx.x === 1) {
            api.gameSfx?.('rallyPoint');
            api.pop(210, 470, `POINT! ${sim.myPoints}-${sim.aiPoints}`, '#4ade80', 22);
          } else {
            api.gameSfx?.('pointLost');
            api.pop(210, 200, `AI POINT ${sim.myPoints}-${sim.aiPoints}`, '#fca5a5', 20);
          }
          break;
        case 'gameWon':
          api.sfx('win');
          api.shake(6);
          api.burst(210, 330, '#fde047', 34, 250);
          api.pop(210, 330, `GAME! ${fx.x}-${fx.y} +150`, '#fde047', 26);
          break;
        case 'gameLost':
          api.sfx('lose');
          api.pop(210, 330, `AI takes the game ${fx.y}-${fx.x}`, '#fca5a5', 20);
          break;
        default:
          break;
      }
    },
    draw: (g, sim, ui, t, _cfg, still, low) => {
      const seconds = still ? 0 : sim.elapsedMs / 1000;
      vista(
        { ...art, g, time: seconds, width: client.def.meta.width, height: client.def.meta.height, low, still },
        '#01234544',
        '#030819bb',
      );
      if (!ui.scene) ui.scene = renderScene();
      g.globalAlpha = 0.81;
      if (ui.scene) g.drawImage(ui.scene, 0, 0, TT_W, TT_H);
      g.globalAlpha = 1;
      const b = sim.ball;
      // bounce target marker for incoming balls
      if (sim.phase === 'rally' && !sim.bounced) {
        const pulse = 0.4 + 0.3 * Math.sin(t / 90);
        circle(g, sim.land.x, sim.land.y, 9, undefined, `rgba(255,255,255,${pulse * 0.6})`, 1.5);
      }
      // table bounce ripples
      for (let i = ui.bounces.length - 1; i >= 0; i -= 1) {
        const bn = ui.bounces[i]!;
        if (t >= bn.until) {
          ui.bounces.splice(i, 1);
          continue;
        }
        const bt = (t - bn.start) / (bn.until - bn.start);
        circle(g, bn.x, bn.y, 4 + bt * 16, undefined, `rgba(255,255,255,${(1 - bt) * 0.75})`, 1.8);
      }
      // ball height (cosmetic arc between hit, bounce and the far paddle line)
      let h = 0;
      if (sim.phase === 'rally') {
        if (!sim.bounced) {
          const total = Math.abs(sim.land.y - ui.from.y) || 1;
          const k = Math.min(1, Math.abs(b.y - ui.from.y) / total);
          h = Math.sin(k * Math.PI) * 34;
        } else {
          const lineY = sim.dir === 1 ? sim.me.y : TT_AI_Y;
          const total = Math.abs(lineY - sim.land.y) || 1;
          const k = Math.min(1, Math.abs(b.y - sim.land.y) / total);
          h = Math.sin(Math.min(1, k * 0.9) * Math.PI * 0.75) * 22;
        }
      }
      if (sim.phase === 'rally') {
        ui.trail.push({ x: b.x, y: b.y, h });
        if (ui.trail.length > 7) ui.trail.shift();
        ui.trail.forEach((pt, idx) => {
          circle(
            g,
            pt.x,
            pt.y - pt.h,
            TT_BALL_R * (0.35 + (idx / ui.trail.length) * 0.45),
            `rgba(253, 186, 116, ${(idx / ui.trail.length) * 0.25})`,
          );
        });
      } else if (ui.trail.length) ui.trail = [];
      drawPaddle(g, sim.ai.x, TT_AI_Y, '#111827', true);
      // shadow, net (drawn between depth layers), ball
      g.fillStyle = 'rgba(0,0,0,0.35)';
      g.beginPath();
      g.ellipse(b.x + h * 0.25, b.y + h * 0.35, TT_BALL_R, TT_BALL_R * 0.7, 0, 0, Math.PI * 2);
      g.fill();
      const ballAboveNet = b.y < TT_NET_Y;
      if (ballAboveNet)
        circle(g, b.x, b.y - h, TT_BALL_R, gloss(g, b.x, b.y - h, TT_BALL_R, '#fff7ed', '#fb923c'));
      g.fillStyle = 'rgba(15,23,42,0.35)';
      g.fillRect(TB.left - 10, TT_NET_Y + 2, TB.right - TB.left + 20, 6);
      rrect(g, TB.left - 12, TT_NET_Y - 4, TB.right - TB.left + 24, 8, 2, 'rgba(241,245,249,0.85)', '#94a3b8', 1);
      rrect(g, TB.left - 14, TT_NET_Y - 6, 6, 12, 1, '#334155');
      rrect(g, TB.right + 8, TT_NET_Y - 6, 6, 12, 1, '#334155');
      g.strokeStyle = 'rgba(15,23,42,0.35)';
      g.lineWidth = 1;
      for (let x = TB.left - 10; x < TB.right + 12; x += 6) {
        g.beginPath();
        g.moveTo(x, TT_NET_Y - 4);
        g.lineTo(x, TT_NET_Y + 4);
        g.stroke();
      }
      if (!ballAboveNet)
        circle(g, b.x, b.y - h, TT_BALL_R, gloss(g, b.x, b.y - h, TT_BALL_R, '#fff7ed', '#fb923c'));
      g.drawImage(art.hero, sim.me.x - 1.7 * TT_PADDLE_HALF, sim.me.y - 24, 3.4 * TT_PADDLE_HALF, 71);
      circle(g, ui.want.x, ui.want.y, 5, undefined, 'rgba(255,255,255,0.35)', 1.2);

      // scoreboard
      rrect(g, 8, 6, TT_W - 16, 36, 10, 'rgba(15,23,42,0.8)', 'rgba(255,255,255,0.2)');
      label(g, `YOU ${sim.myPoints}`, 22, 24, 16, '#f87171', 'left', 900);
      label(g, `${sim.aiPoints} AI`, TT_W - 22, 24, 16, '#cbd5e1', 'right', 900);
      label(
        g,
        `GAMES ${sim.gamesWon}-${sim.gamesLost} · to ${sim.pointsPerGame}`,
        210,
        24,
        11,
        '#e2e8f0',
        'center',
        800,
      );
      if (sim.phase === 'serve') {
        label(
          g,
          sim.serverIsMe ? 'YOUR SERVE' : 'AI SERVES',
          210,
          sim.serverIsMe ? 470 : 200,
          16,
          '#fef3c7',
          'center',
          900,
        );
        if (sim.elapsedMs < 3000)
          label(
            g,
            'Drag your paddle · hit with the edge to angle',
            210,
            625,
            12,
            'rgba(255,255,255,0.8)',
            'center',
            700,
          );
      }
    },
  };

  return function TableTennisGame(props: GameEngineProps) {
    return <TickCanvasGame {...props} game={client} />;
  };
}
