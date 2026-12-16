import {
  SNAKE_RUSH,
  SNAKE_RUSH_CELL,
  SNAKE_RUSH_COLS,
  SNAKE_RUSH_ROWS,
  type SnakeRushConfig,
  type SnakeRushSim,
} from '@caseno/shared/gaming';
import type { GameEngineProps } from '../../core/types';
import type { TickClientGame, TickEmit, TickHudChip } from '../client-types';
import { circle, gloss, label, rrect, vgrad } from '../fx';
import { TickCanvasGame } from '../TickCanvasGame';

const C = SNAKE_RUSH_CELL;
const W = SNAKE_RUSH_COLS * C;
const H = SNAKE_RUSH_ROWS * C;

interface Mote {
  x: number;
  y: number;
  r: number;
  speed: number;
  hue: number;
}

interface Ui {
  start: { x: number; y: number } | null;
  swiped: boolean;
  banner: { text: string; at: number } | null;
  motes: Mote[];
  deadAt: number;
  eatAt: number;
}

const KEY_DIR: Record<string, number> = {
  ArrowUp: 0, w: 0, W: 0,
  ArrowRight: 1, d: 1, D: 1,
  ArrowDown: 2, s: 2, S: 2,
  ArrowLeft: 3, a: 3, A: 3,
};

/** Mirrors the sim's turn rules so only meaningful turns are logged. */
function turn(sim: SnakeRushSim, d: number): TickEmit {
  if (sim.over || sim.queue.length >= 2 || !sim.meter.room(sim.elapsedMs)) return null;
  const last = sim.plannedDir();
  if (d === last || (d + 2) % 4 === last) return null;
  return [d];
}

const cx = (x: number) => x * C + C / 2;
const cy = (y: number) => y * C + C / 2;

let jungleCache: HTMLCanvasElement | null = null;

function getJungleFloor(): HTMLCanvasElement {
  if (jungleCache) return jungleCache;
  const c = document.createElement('canvas');
  c.width = W * 2;
  c.height = H * 2;
  const g = c.getContext('2d');
  if (!g) return c;
  g.scale(2, 2);

  vgrad(g, W, H, '#0f291e', '#091b14');

  // Lush mossy checkerboard grass tiles.
  for (let y = 0; y < SNAKE_RUSH_ROWS; y += 1) {
    for (let x = 0; x < SNAKE_RUSH_COLS; x += 1) {
      g.fillStyle = (x + y) % 2 === 0 ? 'rgba(52, 211, 153, 0.06)' : 'rgba(6, 20, 14, 0.24)';
      g.fillRect(x * C, y * C, C, C);
      // Subtle grass tufts on deterministic cells.
      if (((x * 17 + y * 31) % 11) === 0) {
        const gx = x * C + 8;
        const gy = y * C + C - 5;
        g.strokeStyle = 'rgba(74, 222, 128, 0.2)';
        g.lineWidth = 1.2;
        g.beginPath();
        g.moveTo(gx, gy);
        g.lineTo(gx - 2, gy - 5);
        g.moveTo(gx + 3, gy);
        g.lineTo(gx + 5, gy - 6);
        g.stroke();
      }
      // Tiny jungle blossoms on sparse cells.
      if (((x * 23 + y * 13) % 29) === 0) {
        const fx = x * C + C * 0.72;
        const fy = y * C + C * 0.35;
        circle(g, fx, fy, 2.5, 'rgba(251, 191, 36, 0.35)');
        circle(g, fx, fy, 1, 'rgba(254, 240, 138, 0.55)');
      }
    }
  }

  // Decorative corner fern leaves.
  g.fillStyle = 'rgba(22, 101, 52, 0.45)';
  for (const [lx, ly, ang] of [
    [14, 14, 0.6], [W - 14, 14, 2.5], [14, H - 14, -0.6], [W - 14, H - 14, -2.5],
  ] as const) {
    g.save();
    g.translate(lx, ly);
    g.rotate(ang);
    g.beginPath();
    g.ellipse(0, 0, 22, 7, 0, 0, Math.PI * 2);
    g.fill();
    g.restore();
  }

  rrect(g, 1.5, 1.5, W - 3, H - 3, 10, undefined, 'rgba(74, 222, 128, 0.5)', 3);
  jungleCache = c;
  return c;
}

function drawBackground(g: CanvasRenderingContext2D, ui: Ui, now: number): void {
  g.drawImage(getJungleFloor(), 0, 0, W, H);
  // Warm sunlit canopy firefly motes.
  for (const m of ui.motes) {
    const y = (m.y - now * m.speed * 0.001 + H * 4) % (H + 40) - 20;
    const grd = g.createRadialGradient(m.x, y, 0, m.x, y, m.r * 0.6);
    grd.addColorStop(0, `hsla(${m.hue},85%,62%,0.12)`);
    grd.addColorStop(1, `hsla(${m.hue},85%,62%,0)`);
    g.fillStyle = grd;
    g.fillRect(m.x - m.r, y - m.r, m.r * 2, m.r * 2);
  }
}

