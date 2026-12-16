import {
  COIN_COLLECTOR,
  COIN_COLLECTOR_ACTION,
  COIN_COLLECTOR_DIRS,
  COIN_COLLECTOR_ENEMY_R,
  COIN_COLLECTOR_H,
  COIN_COLLECTOR_R,
  COIN_COLLECTOR_W,
  type CoinCollectorConfig,
  type CoinCollectorEnemy,
  type CoinCollectorSim,
} from '@caseno/shared/gaming';
import type { GameEngineProps } from '../../core/types';
import type { TickClientGame, TickEmit } from '../client-types';
import { circle, gloss, label, rrect } from '../fx';
import { TickCanvasGame } from '../TickCanvasGame';

const W = COIN_COLLECTOR_W;
const H = COIN_COLLECTOR_H;
const M = 18;

interface Ui {
  joy: { ox: number; oy: number; x: number; y: number } | null;
  motes: { x: number; y: number; s: number }[];
  lastDx: number;
  lastDy: number;
  collectAt: number;
}

let templeCache: HTMLCanvasElement | null = null;

function getTempleFloor(): HTMLCanvasElement {
  if (templeCache) return templeCache;
  const c = document.createElement('canvas');
  c.width = W * 2;
  c.height = H * 2;
  const g = c.getContext('2d');
  if (!g) return c;
  g.scale(2, 2);

  const bg = g.createRadialGradient(W / 2, H / 2, 40, W / 2, H / 2, H * 0.72);
  bg.addColorStop(0, '#134e4a');
  bg.addColorStop(0.65, '#0b2f35');
  bg.addColorStop(1, '#05161a');
  g.fillStyle = bg;
  g.fillRect(0, 0, W, H);

  for (let y = M; y < H - M; y += 36) {
    for (let x = M; x < W - M; x += 36) {
      const even = ((x + y) / 36) % 2 === 0;
      g.fillStyle = even ? 'rgba(45,212,191,0.06)' : 'rgba(6,24,28,0.22)';
      g.fillRect(x, y, 36, 36);
      g.strokeStyle = 'rgba(20, 184, 166, 0.08)';
      g.lineWidth = 1;
      g.strokeRect(x + 0.5, y + 0.5, 35, 35);
    }
  }

  // Temple outer walls & corner treasure medallions.
  g.fillStyle = 'rgba(0,0,0,0.48)';
  g.fillRect(0, 0, W, M - 5);
  g.fillRect(0, H - M + 5, W, M - 5);
  g.fillRect(0, 0, M - 5, H);
  g.fillRect(W - M + 5, 0, M - 5, H);
  rrect(g, M - 4, M - 4, W - 2 * M + 8, H - 2 * M + 8, 14, undefined, '#eab308', 3);
  for (const [cx, cy] of [[M + 4, M + 4], [W - M - 4, M + 4], [M + 4, H - M - 4], [W - M - 4, H - M - 4]] as const) {
    circle(g, cx, cy, 6, '#f59e0b', '#fef08a', 1.5);
  }
  templeCache = c;
  return c;
}

const toIndex = (dx: number, dy: number): number => {
  const a = Math.atan2(dy, dx);
  const step = (Math.PI * 2) / COIN_COLLECTOR_DIRS;
  return ((Math.round(a / step) % COIN_COLLECTOR_DIRS) + COIN_COLLECTOR_DIRS) % COIN_COLLECTOR_DIRS;
};

function drawFloor(g: CanvasRenderingContext2D, ui: Ui, now: number): void {
  g.drawImage(getTempleFloor(), 0, 0, W, H);
  // sweeping treasure torchlight
  const sx = ((now / 12) % (W + 300)) - 150;
  const sweep = g.createLinearGradient(sx - 80, 0, sx + 80, 0);
  sweep.addColorStop(0, 'rgba(255,255,255,0)');
  sweep.addColorStop(0.5, 'rgba(253,224,71,0.045)');
  sweep.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = sweep;
  g.fillRect(0, 0, W, H);
  for (const m of ui.motes) {
    const y = ((m.y - now * 0.01 * m.s) % H + H) % H;
    circle(g, m.x, y, 1.2 * m.s, 'rgba(153,246,228,0.35)');
  }
}

