import {
  SB_H,
  SB_REACH,
  SB_SHIP_W,
  SB_SUBS,
  SB_SURFACE,
  SB_W,
  SUBMARINE_BATTLE,
  type SubmarineBattleConfig,
  type SubmarineBattleSim,
  type SubmarineBattleSub,
} from '@caseno/shared/gaming';
import type { GameEngineProps } from '../../core/types';
import type { TickClientGame, TickInputTuple } from '../client-types';
import { circle, drawAmbientParticles, drawLightRays, label, rrect } from '../fx';
import { TickCanvasGame } from '../TickCanvasGame';
import { ShootInputBudget } from './input-budget';

interface Ui {
  budget: ShootInputBudget;
  steeringPointer: number | null;
  wantX: number;
  sentX: number;
  lastSteerMs: number;
  keySteer: boolean;
  depth: number;
  hoverX: number;
  hoverY: number;
  hover: boolean;
  pending: { x: number; y: number; at: number } | null;
  banner: { text: string; at: number; color: string } | null;
  hitFlash: number;
  clouds: { x: number; y: number; s: number }[];
}

const SUB_COL = ['#0d9488', '#b91c1c', '#ca8a04', '#7c3aed'];
const now = () => (typeof performance !== 'undefined' ? performance.now() : 0);

function drawSub(g: CanvasRenderingContext2D, s: SubmarineBattleSub, t: number): void {
  const k = SB_SUBS[s.kind]!;
  g.save();
  g.translate(s.x, s.y);
  g.scale(s.dir, 1);
  const flash = s.flash > 0;
  const hull = g.createLinearGradient(0, -k.ry, 0, k.ry);
  hull.addColorStop(0, flash ? '#fff' : '#475569');
  hull.addColorStop(1, flash ? '#e2e8f0' : '#0f172a');
  g.fillStyle = hull;
  g.beginPath();
  g.ellipse(0, 0, k.rx, k.ry, 0, 0, Math.PI * 2);
  g.fill();
  // Conning tower
  rrect(g, -k.rx * 0.15, -k.ry - 9, k.rx * 0.45, 10, 3, flash ? '#fff' : '#334155');
  g.fillStyle = '#94a3b8';
  g.fillRect(k.rx * 0.05, -k.ry - 15, 2, 7);
  // Kind stripe and portholes
  g.fillStyle = SUB_COL[s.kind]!;
  g.fillRect(-k.rx * 0.7, -2, k.rx * 1.3, 4);
  for (let i = 0; i < 3; i += 1) circle(g, -k.rx * 0.35 + i * k.rx * 0.32, -k.ry * 0.35, 1.8, '#fde68a');
  // Propeller
  g.strokeStyle = '#94a3b8';
  g.lineWidth = 2;
  const blade = Math.sin(t / 40) * 6;
  g.beginPath();
  g.moveTo(-k.rx - 2, -blade);
  g.lineTo(-k.rx - 2, blade);
  g.stroke();
  g.restore();
  if (k.hp > 1) for (let i = 0; i < k.hp; i += 1) circle(g, s.x - (k.hp - 1) * 4 + i * 8, s.y - k.ry - 22, 2.5, i < s.hp ? '#f87171' : 'rgba(15,23,42,0.6)');
}

function drawShip(g: CanvasRenderingContext2D, x: number, t: number): void {
  const y = SB_SURFACE;
  const bob = Math.sin(t / 400) * 1.5;
  g.save();
  g.translate(x, y + bob);
  g.fillStyle = '#334155';
  g.beginPath();
  g.moveTo(-SB_SHIP_W / 2, -10);
  g.lineTo(SB_SHIP_W / 2 + 6, -10);
  g.lineTo(SB_SHIP_W / 2 - 4, 4);
  g.lineTo(-SB_SHIP_W / 2 + 4, 4);
  g.closePath();
  g.fill();
  g.fillStyle = '#b91c1c';
  g.fillRect(-SB_SHIP_W / 2 + 4, 0, SB_SHIP_W - 6, 3);
  rrect(g, -12, -24, 22, 14, 3, '#64748b');
  rrect(g, -6, -32, 12, 9, 2, '#94a3b8');
  circle(g, -2, -19, 2, '#fde68a');
  circle(g, 6, -19, 2, '#fde68a');
  rrect(g, 14, -22, 8, 12, 2, '#475569');
  // Charge racks at both ends
  for (const sx of [-SB_SHIP_W / 2 + 6, SB_SHIP_W / 2 - 10]) {
    circle(g, sx, -13, 3.5, '#1e293b', '#94a3b8', 1);
  }
  g.restore();
  // Smoke
  for (let i = 0; i < 4; i += 1) {
    const age = ((t / 700 + i * 0.25) % 1);
    g.globalAlpha = 0.35 * (1 - age);
    circle(g, x + 18 - age * 30, y - 26 - age * 30, 4 + age * 8, '#cbd5e1');
  }
  g.globalAlpha = 1;
}

