import {
  PEN_BALL_R_GOAL,
  PEN_GOAL,
  PEN_H,
  PEN_SPOT,
  PEN_W,
  PENALTY_KICK,
  type PenaltyKickConfig,
  type PenaltyKickSim,
} from '@caseno/shared/gaming';
import type { GameEngineProps } from '../../core/types';
import type { TickClientGame } from '../client-types';
import { circle, gloss, label, rrect } from '../fx';
import { TickCanvasGame } from '../TickCanvasGame';

interface Ui {
  aim: { x: number; y: number };
  press: { px: number; py: number; ax: number; ay: number } | null;
  keyHold: boolean;
  want: { x: number; y: number };
  sent: { x: number; y: number; at: number };
  results: ('goal' | 'miss' | 'save' | 'conceded')[];
  scene: HTMLCanvasElement | null;
  netRippleAt: number;
}

const G = PEN_GOAL;
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

function renderScene(): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  const s = 2;
  c.width = PEN_W * s;
  c.height = PEN_H * s;
  const g = c.getContext('2d');
  if (!g) return null;
  g.scale(s, s);
  const sky = g.createLinearGradient(0, 0, 0, 120);
  sky.addColorStop(0, '#060b1d');
  sky.addColorStop(1, '#13224a');
  g.fillStyle = sky;
  g.fillRect(0, 0, PEN_W, 120);
  // stands with crowd
  g.fillStyle = '#1b2442';
  g.fillRect(0, 34, PEN_W, 92);
  const crowd = ['#ef4444', '#f8fafc', '#38bdf8', '#facc15', '#a78bfa', '#fb923c'];
  for (let y = 40; y < 122; y += 7) {
    for (let x = (y % 14) / 2; x < PEN_W; x += 8) {
      g.fillStyle = crowd[(x * 7 + y * 13) % crowd.length]!;
      g.globalAlpha = 0.35 + (((x * 31 + y * 17) % 10) / 10) * 0.35;
      g.fillRect(x, y, 4, 4);
    }
  }
  g.globalAlpha = 1;
  for (const lx of [30, 390]) {
    const lg = g.createRadialGradient(lx, 18, 2, lx, 18, 120);
    lg.addColorStop(0, 'rgba(255,255,240,0.9)');
    lg.addColorStop(0.1, 'rgba(255,255,240,0.35)');
    lg.addColorStop(1, 'rgba(255,255,240,0)');
    g.fillStyle = lg;
    g.fillRect(0, 0, PEN_W, 200);
  }
  // advertising boards
  const ad = g.createLinearGradient(0, 110, PEN_W, 110);
  ad.addColorStop(0, '#0e7490');
  ad.addColorStop(0.5, '#7c3aed');
  ad.addColorStop(1, '#0e7490');
  g.fillStyle = ad;
  g.fillRect(0, 108, PEN_W, 18);
  label(g, 'CASENO CUP · CASENO CUP · CASENO CUP', PEN_W / 2, 117, 10, 'rgba(255,255,255,0.85)', 'center', 900);
  // pitch with perspective stripes
  const pitch = g.createLinearGradient(0, 126, 0, PEN_H);
  pitch.addColorStop(0, '#1f7a3a');
  pitch.addColorStop(1, '#2f9e4a');
  g.fillStyle = pitch;
  g.fillRect(0, 126, PEN_W, PEN_H - 126);
  for (let i = 0; i < 9; i += 1) {
    if (i % 2) continue;
    const y0 = 126 + Math.pow(i / 9, 1.6) * (PEN_H - 126);
    const y1 = 126 + Math.pow((i + 1) / 9, 1.6) * (PEN_H - 126);
    g.fillStyle = 'rgba(255,255,255,0.05)';
    g.fillRect(0, y0, PEN_W, y1 - y0);
  }
  // box lines
  g.strokeStyle = 'rgba(255,255,255,0.8)';
  g.lineWidth = 2;
  g.beginPath();
  g.moveTo(0, G.bottom + 2);
  g.lineTo(PEN_W, G.bottom + 2);
  g.moveTo(20, G.bottom + 2);
  g.lineTo(-30, 470);
  g.lineTo(450, 470);
  g.lineTo(400, G.bottom + 2);
  g.moveTo(G.left - 20, G.bottom + 2);
  g.lineTo(G.left - 34, 330);
  g.lineTo(G.right + 34, 330);
  g.lineTo(G.right + 20, G.bottom + 2);
  g.stroke();
  g.beginPath();
  g.ellipse(PEN_SPOT.x, PEN_SPOT.y + 6, 5, 2.5, 0, 0, Math.PI * 2);
  g.fillStyle = '#fff';
  g.fill();
  // net
  g.fillStyle = 'rgba(15,23,42,0.35)';
  g.fillRect(G.left, G.top, G.right - G.left, G.bottom - G.top);
  g.strokeStyle = 'rgba(241,245,249,0.32)';
  g.lineWidth = 1;
  for (let x = G.left; x <= G.right; x += 12) {
    g.beginPath();
    g.moveTo(x, G.top);
    g.lineTo(G.left + 20 + ((x - G.left) * (G.right - G.left - 40)) / (G.right - G.left), G.top + 26);
    g.lineTo(G.left + 20 + ((x - G.left) * (G.right - G.left - 40)) / (G.right - G.left), G.bottom - 10);
    g.stroke();
  }
  for (let y = G.top + 26; y <= G.bottom; y += 12) {
    g.beginPath();
    g.moveTo(G.left + 20, y);
    g.lineTo(G.right - 20, y);
    g.stroke();
  }
  // posts
  g.fillStyle = '#f8fafc';
  g.fillRect(G.left - 6, G.top - 6, 6, G.bottom - G.top + 6);
  g.fillRect(G.right, G.top - 6, 6, G.bottom - G.top + 6);
  g.fillRect(G.left - 6, G.top - 6, G.right - G.left + 12, 6);
  return c;
}