function drawCoin(g: CanvasRenderingContext2D, x: number, y: number, now: number, id: number): void {
  const w = Math.max(2.2, Math.abs(Math.cos(now / 200 + id)) * 9.5);
  // Soft ground contact shadow.
  g.fillStyle = 'rgba(0,0,0,0.3)';
  g.beginPath();
  g.ellipse(x, y + 11, w * 0.85, 2.6, 0, 0, Math.PI * 2);
  g.fill();

  g.save();
  g.shadowColor = '#facc15';
  g.shadowBlur = 10;
  g.beginPath();
  g.ellipse(x, y, w, 9.5, 0, 0, Math.PI * 2);
  g.fillStyle = gloss(g, x, y, 9.5, '#fef9c3', '#d97706');
  g.fill();
  g.strokeStyle = '#92400e';
  g.lineWidth = 1;
  g.stroke();
  g.restore();

  if (w > 4.8) {
    // Engraved inner coin rim & emblem.
    g.strokeStyle = 'rgba(180, 83, 9, 0.55)';
    g.lineWidth = 1;
    g.beginPath();
    g.ellipse(x, y, w * 0.68, 6.4, 0, 0, Math.PI * 2);
    g.stroke();
    g.fillStyle = 'rgba(255,255,255,0.75)';
    g.fillRect(x - w * 0.25, y - 4, 1.8, 6);
  }
}

function drawPower(g: CanvasRenderingContext2D, sim: CoinCollectorSim, now: number): void {
  const p = sim.power;
  if (!p) return;
  const left = (p.expiresMs ?? 0) - sim.elapsedMs;
  if (left < 2000 && Math.floor(now / 120) % 2 === 0) return;
  const y = p.y + Math.sin(now / 250) * 3;
  const col = p.kind === 'magnet' ? '#f87171' : p.kind === 'shield' ? '#60a5fa' : p.kind === 'freeze' ? '#a5f3fc' : '#e879f9';
  g.save();
  g.shadowColor = col;
  g.shadowBlur = 18;
  circle(g, p.x, y, 15, 'rgba(15,23,42,0.6)', col, 2.5);
  g.restore();
  if (p.kind === 'magnet') {
    g.strokeStyle = '#ef4444';
    g.lineWidth = 4;
    g.beginPath();
    g.arc(p.x, y - 1, 6, 0, Math.PI);
    g.stroke();
    g.fillStyle = '#e2e8f0';
    g.fillRect(p.x - 8, y - 7, 4, 5);
    g.fillRect(p.x + 4, y - 7, 4, 5);
  } else if (p.kind === 'shield') {
    g.fillStyle = '#60a5fa';
    g.beginPath();
    g.moveTo(p.x, y - 8);
    g.lineTo(p.x + 7, y - 5);
    g.lineTo(p.x + 5, y + 4);
    g.lineTo(p.x, y + 8);
    g.lineTo(p.x - 5, y + 4);
    g.lineTo(p.x - 7, y - 5);
    g.closePath();
    g.fill();
  } else if (p.kind === 'freeze') {
    g.strokeStyle = '#cffafe';
    g.lineWidth = 2;
    for (let i = 0; i < 3; i += 1) {
      const a = (i * Math.PI) / 3;
      g.beginPath();
      g.moveTo(p.x - Math.cos(a) * 8, y - Math.sin(a) * 8);
      g.lineTo(p.x + Math.cos(a) * 8, y + Math.sin(a) * 8);
      g.stroke();
    }
  } else {
    g.fillStyle = '#e879f9';
    g.beginPath();
    g.moveTo(p.x, y - 9);
    g.lineTo(p.x + 7, y - 2);
    g.lineTo(p.x, y + 9);
    g.lineTo(p.x - 7, y - 2);
    g.closePath();
    g.fill();
  }
}