function drawRock(g: CanvasRenderingContext2D, x: number, y: number): void {
  const px = x * C;
  const py = y * C;
  rrect(g, px + 2.5, py + 3.5, C - 3, C - 3, 5, 'rgba(0,0,0,0.4)');
  const grd = g.createLinearGradient(px, py, px + C, py + C);
  grd.addColorStop(0, '#78716c');
  grd.addColorStop(1, '#44403c');
  rrect(g, px + 1.5, py + 1.5, C - 3, C - 3, 5, grd, 'rgba(214,211,209,0.45)', 1.2);
  // Moss cap on top edge.
  rrect(g, px + 3, py + 2, C - 6, 5, 2.5, '#22c55e');
  g.fillStyle = 'rgba(255,255,255,0.22)';
  g.beginPath();
  g.moveTo(px + 5, py + 8);
  g.lineTo(px + 10, py + 7);
  g.lineTo(px + 6, py + 12);
  g.closePath();
  g.fill();
}

function drawFruit(g: CanvasRenderingContext2D, x: number, y: number, now: number): void {
  const px = cx(x);
  const py = cy(y);
  const r = 7.5 + Math.sin(now / 160) * 0.8;
  g.save();
  g.shadowColor = '#fb7185';
  g.shadowBlur = 16;
  circle(g, px, py + 1, r, gloss(g, px, py + 1, r, '#fecdd3', '#e11d48'));
  g.restore();
  g.fillStyle = '#4ade80';
  g.beginPath();
  g.ellipse(px + 3, py - r + 1, 4, 2, -0.5, 0, Math.PI * 2);
  g.fill();
}

function drawStar(g: CanvasRenderingContext2D, x: number, y: number, r: number, spin: number): void {
  g.beginPath();
  for (let i = 0; i < 10; i += 1) {
    const a = spin + (i * Math.PI) / 5 - Math.PI / 2;
    const rr = i % 2 === 0 ? r : r * 0.45;
    const px = x + Math.cos(a) * rr;
    const py = y + Math.sin(a) * rr;
    if (i === 0) g.moveTo(px, py);
    else g.lineTo(px, py);
  }
  g.closePath();
}

function drawGold(g: CanvasRenderingContext2D, sim: SnakeRushSim, cfg: SnakeRushConfig, now: number): void {
  const gold = sim.gold;
  if (!gold) return;
  const px = cx(gold.x);
  const py = cy(gold.y);
  const life = cfg.goldenLifeSeconds * 1000;
  const left = Math.max(0, gold.expiresMs - sim.elapsedMs) / life;
  const blink = left < 0.3 && Math.floor(now / 110) % 2 === 0;
  g.save();
  g.globalAlpha = blink ? 0.45 : 1;
  g.shadowColor = '#facc15';
  g.shadowBlur = 22;
  drawStar(g, px, py, 10 + Math.sin(now / 120) * 1.2, now / 900);
  g.fillStyle = gloss(g, px, py, 10, '#fef9c3', '#f59e0b');
  g.fill();
  g.restore();
  g.beginPath();
  g.arc(px, py, 14, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * left);
  g.strokeStyle = 'rgba(250,204,21,0.85)';
  g.lineWidth = 2;
  g.stroke();
}

