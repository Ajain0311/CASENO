import {
  SH_GUN_X,
  SH_GUN_Y,
  SH_H,
  SH_SPECIES,
  SH_W,
  SHARK_HUNTER,
  type SharkHunterConfig,
  type SharkHunterSim,
} from '@caseno/shared/gaming';
import type { GameEngineProps } from '../../core/types';
import type { TickClientGame, TickInputTuple } from '../client-types';
import { circle, label, rrect } from '../fx';
import { TickCanvasGame } from '../TickCanvasGame';
import { ShootInputBudget } from './input-budget';

interface Ui {
  budget: ShootInputBudget;
  retX: number;
  retY: number;
  pending: { x: number; y: number; at: number } | null;
  bubbles: { x: number; y: number; r: number; s: number }[];
  weeds: { x: number; h: number; ph: number }[];
  banner: { text: string; at: number; color: string } | null;
  lastT: number;
}

/** [body, belly/accent] per species. */
const SPECIES_COL: [string, string][] = [
  ['#64748b', '#e2e8f0'],
  ['#4338ca', '#c7d2fe'],
  ['#78716c', '#e7e5e4'],
  ['#a16207', '#fef3c7'],
  ['#475569', '#f8fafc'],
  ['#f59e0b', '#fef08a'],
];
const now = () => (typeof performance !== 'undefined' ? performance.now() : 0);

function drawShark(g: CanvasRenderingContext2D, sp: number, x: number, y: number, dir: number, t: number, flash: boolean, scale = 1): void {
  const s = SH_SPECIES[sp]!;
  const L = s.rx * scale;
  const H = s.ry * scale;
  const [body, belly] = SPECIES_COL[sp]!;
  g.save();
  g.translate(x, y);
  g.scale(dir, 1);
  const tailSwing = Math.sin(t / (sp === 1 ? 60 : 110)) * H * 0.5;
  if (sp === 5) {
    // Golden grouper: round fish
    g.fillStyle = flash ? '#fff' : body;
    g.beginPath();
    g.ellipse(0, 0, L, H * 1.2, 0, 0, Math.PI * 2);
    g.fill();
    g.beginPath();
    g.moveTo(-L * 0.9, 0);
    g.lineTo(-L * 1.6, -H + tailSwing * 0.4);
    g.lineTo(-L * 1.6, H + tailSwing * 0.4);
    g.closePath();
    g.fill();
    circle(g, L * 0.5, -H * 0.25, 2.5, '#1c1917');
    g.globalAlpha = 0.6;
    circle(g, -L * 0.1, -H * 0.3, H * 0.35, belly);
    g.globalAlpha = 1;
    g.restore();
    return;
  }
  // Tail
  g.fillStyle = flash ? '#fff' : body;
  g.beginPath();
  g.moveTo(-L * 0.8, 0);
  g.lineTo(-L * 1.35, -H * 1.3 + tailSwing);
  g.lineTo(-L * 1.15, tailSwing * 0.5);
  g.lineTo(-L * 1.3, H * 0.9 + tailSwing);
  g.closePath();
  g.fill();
  // Body
  const grd = g.createLinearGradient(0, -H, 0, H);
  grd.addColorStop(0, flash ? '#fff' : body);
  grd.addColorStop(0.55, flash ? '#fff' : body);
  grd.addColorStop(0.6, flash ? '#fff' : belly);
  grd.addColorStop(1, flash ? '#fff' : belly);
  g.fillStyle = grd;
  g.beginPath();
  g.moveTo(L, H * 0.1);
  g.quadraticCurveTo(L * 0.6, -H * 1.1, -L * 0.2, -H);
  g.quadraticCurveTo(-L * 0.8, -H * 0.6, -L * 0.9, 0);
  g.quadraticCurveTo(-L * 0.6, H * 0.9, L * 0.1, H * 0.9);
  g.quadraticCurveTo(L * 0.8, H * 0.7, L, H * 0.1);
  g.fill();
  // Dorsal + pectoral fins
  g.fillStyle = flash ? '#fff' : body;
  g.beginPath();
  g.moveTo(L * 0.1, -H * 0.95);
  g.lineTo(-L * 0.15, -H * 2.0);
  g.lineTo(-L * 0.35, -H * 0.85);
  g.closePath();
  g.fill();
  g.beginPath();
  g.moveTo(L * 0.25, H * 0.5);
  g.lineTo(-L * 0.05, H * 1.5);
  g.lineTo(-L * 0.1, H * 0.6);
  g.closePath();
  g.fill();
  if (sp === 2) {
    // Hammer head
    rrect(g, L * 0.72, -H * 1.1, L * 0.22, H * 2.2, H * 0.4, flash ? '#fff' : body);
    circle(g, L * 0.83, -H * 0.95, 2, '#0f172a');
  } else {
    circle(g, L * 0.62, -H * 0.3, sp === 4 ? 3 : 2.2, '#0f172a');
    // Gills
    g.strokeStyle = 'rgba(15,23,42,0.35)';
    g.lineWidth = 1;
    for (let i = 0; i < 3; i += 1) {
      g.beginPath();
      g.moveTo(L * (0.38 - i * 0.07), -H * 0.3);
      g.lineTo(L * (0.34 - i * 0.07), H * 0.3);
      g.stroke();
    }
  }
  if (sp === 3 && !flash) {
    g.strokeStyle = 'rgba(41,37,36,0.45)';
    g.lineWidth = 2.5;
    for (let i = 0; i < 5; i += 1) {
      g.beginPath();
      g.moveTo(L * (0.2 - i * 0.2), -H * 0.85);
      g.lineTo(L * (0.12 - i * 0.2), -H * 0.1);
      g.stroke();
    }
  }
  if (sp === 4) {
    // Teeth line
    g.strokeStyle = '#f8fafc';
    g.lineWidth = 1.2;
    g.beginPath();
    for (let i = 0; i < 5; i += 1) g.lineTo(L * (0.95 - i * 0.07), H * (0.25 + (i % 2) * 0.12));
    g.stroke();
  }
  g.restore();
}