function drawEnemy(g: CanvasRenderingContext2D, e: CoinCollectorEnemy, sim: CoinCollectorSim, now: number): void {
  const r = COIN_COLLECTOR_ENEMY_R;
  if (sim.elapsedMs < e.activeAt) {
    const t = (now / 160) % 1;
    circle(g, e.x, e.y, r + t * 10, undefined, `rgba(248,113,113,${1 - t})`, 2.5);
    label(g, '!', e.x, e.y + 1, 18, '#f87171', 'center', 900);
    return;
  }
  const frozen = sim.elapsedMs < sim.freezeUntil;
  g.save();
  g.translate(e.x, e.y);
  if (e.kind === 'patrol') {
    g.rotate(now / 400);
    g.fillStyle = frozen ? '#93c5fd' : '#a855f7';
    g.beginPath();
    for (let i = 0; i < 16; i += 1) {
      const rr = i % 2 === 0 ? r + 3 : r - 3;
      const a = (i * Math.PI) / 8;
      if (i === 0) g.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
      else g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
    }
    g.closePath();
    g.fill();
    circle(g, 0, 0, r - 5, gloss(g, 0, 0, r - 5, '#f5d0fe', frozen ? '#3b82f6' : '#7e22ce'));
  } else if (e.kind === 'chaser') {
    g.shadowColor = frozen ? '#93c5fd' : '#ef4444';
    g.shadowBlur = 14;
    circle(g, 0, 0, r, gloss(g, 0, 0, r, frozen ? '#dbeafe' : '#fecaca', frozen ? '#2563eb' : '#b91c1c'));
    g.shadowBlur = 0;
    const dx = sim.x - e.x;
    const dy = sim.y - e.y;
    const len = Math.max(1, Math.sqrt(dx * dx + dy * dy));
    circle(g, 0, 0, 6.5, '#fff7ed');
    circle(g, (dx / len) * 3, (dy / len) * 3, 3, '#111827');
  } else {
    g.rotate(now / 300);
    g.shadowColor = frozen ? '#93c5fd' : '#fb923c';
    g.shadowBlur = 12;
    rrect(g, -r + 1, -r + 1, 2 * r - 2, 2 * r - 2, 6, gloss(g, 0, 0, r, frozen ? '#dbeafe' : '#fed7aa', frozen ? '#2563eb' : '#ea580c'));
    g.shadowBlur = 0;
    g.fillStyle = '#431407';
    g.fillRect(-6, -4, 3, 3);
    g.fillRect(3, -4, 3, 3);
  }
  g.restore();
  if (frozen) circle(g, e.x, e.y, r + 4, 'rgba(186,230,253,0.25)', 'rgba(224,242,254,0.8)', 1.5);
}

function drawPlayer(g: CanvasRenderingContext2D, sim: CoinCollectorSim, ui: Ui, now: number): void {
  if (sim.elapsedMs < sim.hurtUntil && Math.floor(now / 90) % 2 === 0) return;
  const r = COIN_COLLECTOR_R;
  const moving = sim.dir >= 0;
  if (moving) {
    const a = (sim.dir * Math.PI * 2) / COIN_COLLECTOR_DIRS;
    ui.lastDx = Math.cos(a);
    ui.lastDy = Math.sin(a);
  }
  const bob = moving ? Math.sin(now / 70) * 1.5 : 0;
  const x = sim.x;
  const y = sim.y + bob;
  g.fillStyle = 'rgba(0,0,0,0.35)';
  g.beginPath();
  g.ellipse(sim.x, sim.y + r, r * 0.9, 4, 0, 0, Math.PI * 2);
  g.fill();
  if (sim.elapsedMs < sim.magnetUntil) {
    const t = (now / 500) % 1;
    circle(g, sim.x, sim.y, 30 + t * 110, undefined, `rgba(248,113,113,${0.4 * (1 - t)})`, 2);
  }
  // feet
  g.fillStyle = '#0f766e';
  g.beginPath();
  g.ellipse(x - 6, y + r - 1 + (moving ? Math.sin(now / 70) * 2 : 0), 5, 3, 0, 0, Math.PI * 2);
  g.ellipse(x + 6, y + r - 1 - (moving ? Math.sin(now / 70) * 2 : 0), 5, 3, 0, 0, Math.PI * 2);
  g.fill();
  // antenna
  g.strokeStyle = '#5eead4';
  g.lineWidth = 2;
  g.beginPath();
  g.moveTo(x, y - r + 1);
  g.lineTo(x - ui.lastDx * 3, y - r - 8);
  g.stroke();
  g.save();
  g.shadowColor = '#fde047';
  g.shadowBlur = 10;
  circle(g, x - ui.lastDx * 3, y - r - 9, 3, '#fde047');
  g.restore();
  const collectT = Math.max(0, 1 - (now - ui.collectAt) / 260);
  if (collectT > 0) {
    circle(g, sim.x, sim.y, r + (1 - collectT) * 18, undefined, `rgba(253, 224, 71, ${collectT * 0.7})`, 2);
  }
  circle(g, x, y, r + collectT * 2, gloss(g, x, y, r, '#ccfbf1', '#14b8a6'));
  // eyes look where we move
  for (const s of [-1, 1]) {
    const ex = x + s * 4.5 + ui.lastDx * 2;
    const ey = y - 2 + ui.lastDy * 2;
    circle(g, ex, ey, 3.6, '#ffffff');
    circle(g, ex + ui.lastDx * 1.4, ey + ui.lastDy * 1.4, 1.8, '#0f172a');
  }
  if (sim.elapsedMs < sim.shieldUntil) {
    g.save();
    g.shadowColor = '#60a5fa';
    g.shadowBlur = 12;
    circle(g, sim.x, sim.y, r + 7, 'rgba(96,165,250,0.15)', `rgba(147,197,253,${0.6 + 0.3 * Math.sin(now / 120)})`, 2);
    g.restore();
  }
}