function drawSnake(g: CanvasRenderingContext2D, sim: SnakeRushSim, ui: Ui, now: number): void {
  const n = sim.body.length;
  let t = 1;
  if (!sim.over) t = Math.min(1, sim.moveAcc / sim.stepMs);
  const pts: { x: number; y: number }[] = [];
  for (let i = 0; i < n; i += 1) {
    const a = sim.prevBody[i] ?? sim.body[i]!;
    const b = sim.body[i]!;
    pts.push({ x: cx(a.x + (b.x - a.x) * t), y: cy(a.y + (b.y - a.y) * t) });
  }
  const dead = sim.dead;
  const flash = dead && Math.floor((now - ui.deadAt) / 120) % 2 === 0;
  const eatT = Math.max(0, 1 - (now - ui.eatAt) / 340);
  g.save();
  g.lineCap = 'round';
  g.lineJoin = 'round';
  // Soft ground contact shadow.
  g.strokeStyle = 'rgba(0,0,0,0.34)';
  g.lineWidth = 17;
  g.beginPath();
  pts.forEach((p, i) => (i === 0 ? g.moveTo(p.x + 2, p.y + 4) : g.lineTo(p.x + 2, p.y + 4)));
  g.stroke();

  // Outer silhouette pass.
  g.shadowColor = dead ? '#f43f5e' : '#10b981';
  g.shadowBlur = 12;
  g.strokeStyle = dead ? '#9f1239' : '#065f46';
  g.lineWidth = 17 + eatT * 3;
  g.beginPath();
  pts.forEach((p, i) => (i === 0 ? g.moveTo(p.x, p.y) : g.lineTo(p.x, p.y)));
  g.stroke();
  g.shadowBlur = 0;
  // Body gradient, tail to head.
  for (let i = n - 1; i > 0; i -= 1) {
    const k = i / Math.max(1, n - 1);
    const hue = dead ? (flash ? 350 : 0) : 148 - k * 34 + Math.sin(now / 400 + i * 0.5) * 6;
    g.strokeStyle = `hsl(${hue}, 82%, ${54 - k * 16}%)`;
    const bulge = i <= 2 && eatT > 0 ? eatT * 3.5 : 0;
    g.lineWidth = 15 - k * 5 + bulge;
    g.beginPath();
    g.moveTo(pts[i]!.x, pts[i]!.y);
    g.lineTo(pts[i - 1]!.x, pts[i - 1]!.y);
    g.stroke();
    // Subtle scale dot along body segments.
    if (i % 2 === 1 && !dead) {
      circle(g, pts[i]!.x, pts[i]!.y, 2.2, 'rgba(253, 224, 71, 0.35)');
    }
  }
  // sheen stripe
  g.strokeStyle = 'rgba(255,255,255,0.22)';
  g.lineWidth = 3;
  g.beginPath();
  pts.forEach((p, i) => (i === 0 ? g.moveTo(p.x - 2, p.y - 2) : g.lineTo(p.x - 2, p.y - 2)));
  g.stroke();
  g.restore();

  // head
  const h = pts[0]!;
  const d = sim.dir;
  const fx = [0, 1, 0, -1][d]!;
  const fy = [-1, 0, 1, 0][d]!;
  circle(g, h.x, h.y, 10.5, gloss(g, h.x, h.y, 10.5, dead ? '#fecdd3' : '#ccfbf1', dead ? '#be123c' : '#0d9488'));
  const px = -fy;
  const py = fx;
  for (const s of [-1, 1]) {
    const ex = h.x + fx * 3 + px * 4.5 * s;
    const ey = h.y + fy * 3 + py * 4.5 * s;
    circle(g, ex, ey, 3.3, '#f8fafc');
    if (dead) {
      g.strokeStyle = '#1e293b';
      g.lineWidth = 1.4;
      g.beginPath();
      g.moveTo(ex - 2, ey - 2);
      g.lineTo(ex + 2, ey + 2);
      g.moveTo(ex + 2, ey - 2);
      g.lineTo(ex - 2, ey + 2);
      g.stroke();
    } else circle(g, ex + fx * 1.3, ey + fy * 1.3, 1.6, '#0f172a');
  }
  // tongue flick
  if (!dead && Math.floor(now / 600) % 4 === 0) {
    g.strokeStyle = '#fb7185';
    g.lineWidth = 1.6;
    g.beginPath();
    g.moveTo(h.x + fx * 10, h.y + fy * 10);
    g.lineTo(h.x + fx * 15, h.y + fy * 15);
    g.lineTo(h.x + fx * 17 + px * 2, h.y + fy * 17 + py * 2);
    g.moveTo(h.x + fx * 15, h.y + fy * 15);
    g.lineTo(h.x + fx * 17 - px * 2, h.y + fy * 17 - py * 2);
    g.stroke();
  }
}