function drawKeeper(g: CanvasRenderingContext2D, x: number, y: number, kit: string, diving: number) {
  const tilt = clamp((x - 210) / 150, -1, 1) * 1.1 * diving;
  // Ground contact shadow.
  g.fillStyle = 'rgba(0,0,0,0.32)';
  g.beginPath();
  g.ellipse(x, y + 66, 22 + Math.abs(tilt) * 14, 6, 0, 0, Math.PI * 2);
  g.fill();

  g.save();
  g.translate(x, y + 26);
  g.rotate(tilt);
  // legs + socks
  g.strokeStyle = '#111827';
  g.lineWidth = 8;
  g.lineCap = 'round';
  g.beginPath();
  g.moveTo(-6, 8);
  g.lineTo(-12, 40);
  g.moveTo(6, 8);
  g.lineTo(12, 40);
  g.stroke();
  // shorts
  rrect(g, -13, 4, 26, 12, 4, '#0f172a');
  // torso & jersey collar
  rrect(g, -14, -34, 28, 42, 8, kit);
  rrect(g, -14, -34, 28, 42, 8, 'rgba(255,255,255,0.12)');
  rrect(g, -6, -34, 12, 5, 2, '#0f172a');
  label(g, '1', 0, -12, 14, '#0f172a', 'center', 900);
  // head
  circle(g, 0, -44, 9, '#e0ac69');
  // arms up toward the ball
  g.strokeStyle = kit;
  g.lineWidth = 7;
  g.beginPath();
  g.moveTo(-12, -28);
  g.lineTo(-26, -52);
  g.moveTo(12, -28);
  g.lineTo(26, -52);
  g.stroke();
  circle(g, -27, -55, 7, '#f8fafc', '#94a3b8', 1);
  circle(g, 27, -55, 7, '#f8fafc', '#94a3b8', 1);
  g.restore();
  g.lineCap = 'butt';
}

function drawBall(g: CanvasRenderingContext2D, x: number, y: number, r: number, spin = 0) {
  circle(g, x, y, r, gloss(g, x, y, r, '#ffffff', '#cbd5e1'));
  g.save();
  g.translate(x, y);
  g.rotate(spin);
  g.fillStyle = '#1f2937';
  g.beginPath();
  for (let i = 0; i < 5; i += 1) {
    const a = (i / 5) * Math.PI * 2 - Math.PI / 2;
    const px = Math.cos(a) * r * 0.38;
    const py = Math.sin(a) * r * 0.38;
    if (i === 0) g.moveTo(px, py);
    else g.lineTo(px, py);
  }
  g.closePath();
  g.fill();
  g.strokeStyle = 'rgba(31,41,55,0.45)';
  g.lineWidth = Math.max(1, r * 0.08);
  for (let i = 0; i < 5; i += 1) {
    const a = (i / 5) * Math.PI * 2 - Math.PI / 2;
    g.beginPath();
    g.moveTo(Math.cos(a) * r * 0.36, Math.sin(a) * r * 0.36);
    g.lineTo(Math.cos(a) * r * 0.88, Math.sin(a) * r * 0.88);
    g.stroke();
  }
  g.restore();
}