const client: TickClientGame<SubmarineBattleConfig, SubmarineBattleSim, Ui> = {
  def: SUBMARINE_BATTLE,
  backdrop: '#06121f',
  initUi: () => {
    const clouds = [];
    for (let i = 0; i < 5; i += 1) clouds.push({ x: Math.random() * SB_W, y: 14 + Math.random() * 40, s: 0.6 + Math.random() * 0.8 });
    return {
      budget: new ShootInputBudget(),
      steeringPointer: null,
      wantX: SB_W / 2,
      sentX: SB_W / 2,
      lastSteerMs: -1000,
      keySteer: false,
      depth: 220,
      hoverX: SB_W / 2,
      hoverY: 220,
      hover: false,
      pending: null,
      banner: null,
      hitFlash: -Infinity,
      clouds,
    };
  },
  pointerDown: (sim, p, ui) => {
    if (p.y < SB_SURFACE - 4) {
      if (ui.steeringPointer !== null) return;
      ui.steeringPointer = p.id;
      ui.wantX = Math.round(p.x);
      return;
    }
    ui.depth = Math.max(SB_SURFACE + 16, Math.min(SB_H - 14, p.y));
    ui.pending = { x: Math.round(p.x), y: Math.round(p.y), at: sim.elapsedMs };
  },
  pointerMove: (_s, p, ui) => {
    ui.hoverX = p.x;
    ui.hoverY = p.y;
    ui.hover = p.y > SB_SURFACE + 4;
    if (ui.steeringPointer === p.id) ui.wantX = Math.round(p.x);
  },
  pointerUp: (_s, p, ui) => {
    if (ui.steeringPointer === p.id) ui.steeringPointer = null;
  },
  keyDown: (sim, key, ui) => {
    const x = Math.round(sim.shipX);
    const y = Math.round(ui.depth);
    if (key === ' ' || key === 'Enter') ui.pending = { x, y, at: sim.elapsedMs };
    else if (key === 'z' || key === 'Z') ui.pending = { x: x - 130, y, at: sim.elapsedMs };
    else if (key === 'x' || key === 'X') ui.pending = { x: x + 130, y, at: sim.elapsedMs };
  },
  tick: (sim, ui, keys) => {
    if (keys.has('ArrowUp') || keys.has('w') || keys.has('W')) ui.depth = Math.max(SB_SURFACE + 16, ui.depth - 4);
    if (keys.has('ArrowDown') || keys.has('s') || keys.has('S')) ui.depth = Math.min(SB_H - 14, ui.depth + 4);
    const left = keys.has('ArrowLeft') || keys.has('a') || keys.has('A');
    const right = keys.has('ArrowRight') || keys.has('d') || keys.has('D');
    let urgent = false;
    if (left !== right) {
      const w = left ? SB_SHIP_W / 2 : SB_W - SB_SHIP_W / 2;
      if (!ui.keySteer || ui.wantX !== w) urgent = true;
      ui.keySteer = true;
      ui.wantX = w;
    } else if (ui.keySteer) {
      ui.keySteer = false;
      ui.wantX = Math.round(sim.shipX);
      urgent = true;
    }
    const t = sim.elapsedMs;
    if (ui.pending && t - ui.pending.at > 300) ui.pending = null;
    const out: TickInputTuple[] = [];
    if (ui.pending && sim.canDrop && ui.budget.can(t, false)) {
      out.push([0, Math.max(0, Math.min(SB_W, ui.pending.x)), Math.max(0, Math.min(SB_H, ui.pending.y))]);
      ui.pending = null;
    }
    if (
      ui.wantX !== ui.sentX &&
      (urgent || (Math.abs(ui.wantX - ui.sentX) >= 8 && t - ui.lastSteerMs >= 80)) &&
      ui.budget.can(t, !urgent, out.length + 1)
    ) {
      out.push([1, Math.max(0, Math.min(SB_W, ui.wantX))]);
      ui.sentX = ui.wantX;
      ui.lastSteerMs = t;
    }
    return out.length ? ui.budget.use(t, out) : null;
  },
  captureKeys: ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', ' '],
  hud: (sim) => [
    { label: 'Hull', value: `${sim.hull}/${sim.hullMax}`, tone: sim.hull <= 2 ? 'bad' : 'good' },
    { label: 'Subs', value: sim.kills, tone: 'accent' },
    { label: 'Rack', value: sim.canDrop ? 'READY' : '…' },
  ],
  onFx: (fx, api, _sim, ui) => {
    const x = fx.x ?? SB_W / 2;
    const y = fx.y ?? 200;
    const pan = (x / SB_W) * 2 - 1;
    const t = now();
    switch (fx.kind) {
      case 'drop':
        api.gameSfx?.('torpedoLaunch', { pan });
        break;
      case 'splash':
        api.burst(x, y, '#e0f2fe', 10, 120);
        api.sfx('drop');
        break;
      case 'blast':
        api.burst(x, y, (fx.v ?? 0) > 0 ? '#fdba74' : '#bae6fd', (fx.v ?? 0) > 0 ? 18 : 14, 170);
        api.gameSfx?.('hullImpact', { pan });
        api.shake((fx.v ?? 0) > 0 ? 7 : 4);
        break;
      case 'sunkSub':
        api.burst(x, y, SUB_COL[fx.v ?? 0] ?? '#fff', 22, 200);
        api.pop(x, y - 20, fx.text ?? '', (fx.text ?? '').includes('CHAIN') ? '#fde047' : '#e0f2fe', (fx.text ?? '').includes('CHAIN') ? 20 : 16);
        api.gameSfx?.('targetSunk', { pan });
        break;
      case 'dent':
        api.pop(x, y - 16, fx.text ?? '', '#cbd5e1', 13);
        api.gameSfx?.('hullImpact', { pan, volumeScale: 0.7 });
        break;
      case 'defuse':
        api.pop(x, y - 12, fx.text ?? '', '#86efac', 13);
        api.gameSfx?.('sonarPing', { pan });
        break;
      case 'torpedo':
        api.gameSfx?.('sonarPing', { pan, volumeScale: 0.8 });
        break;
      case 'mine':
        api.gameSfx?.('sonarPing', { pan, pitchShift: 0.85 });
        break;
      case 'fizz':
        api.burst(x, y, '#e0f2fe', 6, 70);
        break;
      case 'shipHit':
        ui.hitFlash = t;
        api.burst(x, y, '#f97316', 26, 200);
        api.shake(12);
        api.gameSfx?.('hullImpact', { pan });
        break;
      case 'shipSunk':
        ui.banner = { text: 'SHIP LOST', at: t, color: '#f87171' };
        api.shake(18);
        api.sfx('lose');
        break;
      case 'bonus':
        api.pop(x, y + 20, fx.text ?? '', '#86efac', 20);
        api.sfx('win');
        break;
      default:
        break;
    }
  },
  draw: (g, sim, ui, t) => {
    // Sky
    const sky = g.createLinearGradient(0, 0, 0, SB_SURFACE);
    sky.addColorStop(0, '#1e3a8a');
    sky.addColorStop(1, '#f59e0b');
    g.fillStyle = sky;
    g.fillRect(0, 0, SB_W, SB_SURFACE);
    circle(g, 520, SB_SURFACE - 6, 26, 'rgba(254,215,170,0.9)');
    for (const c of ui.clouds) {
      const cx = (((c.x + t / (60 / c.s)) % (SB_W + 120)) + SB_W + 120) % (SB_W + 120) - 60;
      g.fillStyle = 'rgba(255,237,213,0.45)';
      g.beginPath();
      g.ellipse(cx, c.y, 30 * c.s, 9 * c.s, 0, 0, Math.PI * 2);
      g.ellipse(cx + 18 * c.s, c.y - 5, 18 * c.s, 8 * c.s, 0, 0, Math.PI * 2);
      g.fill();
    }
    // Sea
    const sea = g.createLinearGradient(0, SB_SURFACE, 0, SB_H);
    sea.addColorStop(0, '#0e7490');
    sea.addColorStop(0.5, '#0c4a6e');
    sea.addColorStop(1, '#082032');
    g.fillStyle = sea;
    g.fillRect(0, SB_SURFACE, SB_W, SB_H - SB_SURFACE);
    g.save();
    g.beginPath();
    g.rect(0, SB_SURFACE, SB_W, SB_H - SB_SURFACE);
    g.clip();
    drawLightRays(g, SB_W, SB_H, t, 'rgba(125,211,252,0.05)', 5);
    drawAmbientParticles(g, SB_W, SB_H, t, 14, 'rgba(186,230,253,0.22)');
    g.restore();
    // Animated ocean surface wave
    g.strokeStyle = 'rgba(224,242,254,0.55)';
    g.lineWidth = 2;
    g.beginPath();
    for (let x = 0; x <= SB_W; x += 20) {
      const wy = SB_SURFACE + Math.sin(x * 0.04 + t * 0.004) * 2;
      if (x === 0) g.moveTo(x, wy);
      else g.lineTo(x, wy);
    }
    g.stroke();
    // Depth gauge
    for (let d = 1; d <= 3; d += 1) {
      const y = SB_SURFACE + d * 90;
      g.fillStyle = 'rgba(186,230,253,0.15)';
      g.fillRect(0, y, 14, 1);
      label(g, `${d * 100}m`, 18, y, 9, 'rgba(186,230,253,0.4)', 'left', 700);
    }
    // Seabed + underwater rock & kelp silhouettes
    g.fillStyle = '#1c1917';
    g.beginPath();
    g.moveTo(0, SB_H);
    for (let x = 0; x <= SB_W; x += 32) g.lineTo(x, SB_H - 8 - Math.abs(Math.sin(x * 0.02)) * 8);
    g.lineTo(SB_W, SB_H);
    g.fill();
    g.strokeStyle = 'rgba(20, 184, 166, 0.38)';
    g.lineWidth = 3;
    for (const kx of [52, 175, 340, 480, 565]) {
      const sway = Math.sin(t * 0.002 + kx) * 6;
      g.beginPath();
      g.moveTo(kx, SB_H - 8);
      g.quadraticCurveTo(kx + sway, SB_H - 26, kx + sway * 1.4, SB_H - 42);
      g.stroke();
    }

    // Throw range on the surface
    g.fillStyle = 'rgba(253,224,71,0.12)';
    g.fillRect(sim.shipX - SB_REACH, SB_SURFACE - 2, SB_REACH * 2, 4);

    // Aim preview
    if (ui.hover && !sim.over) {
      const lx = sim.throwX(ui.hoverX);
      const dy = Math.max(SB_SURFACE + 16, Math.min(SB_H - 14, ui.hoverY));
      g.setLineDash([4, 6]);
      g.strokeStyle = sim.canDrop ? 'rgba(253,224,71,0.55)' : 'rgba(148,163,184,0.35)';
      g.lineWidth = 1.5;
      g.beginPath();
      g.moveTo(lx, SB_SURFACE);
      g.lineTo(lx, dy);
      g.stroke();
      g.setLineDash([]);
      circle(g, lx, dy, 42, 'rgba(253,224,71,0.06)', sim.canDrop ? 'rgba(253,224,71,0.5)' : 'rgba(148,163,184,0.3)', 1);
    }
    // Keyboard depth marker
    rrect(g, sim.shipX - 10, ui.depth - 1.5, 20, 3, 1.5, 'rgba(253,224,71,0.5)');

    // Subs
    for (const s of sim.subs) if (s.hp > 0) drawSub(g, s, t);

    // Torpedoes / mines
    for (const sh of sim.shots) {
      if (sh.kind === 0) {
        const a = Math.atan2(sh.vy, sh.vx);
        g.save();
        g.translate(sh.x, sh.y);
        g.rotate(a);
        rrect(g, -9, -2.5, 18, 5, 2.5, '#cbd5e1');
        g.restore();
        for (let i = 1; i <= 3; i += 1) circle(g, sh.x - sh.vx * 0.04 * i, sh.y - sh.vy * 0.04 * i, 1.5 + i * 0.4, undefined, 'rgba(224,242,254,0.4)', 1);
      } else {
        circle(g, sh.x, sh.y, 7, '#111827', '#475569', 1.5);
        g.strokeStyle = '#475569';
        g.lineWidth = 2;
        for (let i = 0; i < 6; i += 1) {
          const a = (i * Math.PI) / 3 + t / 900;
          g.beginPath();
          g.moveTo(sh.x + Math.cos(a) * 7, sh.y + Math.sin(a) * 7);
          g.lineTo(sh.x + Math.cos(a) * 11, sh.y + Math.sin(a) * 11);
          g.stroke();
        }
        circle(g, sh.x, sh.y - 2, 2, Math.floor(t / 250) % 2 ? '#ef4444' : '#7f1d1d');
      }
    }

    // Charges
    for (const c of sim.charges) {
      rrect(g, c.x - 4, c.y - 5, 8, 10, 2, '#1f2937', '#fbbf24', 1.5);
      if (c.sinking) {
        rrect(g, c.x - 6, c.targetY - 1, 12, 2, 1, 'rgba(251,191,36,0.6)');
        for (let i = 1; i <= 3; i += 1) circle(g, c.x + Math.sin(t / 90 + i) * 3, c.y - i * 7, 1.5, undefined, 'rgba(224,242,254,0.5)', 1);
      }
    }

    // Blasts
    g.globalCompositeOperation = 'lighter';
    for (const b of sim.blasts) {
      const f = b.age / 450;
      g.globalAlpha = 1 - f;
      circle(g, b.x, b.y, b.r * (0.4 + f * 0.8), b.chain > 0 ? 'rgba(253,186,116,0.35)' : 'rgba(186,230,253,0.35)', b.chain > 0 ? '#fdba74' : '#e0f2fe', 3);
    }
    g.globalAlpha = 1;
    g.globalCompositeOperation = 'source-over';

    // Surface waves
    g.strokeStyle = 'rgba(224,242,254,0.6)';
    g.lineWidth = 2;
    g.beginPath();
    for (let x = 0; x <= SB_W; x += 8) {
      const y = SB_SURFACE + Math.sin(x * 0.05 + t / 300) * 2;
      if (x === 0) g.moveTo(x, y);
      else g.lineTo(x, y);
    }
    g.stroke();

    // Ship
    if (!(sim.invulnMs > 0 && Math.floor(t / 90) % 2 === 0)) drawShip(g, sim.shipX, t);

    const hf = (t - ui.hitFlash) / 300;
    if (hf >= 0 && hf < 1) {
      g.globalAlpha = 0.25 * (1 - hf);
      g.fillStyle = '#ef4444';
      g.fillRect(0, 0, SB_W, SB_H);
      g.globalAlpha = 1;
    }
    if (ui.banner) {
      const age = (t - ui.banner.at) / 1600;
      if (age >= 1) ui.banner = null;
      else {
        g.globalAlpha = Math.min(1, (1 - age) * 2);
        label(g, ui.banner.text, SB_W / 2, 200, 30, ui.banner.color, 'center', 900);
        g.globalAlpha = 1;
      }
    }
    if (sim.dropped === 0) label(g, 'Tap the water to drop a charge at that depth · drag the sky to steer', SB_W / 2, SB_H - 26, 13, 'rgba(224,242,254,0.9)', 'center', 800);
  },
};

export default function SubmarineBattleGame(props: GameEngineProps) {
  return <TickCanvasGame {...props} game={client} />;
}