function drawDiver(g: CanvasRenderingContext2D, x: number, y: number, dir: number, t: number, fleeing: boolean): void {
  g.save();
  g.translate(x, y);
  g.scale(dir, 1);
  const kick = Math.sin(t / 120) * 5;
  // Warning halo
  g.globalAlpha = 0.35 + 0.25 * Math.sin(t / 150);
  circle(g, 0, 0, 24, undefined, fleeing ? '#fca5a5' : '#fde047', 2);
  g.globalAlpha = 1;
  rrect(g, -10, -10, 9, 6, 2, '#facc15'); // tank
  g.fillStyle = '#0f172a';
  g.beginPath();
  g.ellipse(0, -2, 15, 6, 0, 0, Math.PI * 2);
  g.fill();
  circle(g, 15, -3, 5, '#fcd34d');
  rrect(g, 15, -6, 5, 4, 1.5, '#7dd3fc');
  g.strokeStyle = '#0f172a';
  g.lineWidth = 3;
  g.beginPath();
  g.moveTo(-13, -2);
  g.lineTo(-22, -4 + kick);
  g.moveTo(-13, 1);
  g.lineTo(-22, 3 - kick);
  g.stroke();
  g.fillStyle = '#22d3ee';
  g.fillRect(-28, -7 + kick, 7, 4);
  g.fillRect(-28, 1 - kick, 7, 4);
  g.restore();
}