const client: TickClientGame<SnakeRushConfig, SnakeRushSim, Ui> = {
  def: SNAKE_RUSH,
  backdrop: '#0c1233',
  initUi: () => ({
    start: null,
    swiped: false,
    banner: { text: 'GO!', at: -1 },
    deadAt: 0,
    eatAt: -1000,
    motes: Array.from({ length: 14 }, () => ({
      x: Math.random() * W,
      y: Math.random() * H,
      r: 30 + Math.random() * 70,
      speed: 4 + Math.random() * 10,
      hue: [110, 145, 50][Math.floor(Math.random() * 3)]!,
    })),
  }),
  pointerDown: (_s, p, ui) => {
    ui.start = { x: p.x, y: p.y };
    ui.swiped = false;
  },
  pointerMove: (sim, p, ui) => {
    const st = ui.start;
    if (!st) return null;
    const dx = p.x - st.x;
    const dy = p.y - st.y;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 22) return null;
    ui.start = { x: p.x, y: p.y };
    ui.swiped = true;
    return turn(sim, Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 1 : 3) : dy > 0 ? 2 : 0);
  },
  pointerUp: (sim, p, ui) => {
    const wasSwipe = ui.swiped;
    ui.start = null;
    ui.swiped = false;
    if (wasSwipe) return null;
    // tap beside the head: turn toward the tap, perpendicular to the current heading
    const head = sim.body[0]!;
    const planned = sim.plannedDir();
    if (planned === 1 || planned === 3) return turn(sim, p.y < cy(head.y) ? 0 : 2);
    return turn(sim, p.x < cx(head.x) ? 3 : 1);
  },
  keyDown: (sim, key) => (key in KEY_DIR ? turn(sim, KEY_DIR[key]!) : null),
  captureKeys: ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '],
  hud: (sim) => {
    const chips: TickHudChip[] = [
      { label: 'Lvl', value: sim.level, tone: 'accent' },
      { label: 'Len', value: sim.body.length },
    ];
    if (sim.combo > 0 && sim.elapsedMs - sim.lastEatMs < 3500) chips.push({ label: 'Combo', value: sim.combo + 1, tone: 'good' });
    return chips;
  },
  onFx: (fx, api, _sim, ui) => {
    const x = cx(fx.x ?? 0);
    const y = cy(fx.y ?? 0);
    const pan = (x / W) * 2 - 1;
    switch (fx.kind) {
      case 'eat':
        ui.eatAt = performance.now();
        api.burst(x, y, '#fb7185', 12, 150);
        api.pop(x, y - 12, `+${fx.v}`, '#fecdd3', 17);
        if (fx.text) api.pop(x, y - 32, `COMBO ${fx.text}`, '#5eead4', 14);
        api.gameSfx?.('fruitEat', { pan, step: fx.text ? 3 : 0 });
        break;
      case 'gold':
        ui.eatAt = performance.now();
        api.burst(x, y, '#facc15', 22, 220);
        api.burst(x, y, '#fef08a', 10, 120);
        api.pop(x, y - 14, `+${fx.v}`, '#fde047', 22);
        api.gameSfx?.('goldenFruit', { pan });
        api.shake(3);
        break;
      case 'goldSpawn':
        api.burst(x, y, '#fde047', 10, 90);
        api.gameSfx?.('goldenFruit', { pan, volumeScale: 0.7 });
        break;
      case 'goldGone':
        api.burst(x, y, '#94a3b8', 8, 70);
        break;
      case 'rock':
        api.burst(x, y, '#a78bfa', 10, 110);
        api.gameSfx?.('snakeBump', { pan, volumeScale: 0.7 });
        break;
      case 'level':
        ui.banner = { text: `LEVEL ${fx.v}`, at: performance.now() };
        api.gameSfx?.('goldenFruit', { pitchShift: 1.15 });
        break;
      case 'turn':
        api.gameSfx?.('snakeTurn', { pan });
        break;
      case 'die':
        ui.deadAt = performance.now();
        api.burst(x, y, '#f43f5e', 26, 240);
        api.shake(10);
        api.gameSfx?.('snakeBump', { pan });
        break;
      default:
        break;
    }
  },
  draw: (g, sim, ui, now, cfg) => {
    drawBackground(g, ui, now);
    for (const r of sim.rocks) drawRock(g, r.x, r.y);
    if (sim.food.x >= 0) drawFruit(g, sim.food.x, sim.food.y, now);
    drawGold(g, sim, cfg, now);
    drawSnake(g, sim, ui, now);

    if (ui.banner) {
      if (ui.banner.at < 0) ui.banner.at = now;
      const age = (now - ui.banner.at) / 1000;
      if (age > 1.4) ui.banner = null;
      else {
        g.save();
        g.globalAlpha = Math.max(0, Math.min(1, 1.4 - age));
        g.shadowColor = '#22d3ee';
        g.shadowBlur = 20;
        label(g, ui.banner.text, W / 2, H * 0.4 - age * 20, 40, '#e0f2fe', 'center', 900);
        g.restore();
      }
    }
    if (sim.elapsedMs < 2500 && !sim.over) {
      g.globalAlpha = Math.max(0, 1 - sim.elapsedMs / 2500);
      label(g, 'Swipe · tap beside the head · arrows', W / 2, H - 26, 13, '#cbd5e1');
      g.globalAlpha = 1;
    }
    if (sim.over) {
      g.fillStyle = 'rgba(5,8,20,0.55)';
      g.fillRect(0, H / 2 - 40, W, 80);
      label(g, sim.dead ? 'CRASHED!' : "TIME'S UP!", W / 2, H / 2 - 8, 30, sim.dead ? '#fda4af' : '#99f6e4', 'center', 900);
      label(g, `${sim.eaten} fruit · length ${sim.body.length}`, W / 2, H / 2 + 22, 14, '#e2e8f0');
    }
  },
};

export default function SnakeRushGame(props: GameEngineProps) {
  return <TickCanvasGame {...props} game={client} />;
}