const client: TickClientGame<PenaltyKickConfig, PenaltyKickSim, Ui> = {
  def: PENALTY_KICK,
  backdrop: '#060b1d',
  initUi: () => ({
    aim: { x: 210, y: 190 },
    press: null,
    keyHold: false,
    want: { x: 210, y: 236 },
    sent: { x: 210, y: 236, at: -1e9 },
    results: [],
    scene: renderScene(),
    netRippleAt: -1e9,
  }),
  pointerDown: (sim, p, ui) => {
    if (sim.mode === 'shoot') ui.press = { px: p.x, py: p.y, ax: ui.aim.x, ay: ui.aim.y };
    else {
      ui.want = { x: p.x, y: clamp(p.y, G.top + 20, G.bottom - 20) };
      ui.press = { px: p.x, py: p.y, ax: 0, ay: 0 };
    }
    return null;
  },
  pointerMove: (sim, p, ui) => {
    if (sim.mode === 'shoot') {
      if (ui.press) {
        ui.aim.x = clamp(ui.press.ax + (p.x - ui.press.px), 0, PEN_W);
        ui.aim.y = clamp(ui.press.ay + (p.y - ui.press.py), 40, 360);
      } else {
        ui.aim.x = clamp(p.x, 0, PEN_W);
        ui.aim.y = clamp(p.y, 40, 360);
      }
    } else if (ui.press) {
      ui.want = { x: p.x, y: clamp(p.y, G.top + 20, G.bottom - 20) };
    }
    return null;
  },
  pointerUp: (sim, _p, ui) => {
    const was = ui.press;
    ui.press = null;
    if (was && sim.mode === 'shoot' && sim.phase === 'charging') return [1, Math.round(ui.aim.x), Math.round(ui.aim.y)];
    return null;
  },
  tick: (sim, ui, keys) => {
    const h = (a: string, b: string) => keys.has(a) || keys.has(b);
    const dx = (h('ArrowRight', 'd') ? 1 : 0) - (h('ArrowLeft', 'a') ? 1 : 0);
    const dy = (h('ArrowDown', 's') ? 1 : 0) - (h('ArrowUp', 'w') ? 1 : 0);
    if (sim.mode === 'shoot') {
      if (dx || dy) {
        ui.aim.x = clamp(ui.aim.x + dx * 3, 0, PEN_W);
        ui.aim.y = clamp(ui.aim.y + dy * 3, 40, 360);
      }
      if ((ui.press || ui.keyHold) && sim.phase === 'ready') return [2];
      return null;
    }
    if (dx || dy) ui.want = { x: clamp(ui.want.x + dx * 9, 40, 380), y: clamp(ui.want.y + dy * 9, G.top + 20, G.bottom - 20) };
    // Steer the keeper at a human rate: at most every 100 ms and only on a real change.
    if (sim.phase !== 'runup' && sim.phase !== 'flight') return null;
    const moved = Math.abs(ui.want.x - ui.sent.x) + Math.abs(ui.want.y - ui.sent.y);
    if (moved < 6 || sim.elapsedMs - ui.sent.at < 100) return null;
    ui.sent = { x: ui.want.x, y: ui.want.y, at: sim.elapsedMs };
    return [3, Math.round(ui.want.x), Math.round(ui.want.y)];
  },
  keyDown: (_s, key, ui) => {
    if (key === ' ' || key === 'Enter') ui.keyHold = true;
    return null;
  },
  keyUp: (sim, key, ui) => {
    if ((key === ' ' || key === 'Enter') && ui.keyHold) {
      ui.keyHold = false;
      if (sim.mode === 'shoot' && sim.phase === 'charging') return [1, Math.round(ui.aim.x), Math.round(ui.aim.y)];
    }
    return null;
  },
  captureKeys: ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' ', 'Enter'],
  hud: (sim) => [
    { label: 'Kick', value: `${Math.min(sim.kick + 1, sim.totalKicks)}/${sim.totalKicks}`, tone: 'accent' },
    { label: 'Goals', value: sim.goals, tone: 'good' },
    { label: 'Saves', value: sim.saves, tone: 'good' },
  ],
  onFx: (fx, api, sim, ui) => {
    const x = fx.x ?? 210;
    const y = fx.y ?? 200;
    const pan = (x / PEN_W) * 2 - 1;
    switch (fx.kind) {
      case 'kickSetup':
        if (sim.elapsedMs > 0) api.sfx('select');
        ui.sent = { x: 210, y: 236, at: -1e9 };
        ui.want = { x: 210, y: 236 };
        api.pop(PEN_W / 2, 330, fx.v === 1 ? 'YOUR KICK' : 'YOU’RE IN GOAL', fx.v === 1 ? '#fde047' : '#7dd3fc', 22);
        break;
      case 'charge':
        api.sfx('tick');
        break;
      case 'kick':
        api.gameSfx?.('ballKick', { pan });
        api.burst(PEN_SPOT.x, PEN_SPOT.y + 10, '#86efac', 8, 90);
        break;
      case 'goal':
        ui.results.push('goal');
        ui.netRippleAt = performance.now();
        api.gameSfx?.('netRipple', { pan });
        api.shake(6);
        api.burst(x, y, '#fde047', 26, 220);
        api.pop(x, y - 30, `${fx.text} +${fx.v}`, '#fde047', 22);
        break;
      case 'saved':
        if (sim.mode === 'shoot') {
          ui.results.push('miss');
          api.gameSfx?.('keeperSave', { pan, pitchShift: 0.85 });
          api.pop(x, y - 30, 'SAVED', '#fca5a5', 22);
        } else {
          ui.results.push('save');
          api.gameSfx?.('keeperSave', { pan, pitchShift: 1.15 });
          api.shake(5);
          api.burst(x, y, '#7dd3fc', 24, 200);
          api.pop(x, y - 30, `${fx.text} +${fx.v}`, '#7dd3fc', 22);
        }
        break;
      case 'post':
      case 'wide':
        api.gameSfx?.('postHit', { pan, volumeScale: fx.kind === 'post' ? 1 : 0.65 });
        if (fx.kind === 'post') api.shake(4);
        if (sim.mode === 'shoot') {
          ui.results.push('miss');
          api.pop(x, clamp(y, 60, 400) - 20, fx.kind === 'post' ? 'OFF THE POST!' : 'MISSED!', '#fca5a5', 20);
        } else {
          ui.results.push('save');
          api.pop(PEN_W / 2, 200, `${fx.kind === 'post' ? 'POST!' : 'WIDE!'} +${fx.v}`, '#7dd3fc', 20);
        }
        break;
      case 'conceded':
        ui.results.push('conceded');
        ui.netRippleAt = performance.now();
        api.sfx('lose');
        api.pop(x, y - 30, 'GOAL…', '#fca5a5', 20);
        break;
      default:
        break;
    }
  },
  draw: (g, sim, ui, t) => {
    if (!ui.scene) ui.scene = renderScene();
    if (ui.scene) g.drawImage(ui.scene, 0, 0, PEN_W, PEN_H);
    const ripAge = t - ui.netRippleAt;
    if (ripAge >= 0 && ripAge < 520) {
      const rp = ripAge / 520;
      g.save();
      g.strokeStyle = `rgba(254, 240, 138, ${(1 - rp) * 0.55})`;
      g.lineWidth = 2;
      for (let ry = G.top + 18; ry < G.bottom - 10; ry += 22) {
        g.beginPath();
        g.moveTo(G.left + 12, ry);
        g.quadraticCurveTo(PEN_W / 2, ry + Math.sin(rp * Math.PI * 3 + ry) * 8 * (1 - rp), G.right - 12, ry);
        g.stroke();
      }
      g.restore();
    }
    const shooting = sim.mode === 'shoot';
    const k = sim.flightProgress();
    const diving = sim.phase === 'flight' || sim.phase === 'result' ? 1 : 0.2;
    drawKeeper(g, sim.keeper.x, sim.keeper.y, shooting ? '#f97316' : '#22d3ee', diving);

    // shooter figure in save mode
    if (!shooting) {
      const run = sim.phase === 'runup' ? Math.min(1, sim.phaseMs / 1000) : 1;
      const sx = 150 + 45 * run;
      const sy = 610 - 30 * run;
      g.strokeStyle = '#7f1d1d';
      g.lineWidth = 9;
      g.lineCap = 'round';
      g.beginPath();
      g.moveTo(sx, sy - 40);
      g.lineTo(sx, sy);
      g.stroke();
      circle(g, sx, sy - 52, 9, '#c68642');
      g.lineCap = 'butt';
    }

    // ball
    let bx = PEN_SPOT.x;
    let by = PEN_SPOT.y;
    let br = 16;
    if (sim.phase === 'flight' || sim.phase === 'result') {
      const e = k;
      bx = PEN_SPOT.x + (sim.tx - PEN_SPOT.x) * e;
      by = PEN_SPOT.y + (sim.ty - PEN_SPOT.y) * e - Math.sin(e * Math.PI) * 40;
      br = 16 + (PEN_BALL_R_GOAL - 16) * e;
      if (sim.phase === 'result' && (sim.lastOutcome === 'save' || sim.lastOutcome === 'post')) {
        const back = Math.min(1, sim.phaseMs / 500);
        by += back * 60;
        bx += (bx > 210 ? 1 : -1) * back * 30;
      }
    }
    g.fillStyle = 'rgba(0,0,0,0.3)';
    g.beginPath();
    g.ellipse(bx, Math.max(by, PEN_SPOT.y - (PEN_SPOT.y - G.bottom) * k) + br, br, br * 0.3, 0, 0, Math.PI * 2);
    g.fill();
    drawBall(g, bx, by, br, k * 10);

    // aim reticle + power meter (shooting)
    if (shooting && (sim.phase === 'ready' || sim.phase === 'charging')) {
      const p = sim.powerAt();
      const w = sim.phase === 'charging' ? sim.wobble(p) : { x: 0, y: 0 };
      const rx = ui.aim.x + w.x;
      const ry = ui.aim.y + w.y;
      circle(g, rx, ry, PEN_BALL_R_GOAL + 3, 'rgba(253,224,71,0.15)', '#fde047', 2);
      g.strokeStyle = '#fde047';
      g.beginPath();
      g.moveTo(rx - 20, ry);
      g.lineTo(rx + 20, ry);
      g.moveTo(rx, ry - 20);
      g.lineTo(rx, ry + 20);
      g.stroke();
      const mx = 384;
      const my = 400;
      const mh = 170;
      rrect(g, mx, my, 20, mh, 10, 'rgba(15,23,42,0.75)', 'rgba(255,255,255,0.3)');
      const pg = g.createLinearGradient(0, my + mh, 0, my);
      pg.addColorStop(0, '#22c55e');
      pg.addColorStop(0.7, '#facc15');
      pg.addColorStop(1, '#ef4444');
      rrect(g, mx + 3, my + mh - 3 - (mh - 6) * p, 14, (mh - 6) * p, 7, pg);
      g.fillStyle = '#f87171';
      g.fillRect(mx - 4, my + mh - mh * 0.86, 28, 2);
      label(g, 'POWER', mx + 10, my + mh + 14, 10, '#e2e8f0', 'center', 800);
      if (sim.phase === 'ready') {
        const pulse = 0.6 + 0.4 * Math.sin(t / 200);
        label(g, 'Hold to power up · aim · release', PEN_W / 2, 612, 14, `rgba(255,255,255,${pulse})`, 'center', 800);
      }
    }
    if (!shooting && (sim.phase === 'runup' || sim.phase === 'flight')) {
      circle(g, ui.want.x, ui.want.y, 10, undefined, 'rgba(125,211,252,0.7)', 2);
      label(g, 'Drag the keeper to the ball', PEN_W / 2, 612, 14, 'rgba(255,255,255,0.85)', 'center', 800);
    }

    // kick tracker
    rrect(g, 10, 6, PEN_W - 20, 26, 13, 'rgba(2,6,23,0.7)');
    const n = sim.totalKicks;
    for (let i = 0; i < n; i += 1) {
      const cx = PEN_W / 2 - ((n - 1) * 26) / 2 + i * 26;
      const r = ui.results[i];
      const col = r === 'goal' || r === 'save' ? '#22c55e' : r ? '#ef4444' : 'rgba(148,163,184,0.35)';
      circle(g, cx, 19, 7, col);
      if (i === sim.kick && !r) circle(g, cx, 19, 9.5, undefined, '#f8fafc', 1.5);
      label(g, i % 2 === 0 ? '⚽' : '🧤', cx, 19, 8, '#0f172a');
    }
  },
};

export default function PenaltyKickGame(props: GameEngineProps) {
  return <TickCanvasGame {...props} game={client} />;
}