const client: TickClientGame<SharkHunterConfig, SharkHunterSim, Ui> = {
  def: SHARK_HUNTER,
  backdrop: '#03192b',
  initUi: () => {
    const bubbles = [];
    for (let i = 0; i < 26; i += 1) bubbles.push({ x: Math.random() * SH_W, y: Math.random() * SH_H, r: 1 + Math.random() * 3, s: 15 + Math.random() * 30 });
    const weeds = [];
    for (let i = 0; i < 12; i += 1) weeds.push({ x: 20 + i * 55 + Math.random() * 20, h: 30 + Math.random() * 40, ph: Math.random() * 6 });
    return {
      budget: new ShootInputBudget(),
      retX: SH_GUN_X,
      retY: 200,
      pending: null,
      bubbles,
      weeds,
      banner: null,
      lastT: 0,
    };
  },
  pointerDown: (sim, p, ui) => {
    ui.retX = p.x;
    ui.retY = p.y;
    ui.pending = { x: Math.round(p.x), y: Math.round(p.y), at: sim.elapsedMs };
  },
  pointerMove: (_s, p, ui) => {
    ui.retX = p.x;
    ui.retY = p.y;
  },
  keyDown: (sim, key, ui) => {
    if (key === ' ' || key === 'Enter') ui.pending = { x: Math.round(ui.retX), y: Math.round(ui.retY), at: sim.elapsedMs };
  },
  tick: (sim, ui, keys) => {
    const sp = 7;
    if (keys.has('ArrowLeft') || keys.has('a') || keys.has('A')) ui.retX = Math.max(0, ui.retX - sp);
    if (keys.has('ArrowRight') || keys.has('d') || keys.has('D')) ui.retX = Math.min(SH_W, ui.retX + sp);
    if (keys.has('ArrowUp') || keys.has('w') || keys.has('W')) ui.retY = Math.max(0, ui.retY - sp);
    if (keys.has('ArrowDown') || keys.has('s') || keys.has('S')) ui.retY = Math.min(SH_GUN_Y - 20, ui.retY + sp);
    const t = sim.elapsedMs;
    // A tap during the reel is buffered briefly so quick players are not punished.
    if (ui.pending && t - ui.pending.at > 350) ui.pending = null;
    if (!ui.pending || sim.state !== 'ready' || !ui.budget.can(t, false)) return null;
    const out: TickInputTuple[] = [[0, ui.pending.x, ui.pending.y]];
    ui.pending = null;
    return ui.budget.use(t, out);
  },
  captureKeys: ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', ' '],
  hud: (sim) => [
    { label: 'Catches', value: sim.catches, tone: 'accent' },
    { label: 'Combo', value: `x${(sim.multiplierTenths / 10).toFixed(1)}`, tone: sim.streak >= 2 ? 'good' : undefined },
    { label: 'Harpoon', value: sim.state === 'ready' ? 'READY' : sim.state === 'jammed' ? 'JAMMED' : 'REELING', tone: sim.state === 'jammed' ? 'bad' : sim.state === 'ready' ? 'good' : undefined },
  ],
  audioParams: (sim) => ({
    intensity: sim.state === 'reeling' ? 0.85 : 0.45,
    tension: sim.state === 'jammed' ? 0.9 : 0.35,
  }),
  onFx: (fx, api, _sim, ui) => {
    const x = fx.x ?? SH_W / 2;
    const y = fx.y ?? SH_H / 2;
    const pan = (x / SH_W) * 2 - 1;
    const t = now();
    switch (fx.kind) {
      case 'fire':
        api.gameSfx?.('harpoonShot', { pan });
        break;
      case 'catch': {
        const sp = fx.v ?? 0;
        api.burst(x, y, '#f87171', sp >= 3 ? 26 : 14, 150);
        api.burst(x, y, '#bae6fd', 10, 120);
        api.pop(x, y - 22, fx.text ?? '', sp >= 3 || sp === 5 ? '#fde047' : '#e0f2fe', sp >= 3 ? 22 : 17);
        api.gameSfx?.(sp >= 3 || sp === 5 ? 'comboChain' : 'sharkCapture', { pan });
        if (sp === 4) api.shake(8);
        break;
      }
      case 'wound':
        api.burst(x, y, '#fca5a5', 8, 110);
        api.pop(x, y - 16, fx.text ?? '', '#e2e8f0', 13);
        api.gameSfx?.('sharkHit', { pan });
        break;
      case 'diver':
        api.pop(x, y - 22, fx.text ?? '', '#f87171', 20);
        api.burst(x, y, '#fde047', 12, 120);
        api.shake(8);
        api.sfx('bad');
        ui.banner = { text: 'DIVER HIT — GUN JAMMED', at: t, color: '#fca5a5' };
        break;
      case 'miss':
        api.burst(x, y, '#bae6fd', 6, 60);
        api.sfx('whoosh');
        break;
      case 'ready':
        api.sfx('tick');
        break;
      case 'landed':
        api.gameSfx?.('sharkCapture', { pan });
        break;
      case 'frenzy':
        ui.banner = { text: 'FEEDING FRENZY!', at: t, color: '#fde047' };
        api.gameSfx?.('comboChain');
        break;
      case 'bigShark':
        ui.banner = { text: 'GREAT WHITE!', at: t, color: '#e0f2fe' };
        api.gameSfx?.('sharkHit');
        break;
      case 'bonus':
        api.pop(x, y, fx.text ?? '', '#86efac', 20);
        api.sfx('win');
        break;
      default:
        break;
    }
  },
  draw: (g, sim, ui, t) => {
    const dt = ui.lastT ? Math.min(0.05, (t - ui.lastT) / 1000) : 0;
    ui.lastT = t;
    const sea = g.createLinearGradient(0, 0, 0, SH_H);
    sea.addColorStop(0, '#0e7490');
    sea.addColorStop(0.45, '#075985');
    sea.addColorStop(1, '#082f49');
    g.fillStyle = sea;
    g.fillRect(0, 0, SH_W, SH_H);
    // Light rays
    g.save();
    g.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 5; i += 1) {
      const x0 = 60 + i * 140 + Math.sin(t / 2000 + i) * 30;
      g.fillStyle = 'rgba(186,230,253,0.05)';
      g.beginPath();
      g.moveTo(x0 - 20, 0);
      g.lineTo(x0 + 20, 0);
      g.lineTo(x0 + 90, SH_H);
      g.lineTo(x0 + 10, SH_H);
      g.closePath();
      g.fill();
    }
    g.restore();
    // Distant patrolling shark silhouettes & seabed ridge
    g.fillStyle = 'rgba(4, 24, 43, 0.42)';
    for (let i = 0; i < 2; i += 1) {
      const sx = ((t * (0.025 + i * 0.012) + i * 320) % (SH_W + 140)) - 70;
      const sy = 110 + i * 115 + Math.sin(t / 900 + i) * 8;
      g.beginPath();
      g.ellipse(sx, sy, 32, 8, 0, 0, Math.PI * 2);
      g.moveTo(sx - 4, sy - 6);
      g.lineTo(sx - 12, sy - 20);
      g.lineTo(sx - 18, sy - 6);
      g.fill();
    }
    g.fillStyle = 'rgba(3, 18, 32, 0.85)';
    g.beginPath();
    g.moveTo(0, SH_H);
    for (let x = 0; x <= SH_W; x += 36) {
      g.lineTo(x, SH_H - 18 - Math.sin(x * 0.03) * 8);
    }
    g.lineTo(SH_W, SH_H);
    g.closePath();
    g.fill();
    // Surface shimmer
    g.fillStyle = 'rgba(224,242,254,0.25)';
    for (let x = 0; x < SH_W; x += 32) g.fillRect(x + ((t / 40) % 32), 2 + Math.sin(t / 300 + x) * 2, 16, 2);
    // Bubbles
    for (const b of ui.bubbles) {
      b.y -= b.s * dt;
      if (b.y < -5) {
        b.y = SH_H + 5;
        b.x = Math.random() * SH_W;
      }
      circle(g, b.x + Math.sin(t / 500 + b.r) * 3, b.y, b.r, undefined, 'rgba(224,242,254,0.35)', 1);
    }
    // Seabed
    g.fillStyle = '#a16207';
    g.beginPath();
    g.moveTo(0, SH_H);
    for (let x = 0; x <= SH_W; x += 20) g.lineTo(x, SH_H - 18 - Math.sin(x * 0.03) * 6);
    g.lineTo(SH_W, SH_H);
    g.fill();
    g.fillStyle = 'rgba(253,230,138,0.35)';
    g.fillRect(0, SH_H - 8, SH_W, 8);
    g.strokeStyle = '#15803d';
    g.lineWidth = 4;
    g.lineCap = 'round';
    for (const w of ui.weeds) {
      g.beginPath();
      g.moveTo(w.x, SH_H - 14);
      g.quadraticCurveTo(w.x + Math.sin(t / 700 + w.ph) * 12, SH_H - 14 - w.h / 2, w.x + Math.sin(t / 600 + w.ph) * 8, SH_H - 14 - w.h);
      g.stroke();
    }

    // Divers and sharks
    for (const d of sim.divers) drawDiver(g, d.x, d.y, d.dir, t, d.fleeMs > 0);
    for (const k of sim.sharks) {
      if (k.hp <= 0) continue;
      drawShark(g, k.species, k.x, k.y, k.dir, t, k.flash > 0);
      const maxHp = SH_SPECIES[k.species]!.hp;
      if (maxHp > 1) {
        for (let i = 0; i < maxHp; i += 1) circle(g, k.x - (maxHp - 1) * 4 + i * 8, k.y - SH_SPECIES[k.species]!.ry * 2.2 - 6, 2.6, i < k.hp ? '#f87171' : 'rgba(15,23,42,0.5)');
      }
    }

    // Rope + harpoon
    if (sim.state === 'flying' || sim.state === 'reeling') {
      g.strokeStyle = 'rgba(254,243,199,0.8)';
      g.lineWidth = 1.5;
      g.beginPath();
      g.moveTo(SH_GUN_X, SH_GUN_Y - 10);
      const mx = (SH_GUN_X + sim.hx) / 2;
      const my = (SH_GUN_Y + sim.hy) / 2 + (sim.state === 'reeling' ? 18 : 6);
      g.quadraticCurveTo(mx, my, sim.hx, sim.hy);
      g.stroke();
      const dirX = sim.state === 'flying' ? sim.hvx : SH_GUN_X - sim.hx;
      const dirY = sim.state === 'flying' ? sim.hvy : SH_GUN_Y - sim.hy;
      const a = Math.atan2(dirY, dirX) + (sim.state === 'reeling' ? Math.PI : 0);
      g.save();
      g.translate(sim.hx, sim.hy);
      g.rotate(a);
      rrect(g, -22, -1.5, 22, 3, 1.5, '#cbd5e1');
      g.fillStyle = '#f8fafc';
      g.beginPath();
      g.moveTo(6, 0);
      g.lineTo(-4, -5);
      g.lineTo(-2, 0);
      g.lineTo(-4, 5);
      g.closePath();
      g.fill();
      g.restore();
      if (sim.hauling >= 0) drawShark(g, sim.hauling, sim.hx, sim.hy + 8, -1, t, false, 0.7);
    }

    // Gun mount
    const ready = sim.state === 'ready';
    const ang = ready ? Math.atan2(ui.retY - SH_GUN_Y, ui.retX - SH_GUN_X) : Math.atan2(sim.aimY, sim.aimX);
    rrect(g, SH_GUN_X - 34, SH_GUN_Y - 6, 68, 22, 10, '#1e293b', '#475569', 2);
    g.save();
    g.translate(SH_GUN_X, SH_GUN_Y - 6);
    g.rotate(Math.min(-0.15, Math.max(-Math.PI + 0.15, ang)));
    rrect(g, 0, -6, 38, 12, 5, '#334155', '#94a3b8', 1.5);
    if (ready) {
      g.fillStyle = '#f8fafc';
      g.beginPath();
      g.moveTo(46, 0);
      g.lineTo(36, -5);
      g.lineTo(36, 5);
      g.closePath();
      g.fill();
    }
    g.restore();
    const ringCol = sim.state === 'jammed' ? '#f87171' : ready ? '#4ade80' : '#fbbf24';
    circle(g, SH_GUN_X, SH_GUN_Y - 6, 11, '#0f172a', ringCol, 3);
    if (sim.state === 'jammed') label(g, 'JAMMED', SH_GUN_X, SH_GUN_Y - 36, 13, '#fca5a5', 'center', 900);

    // Reticle
    circle(g, ui.retX, ui.retY, 12, undefined, ready ? 'rgba(254,240,138,0.85)' : 'rgba(148,163,184,0.5)', 1.5);
    g.strokeStyle = ready ? 'rgba(254,240,138,0.85)' : 'rgba(148,163,184,0.5)';
    g.beginPath();
    g.moveTo(ui.retX - 18, ui.retY);
    g.lineTo(ui.retX - 6, ui.retY);
    g.moveTo(ui.retX + 6, ui.retY);
    g.lineTo(ui.retX + 18, ui.retY);
    g.moveTo(ui.retX, ui.retY - 18);
    g.lineTo(ui.retX, ui.retY - 6);
    g.stroke();

    if (sim.streak >= 2) label(g, `STREAK ${sim.streak}  x${(sim.multiplierTenths / 10).toFixed(1)}`, 14, SH_H - 34, 14, '#fde047', 'left', 900);
    if (ui.banner) {
      const age = (t - ui.banner.at) / 1600;
      if (age >= 1) ui.banner = null;
      else {
        g.globalAlpha = Math.min(1, (1 - age) * 2);
        label(g, ui.banner.text, SH_W / 2, 60, 24, ui.banner.color, 'center', 900);
        g.globalAlpha = 1;
      }
    }
    if (sim.shots === 0) label(g, 'Tap to fire the harpoon · lead moving sharks · avoid divers', SH_W / 2, SH_H - 50, 14, 'rgba(224,242,254,0.9)', 'center', 800);
  },
};

export default function SharkHunterGame(props: GameEngineProps) {
  return <TickCanvasGame {...props} game={client} />;
}
