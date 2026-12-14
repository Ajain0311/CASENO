import {
  AA_ALIEN_H,
  AA_ALIEN_W,
  AA_BUNKER_COLS,
  AA_BUNKER_CW,
  AA_BUNKER_ROWS,
  AA_BUNKER_Y,
  AA_CANNON_W,
  AA_CANNON_Y,
  AA_H,
  AA_UFO_Y,
  AA_W,
  ALIEN_ATTACK,
  type AlienAttackAlien,
  type AlienAttackConfig,
  type AlienAttackSim,
} from '@caseno/shared/gaming';
import type { GameEngineProps } from '../../core/types';
import type { TickClientGame, TickInputTuple } from '../client-types';
import { circle, label, rrect, vgrad } from '../fx';
import { TickCanvasGame } from '../TickCanvasGame';
import { ShootInputBudget } from './input-budget';

interface Ui {
  stars: { x: number; y: number; r: number; tw: number }[];
  budget: ShootInputBudget;
  wantX: number;
  sentX: number;
  lastMoveMs: number;
  pressed: boolean;
  keyFire: boolean;
  sentFire: boolean;
  keySteer: boolean;
  banner: { text: string; at: number } | null;
  hitFlash: number;
  lastStepSfx: number;
  lastBunkerSfx: number;
}

const TYPE_COLORS = ['#c084fc', '#22d3ee', '#84cc16'];
const ground = AA_CANNON_Y + 18;
const now = () => (typeof performance !== 'undefined' ? performance.now() : 0);