const KEYS: Record<string, [number, number]> = {
  ArrowLeft: [-1, 0], a: [-1, 0], A: [-1, 0],
  ArrowRight: [1, 0], d: [1, 0], D: [1, 0],
  ArrowUp: [0, -1], w: [0, -1], W: [0, -1],
  ArrowDown: [0, 1], s: [0, 1], S: [0, 1],
};

const client: TickClientGame<CoinCollectorConfig, CoinCollectorSim, Ui> = {
  def: COIN_COLLECTOR,
  backdrop: '#061a1f',
  initUi: () => ({
    joy: null,
    lastDx: 0,
    lastDy: 1,
    collectAt: -1000,
    motes: Array.from({ length: 24 }, () => ({ x: Math.random() * W, y: Math.random() * H, s: 0.6 + Math.random() * 1.2 })),
  }),
  pointerDown: (_s, p, ui) => {
    ui.joy = { ox: p.x, oy: p.y, x: p.x, y: p.y };
  },
  pointerMove: (_s, p, ui) => {
    if (!ui.joy) return;
    ui.joy.x = p.x;
    ui.joy.y = p.y;
    // a floating joystick: drag the base along when the finger goes far
    const dx = p.x - ui.joy.ox;
    const dy = p.y - ui.joy.oy;
    const len = Math.sqrt(dx * dx + dy * dy);
    if (len > 60) {
      ui.joy.ox = p.x - (dx / len) * 60;
      ui.joy.oy = p.y - (dy / len) * 60;
    }
  },
  pointerUp: (_s, _p, ui) => {
    ui.joy = null;
  },
  tick: (sim, ui, keys): TickEmit => {
    let kx = 0;
    let ky = 0;
    for (const k of keys) {
      const v = KEYS[k];
      if (v) {
        kx += v[0];
        ky += v[1];
      }
    }
    kx = Math.sign(kx);
    ky = Math.sign(ky);
    let want = -1;
    if (kx !== 0 || ky !== 0) want = toIndex(kx, ky);
    else if (ui.joy) {
      const dx = ui.joy.x - ui.joy.ox;
      const dy = ui.joy.y - ui.joy.oy;
      if (dx * dx + dy * dy > 14 * 14) want = toIndex(dx, dy);
    }
    if (want === sim.dir || sim.over) return null;
    // throttle: at most one steering change every 80 ms and under the per-second cap
    if (sim.elapsedMs - sim.meter.last() < 80 || !sim.meter.room(sim.elapsedMs)) return null;
    return want < 0 ? [COIN_COLLECTOR_ACTION.stop] : [COIN_COLLECTOR_ACTION.move, want];
  },
  captureKeys: ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '],
  hud: (sim) => [
    { label: 'Lives', value: sim.lives, tone: sim.lives <= 1 ? 'bad' : 'good' },
    { label: 'Coins', value: sim.coinsTaken, tone: 'accent' },
    ...(sim.chain > 0 && sim.elapsedMs - sim.lastCoinMs < 2000 ? [{ label: 'Chain', value: `x${sim.chain + 1}`, tone: 'good' as const }] : []),
  ],
  onFx: (fx, api, _sim, ui) => {
    const x = fx.x ?? 0;
    const y = fx.y ?? 0;
    const pan = (x / W) * 2 - 1;
    switch (fx.kind) {
      case 'coin':
        ui.collectAt = performance.now();
        api.burst(x, y, '#facc15', 10, 140);
        api.pop(x, y - 14, `+${fx.v}`, '#fde68a', 16);
        api.gameSfx?.(fx.text ? 'streakMelody' : 'tokenPickup', { pan });
        break;
      case 'power': {
        ui.collectAt = performance.now();
        const names: Record<string, string> = { magnet: 'MAGNET!', shield: 'SHIELD!', freeze: 'FREEZE!', gem: '+50 GEM!' };
        api.burst(x, y, '#e0f2fe', 20, 200);
        api.pop(x, y - 18, names[fx.text ?? ''] ?? 'POWER!', '#f0f9ff', 18);
        api.gameSfx?.('gemBonus', { pan });
        break;
      }
      case 'powerSpawn':
        api.gameSfx?.('tokenPickup', { pan, pitchShift: 1.25 });
        break;
      case 'enemyWarn':
        api.sfx('tick');
        break;
      case 'shieldPop':
        api.burst(x, y, '#93c5fd', 18, 200);
        api.gameSfx?.('gemBonus', { pan, pitchShift: 0.85 });
        break;
      case 'hurt':
        api.shake(9);
        api.burst(x, y, '#f87171', 20, 220);
        api.gameSfx?.('trapBump', { pan });
        break;
      default:
        break;
    }
  },
  draw: (g, sim, ui, now) => {
    drawFloor(g, ui, now);
    for (const c of sim.coins) drawCoin(g, c.x, c.y, now, c.id);
    drawPower(g, sim, now);
    for (const e of sim.enemies) drawEnemy(g, e, sim, now);
    drawPlayer(g, sim, ui, now);
    if (ui.joy && !sim.over) {
      circle(g, ui.joy.ox, ui.joy.oy, 42, 'rgba(255,255,255,0.06)', 'rgba(255,255,255,0.35)', 2);
      const dx = ui.joy.x - ui.joy.ox;
      const dy = ui.joy.y - ui.joy.oy;
      const len = Math.sqrt(dx * dx + dy * dy);
      const k = len > 42 ? 42 / len : 1;
      circle(g, ui.joy.ox + dx * k, ui.joy.oy + dy * k, 18, 'rgba(94,234,212,0.45)', 'rgba(204,251,241,0.8)', 2);
    }
    if (sim.elapsedMs < 3000 && !sim.over) {
      g.globalAlpha = Math.max(0, 1 - sim.elapsedMs / 3000);
      label(g, 'Drag anywhere to steer', W / 2, 60, 16, '#f0fdfa', 'center', 800);
      g.globalAlpha = 1;
    }
    if (sim.over) {
      rrect(g, 34, H / 2 - 50, W - 68, 96, 18, 'rgba(15,23,42,0.8)', 'rgba(250,204,21,0.5)', 1.5);
      label(g, sim.lives <= 0 ? 'CAUGHT!' : "TIME'S UP!", W / 2, H / 2 - 18, 30, sim.lives <= 0 ? '#fca5a5' : '#fde68a', 'center', 900);
      label(g, `${sim.coinsTaken} coins collected`, W / 2, H / 2 + 18, 15, '#e2e8f0');
    }
  },
};

export default function CoinCollectorGame(props: GameEngineProps) {
  return <TickCanvasGame {...props} game={client} />;
}