function drawAlien(g: CanvasRenderingContext2D, a: AlienAttackAlien, frame: number, t: number): void {
  const col = TYPE_COLORS[a.type]!;
  const x = a.x;
  const y = a.y;
  const w = AA_ALIEN_W;
  const h = AA_ALIEN_H;
  g.save();
  if (a.mode === 1) {
    g.shadowColor = col;
    g.shadowBlur = 14;
  }
  if (a.type === 0) {
    // Squid: dome head with wiggling tentacles
    const grd = g.createRadialGradient(x - 4, y - 6, 2, x, y - 2, w / 2);
    grd.addColorStop(0, '#f5d0fe');
    grd.addColorStop(1, col);
    g.fillStyle = grd;
    g.beginPath();
    g.ellipse(x, y - 2, w / 2 - 3, h / 2, 0, Math.PI, 0);
    g.lineTo(x + w / 2 - 3, y + 2);
    g.lineTo(x - w / 2 + 3, y + 2);
    g.closePath();
    g.fill();
    g.strokeStyle = col;
    g.lineWidth = 3;
    g.lineCap = 'round';
    for (let i = -1; i <= 1; i += 1) {
      const sway = (frame ? 3 : -3) * (i === 0 ? -1 : 1);
      g.beginPath();
      g.moveTo(x + i * 8, y + 2);
      g.quadraticCurveTo(x + i * 8 + sway, y + 8, x + i * 9 - sway, y + h / 2 + 2);
      g.stroke();
    }
    circle(g, x - 5, y - 4, 3, '#1e1b4b');
    circle(g, x + 5, y - 4, 3, '#1e1b4b');
  } else if (a.type === 1) {
    // Crab drone: angular hull with opening pincers
    g.fillStyle = col;
    g.beginPath();
    g.moveTo(x - 9, y - h / 2 + 2);
    g.lineTo(x + 9, y - h / 2 + 2);
    g.lineTo(x + 12, y + 4);
    g.lineTo(x - 12, y + 4);
    g.closePath();
    g.fill();
    const open = frame ? 0.5 : 0.15;
    g.strokeStyle = '#a5f3fc';
    g.lineWidth = 3;
    g.lineCap = 'round';
    for (const s of [-1, 1]) {
      g.beginPath();
      g.moveTo(x + s * 11, y);
      g.lineTo(x + s * 15, y + 6);
      g.lineTo(x + s * (15 - open * 10), y + 11);
      g.stroke();
    }
    rrect(g, x - 6, y - 6, 12, 5, 2, '#0e7490');
    circle(g, x, y - 3.5, 2, frame ? '#fef08a' : '#fde047');
    g.fillStyle = '#155e75';
    g.fillRect(x - 8, y + 4, 3, 5);
    g.fillRect(x + 5, y + 4, 3, 5);
  } else {
    // Blob: single big eye and antennae
    const wob = frame ? 1.5 : -1.5;
    const grd = g.createRadialGradient(x - 4, y - 4, 2, x, y, w / 2);
    grd.addColorStop(0, '#d9f99d');
    grd.addColorStop(1, col);
    g.fillStyle = grd;
    g.beginPath();
    g.ellipse(x, y + 1, w / 2 - 2 + wob, h / 2 - wob * 0.5, 0, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = col;
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(x - 5, y - h / 2 + 3);
    g.lineTo(x - 9, y - h / 2 - 4);
    g.moveTo(x + 5, y - h / 2 + 3);
    g.lineTo(x + 9, y - h / 2 - 4);
    g.stroke();
    circle(g, x - 9, y - h / 2 - 4, 2.2, '#fde047');
    circle(g, x + 9, y - h / 2 - 4, 2.2, '#fde047');
    circle(g, x, y, 6, '#f7fee7');
    const look = Math.sin(t / 400 + a.id) * 2;
    circle(g, x + look, y + 1, 3, '#14532d');
  }
  g.restore();
}

const client: TickClientGame<AlienAttackConfig, AlienAttackSim, Ui> = {
  def: ALIEN_ATTACK,
  backdrop: '#0a0618',
  initUi: () => {
    const stars = [];
    for (let i = 0; i < 90; i += 1) stars.push({ x: Math.random() * AA_W, y: Math.random() * 480, r: Math.random() * 1.3 + 0.3, tw: Math.random() * 6 });
    return {
      stars,
      budget: new ShootInputBudget(),
      wantX: AA_W / 2,
      sentX: AA_W / 2,
      lastMoveMs: -1000,
      pressed: false,
      keyFire: false,
      sentFire: false,
      keySteer: false,
      banner: null,
      hitFlash: 0,
      lastStepSfx: 0,
      lastBunkerSfx: 0,
    };
  },
  // Handlers record intent only; tick() emits budgeted inputs.
  pointerDown: (_s, p, ui) => {
    ui.pressed = true;
    ui.wantX = Math.round(p.x);
  },
  pointerMove: (_s, p, ui) => {
    if (ui.pressed) ui.wantX = Math.round(p.x);
  },
  pointerUp: (_s, _p, ui) => {
    ui.pressed = false;
  },
  keyDown: (_s, key, ui) => {
    if (key === ' ' || key === 'ArrowUp' || key === 'w' || key === 'W') ui.keyFire = true;
  },
  keyUp: (_s, key, ui) => {
    if (key === ' ' || key === 'ArrowUp' || key === 'w' || key === 'W') ui.keyFire = false;
  },
  tick: (sim, ui, keys) => {
    const left = keys.has('ArrowLeft') || keys.has('a') || keys.has('A');
    const right = keys.has('ArrowRight') || keys.has('d') || keys.has('D');
    if (left !== right) {
      ui.keySteer = true;
      ui.wantX = left ? AA_CANNON_W / 2 : AA_W - AA_CANNON_W / 2;
    } else if (ui.keySteer) {
      ui.keySteer = false;
      ui.wantX = Math.round(sim.cannonX);
    }
    const t = sim.elapsedMs;
    const out: TickInputTuple[] = [];
    const wantFire = ui.pressed || ui.keyFire;
    if (wantFire !== ui.sentFire && ui.budget.can(t, false)) {
      ui.sentFire = wantFire;
      out.push([wantFire ? 1 : 2]);
    }
    const urgent = ui.wantX !== ui.sentX && !ui.pressed; // key press/release: send right away
    if (
      (Math.abs(ui.wantX - ui.sentX) >= 6 || (urgent && ui.wantX !== ui.sentX)) &&
      (urgent || t - ui.lastMoveMs >= 80) &&
      ui.budget.can(t, !urgent, out.length + 1)
    ) {
      ui.sentX = ui.wantX;
      ui.lastMoveMs = t;
      out.push([0, ui.wantX]);
    }
    return out.length ? ui.budget.use(t, out) : null;
  },
  captureKeys: ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', ' '],
  hud: (sim) => [
    { label: 'Wave', value: sim.wave, tone: 'accent' },
    { label: 'Lives', value: sim.lives, tone: sim.lives <= 1 ? 'bad' : 'good' },
    { label: 'Aliens', value: sim.alive },
  ],
  onFx: (fx, api, _sim, ui) => {
    const x = fx.x ?? AA_W / 2;
    const y = fx.y ?? 300;
    const pan = (x / AA_W) * 2 - 1;
    const t = now();
    switch (fx.kind) {
      case 'shoot':
        api.gameSfx?.('blasterFire', { pan });
        break;
      case 'kill':
        api.burst(x, y, TYPE_COLORS[fx.v ?? 0] ?? '#fff', 14, 170);
        api.pop(x, y - 12, fx.text ?? '', '#fef9c3', 15);
        api.gameSfx?.('alienHit', { pan });
        break;
      case 'bunker':
        api.burst(x, y, '#4ade80', 4, 70);
        if (t - ui.lastBunkerSfx > 120) {
          ui.lastBunkerSfx = t;
          api.sfx('tap');
        }
        break;
      case 'cancel':
        api.burst(x, y, '#fde68a', 6, 80);
        api.sfx('pop');
        break;
      case 'hit':
      case 'crash':
        ui.hitFlash = t;
        api.burst(x, fx.kind === 'hit' ? AA_CANNON_Y : y, '#f97316', 30, 230);
        api.shake(10);
        api.sfx('boom');
        break;
      case 'dead':
      case 'invaded':
        api.shake(18);
        api.sfx('lose');
        if (fx.kind === 'invaded') ui.banner = { text: 'INVADED!', at: t };
        break;
      case 'wave':
        ui.banner = { text: fx.text ?? '', at: t };
        api.gameSfx?.('alienVocal');
        break;
      case 'cleared':
        api.pop(x, y, fx.text ?? '', '#fde047', 22);
        api.sfx('great');
        break;
      case 'ufo':
        api.gameSfx?.('ufoSweep', { pan });
        break;
      case 'ufoHit':
        api.burst(x, y, '#f43f5e', 30, 220);
        api.burst(x, y, '#fde047', 16, 160);
        api.pop(x, y + 16, fx.text ?? '', '#fde047', 24);
        api.gameSfx?.('alienVocal', { pan, pitchShift: 1.25 });
        break;
      case 'dive':
        api.sfx('drop');
        break;
      case 'step':
        if (t - ui.lastStepSfx > 150) {
          ui.lastStepSfx = t;
          api.sfx('tick');
        }
        break;
      default:
        break;
    }
  },
  draw: (g, sim, ui, t) => {
    vgrad(g, AA_W, AA_H, '#120a2e', '#1e1036');
    const glow = g.createRadialGradient(AA_W / 2, AA_H + 40, 20, AA_W / 2, AA_H + 40, 360);
    glow.addColorStop(0, 'rgba(236,72,153,0.32)');
    glow.addColorStop(1, 'rgba(236,72,153,0)');
    g.fillStyle = glow;
    g.fillRect(0, 0, AA_W, AA_H);
    for (const s of ui.stars) {
      g.globalAlpha = 0.35 + 0.65 * Math.abs(Math.sin(t / 1000 + s.tw));
      g.fillStyle = '#f5f3ff';
      g.fillRect(s.x, s.y, s.r, s.r);
    }
    g.globalAlpha = 1;
    // Distant alien ringed moon
    circle(g, AA_W * 0.82, 74, 28, 'rgba(192, 132, 252, 0.22)', 'rgba(216, 180, 254, 0.35)', 1.5);
    g.strokeStyle = 'rgba(244, 114, 182, 0.25)';
    g.lineWidth = 2.5;
    g.beginPath();
    g.ellipse(AA_W * 0.82, 74, 46, 10, -0.25, 0, Math.PI * 2);
    g.stroke();
    // Distant hills + bioluminescent alien flora
    g.fillStyle = '#1b1240';
    g.beginPath();
    g.moveTo(0, ground - 30);
    for (let x = 0; x <= AA_W; x += 40) g.lineTo(x, ground - 30 - 18 * Math.abs(Math.sin(x * 0.013 + 1)));
    g.lineTo(AA_W, ground);
    g.lineTo(0, ground);
    g.fill();
    for (const fx of [36, 118, 268, 396, 488]) {
      const sway = Math.sin(t * 0.002 + fx) * 4;
      g.strokeStyle = 'rgba(52, 211, 153, 0.5)';
      g.lineWidth = 2.5;
      g.beginPath();
      g.moveTo(fx, ground);
      g.quadraticCurveTo(fx + sway, ground - 16, fx + sway * 1.4, ground - 26);
      g.stroke();
      circle(g, fx + sway * 1.4, ground - 26, 3.2, 'rgba(110, 231, 183, 0.75)');
    }
    rrect(g, 0, ground, AA_W, AA_H - ground, 0, '#0f0a24');
    g.fillStyle = '#a855f7';
    g.fillRect(0, ground, AA_W, 2);

    // Bunkers
    for (const b of sim.bunkers) {
      for (let r = 0; r < AA_BUNKER_ROWS; r += 1) {
        for (let c = 0; c < AA_BUNKER_COLS; c += 1) {
          if (!b.cells[r * AA_BUNKER_COLS + c]) continue;
          g.fillStyle = r < 2 ? '#86efac' : '#22c55e';
          g.fillRect(b.x + c * AA_BUNKER_CW, AA_BUNKER_Y + r * AA_BUNKER_CW, AA_BUNKER_CW, AA_BUNKER_CW);
        }
      }
    }

    // UFO + pulsing scanner beam
    if (sim.ufo) {
      const u = sim.ufo;
      g.fillStyle = `rgba(244, 63, 94, ${0.08 + 0.05 * Math.sin(t * 0.01)})`;
      g.beginPath();
      g.moveTo(u.x - 10, AA_UFO_Y + 6);
      g.lineTo(u.x + 10, AA_UFO_Y + 6);
      g.lineTo(u.x + 26, AA_UFO_Y + 64);
      g.lineTo(u.x - 26, AA_UFO_Y + 64);
      g.closePath();
      g.fill();
      g.save();
      g.shadowColor = '#f43f5e';
      g.shadowBlur = 16;
      const grd = g.createLinearGradient(0, AA_UFO_Y - 10, 0, AA_UFO_Y + 10);
      grd.addColorStop(0, '#fda4af');
      grd.addColorStop(1, '#9f1239');
      g.fillStyle = grd;
      g.beginPath();
      g.ellipse(u.x, AA_UFO_Y + 2, 22, 8, 0, 0, Math.PI * 2);
      g.fill();
      g.restore();
      g.fillStyle = 'rgba(186,230,253,0.85)';
      g.beginPath();
      g.ellipse(u.x, AA_UFO_Y - 3, 10, 8, 0, Math.PI, 0);
      g.fill();
      for (let i = -2; i <= 2; i += 1) circle(g, u.x + i * 8, AA_UFO_Y + 3, 1.8, (Math.floor(t / 120) + i) % 2 ? '#fde047' : '#fff');
      label(g, '?', u.x, AA_UFO_Y - 18, 12, '#fecdd3', 'center', 900);
    }

    // Aliens
    for (const a of sim.aliens) if (a.alive) drawAlien(g, a, sim.frame, t);

    // Shots
    g.globalCompositeOperation = 'lighter';
    for (const s of sim.shots) {
      rrect(g, s.x - 2, s.y - 9, 4, 14, 2, '#fde047');
      rrect(g, s.x - 4, s.y - 11, 8, 18, 4, 'rgba(253,224,71,0.25)');
    }
    for (const e of sim.alienShots) {
      if (e.kind === 1) {
        g.strokeStyle = '#fb923c';
        g.lineWidth = 3;
        g.beginPath();
        g.moveTo(e.x - 3, e.y - 9);
        g.lineTo(e.x + 3, e.y - 4);
        g.lineTo(e.x - 3, e.y + 1);
        g.lineTo(e.x + 3, e.y + 6);
        g.stroke();
      } else {
        circle(g, e.x, e.y, 6, 'rgba(244,63,94,0.3)');
        circle(g, e.x, e.y, 3, '#fecdd3');
      }
    }
    g.globalCompositeOperation = 'source-over';

    // Cannon
    const blink = sim.invulnMs > 0 && Math.floor(t / 100) % 2 === 0;
    if (!blink) {
      const cx = sim.cannonX;
      const cy = AA_CANNON_Y;
      g.save();
      g.shadowColor = '#38bdf8';
      g.shadowBlur = 12;
      const body = g.createLinearGradient(0, cy - 4, 0, cy + 12);
      body.addColorStop(0, '#7dd3fc');
      body.addColorStop(1, '#0369a1');
      rrect(g, cx - AA_CANNON_W / 2, cy, AA_CANNON_W, 12, 5, body);
      g.restore();
      rrect(g, cx - 9, cy - 7, 18, 9, 4, '#bae6fd');
      rrect(g, cx - 2.5, cy - 15, 5, 10, 2, sim.firing ? '#fde047' : '#e0f2fe');
    }

    // Lives
    for (let i = 0; i < sim.lives; i += 1) rrect(g, 12 + i * 24, AA_H - 14, 18, 7, 3, '#38bdf8');

    // Hit flash
    const hf = (t - ui.hitFlash) / 250;
    if (hf >= 0 && hf < 1) {
      g.globalAlpha = 0.3 * (1 - hf);
      g.fillStyle = '#f97316';
      g.fillRect(0, 0, AA_W, AA_H);
      g.globalAlpha = 1;
    }

    if (ui.banner) {
      const age = (t - ui.banner.at) / 1600;
      if (age >= 1) ui.banner = null;
      else {
        g.globalAlpha = Math.min(1, (1 - age) * 2);
        label(g, ui.banner.text, AA_W / 2, 330, 32, ui.banner.text === 'INVADED!' ? '#f43f5e' : '#e9d5ff', 'center', 900);
        g.globalAlpha = 1;
      }
    }
    if (sim.elapsedMs < 2500) label(g, 'Drag to move · hold to fire', AA_W / 2, 470, 15, 'rgba(233,213,255,0.85)', 'center', 800);
  },
};

export default function AlienAttackGame(props: GameEngineProps) {
  return <TickCanvasGame {...props} game={client} />;
}
