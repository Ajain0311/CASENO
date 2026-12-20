import { type Art, note, sprite, vista } from '../../kit/materials';
import { path } from '../../kit/scenery';
import {
  BB_DANGER_Y,
  BB_H,
  BB_LEFT,
  BB_MAX_ROWS,
  BB_R,
  BB_RIGHT,
  BB_SHOOTER_X,
  BB_SHOOTER_Y,
  BB_W,
  BUBBLE_BURST,
  bbCellX,
  bbCols,
  type BubbleBurstConfig,
  type BubbleBurstSim,
} from '@caseno/shared/gaming';
import type { GameEngineProps } from '../../core/types';
import type { TickClientGame, TickInputTuple } from '../client-types';
import { circle, label, rrect } from '../fx';
import { TickCanvasGame } from '../TickCanvasGame';
import { ShootInputBudget } from './input-budget';

/** [light, dark] per colour index 1..6. Each colour also carries a symbol for colour-blind play. */
const COLORS: [string, string][] = [
  ['#fff', '#999'],
  ['#fca5a5', '#dc2626'],
  ['#fde68a', '#d97706'],
  ['#86efac', '#16a34a'],
  ['#93c5fd', '#2563eb'],
  ['#d8b4fe', '#9333ea'],
  ['#f9a8d4', '#db2777'],
];
const SPARE = { x: BB_SHOOTER_X + 92, y: BB_SHOOTER_Y + 14, r: 26 };

interface Falling {
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: number;
}

interface Ui {
  budget: ShootInputBudget;
  aiming: boolean;
  aimX: number;
  aimY: number;
  hover: boolean;
  keyAng: number;
  pendingFire: { x: number; y: number } | null;
  pendingSwap: boolean;
  falling: Falling[];
  lastT: number;
  drawTop: number;
  banner: { text: string; at: number } | null;
  warnAt: number;
}

function symbol(g: CanvasRenderingContext2D, color: number, x: number, y: number, r: number): void {
  g.fillStyle = 'rgba(255,255,255,0.55)';
  g.strokeStyle = 'rgba(255,255,255,0.55)';
  g.lineWidth = 2;
  const s = r * 0.32;
  g.beginPath();
  switch (color) {
    case 1:
      g.arc(x, y + 2, s * 0.8, 0, Math.PI * 2);
      g.fill();
      return;
    case 2:
      g.moveTo(x, y + 2 - s);
      g.lineTo(x + s, y + 2 + s * 0.8);
      g.lineTo(x - s, y + 2 + s * 0.8);
      g.closePath();
      g.fill();
      return;
    case 3:
      g.rect(x - s * 0.8, y + 2 - s * 0.8, s * 1.6, s * 1.6);
      g.fill();
      return;
    case 4:
      g.arc(x, y + 2, s, 0, Math.PI * 2);
      g.stroke();
      return;
    case 5:
      g.moveTo(x, y + 2 - s);
      g.lineTo(x + s, y + 2);
      g.lineTo(x, y + 2 + s);
      g.lineTo(x - s, y + 2);
      g.closePath();
      g.fill();
      return;
    default:
      g.moveTo(x - s, y + 2);
      g.lineTo(x + s, y + 2);
      g.moveTo(x, y + 2 - s);
      g.lineTo(x, y + 2 + s);
      g.stroke();
  }
}

export function create(art: Art) {
  function bubble(
    g: CanvasRenderingContext2D,
    color: number,
    x: number,
    y: number,
    r = BB_R - 1,
    alpha = 1,
  ): void {
    const [light, dark] = COLORS[color] ?? COLORS[0]!;
    g.globalAlpha = alpha;

    const skin = g.createRadialGradient(x - r * 0.32, y - r * 0.5, r * 0.06, x, y, r);
    skin.addColorStop(0, '#fff');
    skin.addColorStop(0.28, light);
    skin.addColorStop(0.84, dark);
    skin.addColorStop(1, light);
    circle(g, x, y, r, skin, '#ffffffaa', 1);
    g.strokeStyle = '#ffffff99';
    g.lineWidth = 1.4;
    g.beginPath();
    g.arc(x, y, r * 0.8, 0.16, 1.48);
    g.stroke();
    circle(g, x - r * 0.45, y - r * 0.42, r * 0.12, '#ffffffcc');
    sprite(g, art.prop, x, y, r * 2.3, r * 2.3, 0, 0.25);
    symbol(g, color, x, y, r);
    g.globalAlpha = 1;
  }

  const inSpare = (x: number, y: number) => (x - SPARE.x) ** 2 + (y - SPARE.y) ** 2 <= (SPARE.r + 8) ** 2;
  const now = () => (typeof performance !== 'undefined' ? performance.now() : 0);

  const client: TickClientGame<BubbleBurstConfig, BubbleBurstSim, Ui> = {
    environment: art.world.src,
    cue: note('triangle', [284, 426, 568], 0.12, 0.065, 1562),
    def: BUBBLE_BURST,
    backdrop: '#0b1026',
    initUi: (sim) => ({
      budget: new ShootInputBudget(),
      aiming: false,
      aimX: BB_SHOOTER_X,
      aimY: BB_SHOOTER_Y - 200,
      hover: false,
      keyAng: -Math.PI / 2,
      pendingFire: null,
      pendingSwap: false,
      falling: [],
      lastT: 0,
      drawTop: sim.topY,
      banner: null,
      warnAt: 0,
    }),
    pointerDown: (_s, p, ui) => {
      if (inSpare(p.x, p.y)) {
        ui.pendingSwap = true;
        return;
      }
      ui.aiming = true;
      ui.aimX = Math.round(p.x);
      ui.aimY = Math.round(p.y);
    },
    pointerMove: (_s, p, ui) => {
      ui.hover = true;
      ui.aimX = Math.round(p.x);
      ui.aimY = Math.round(p.y);
    },
    pointerUp: (sim, p, ui) => {
      if (!ui.aiming) return;
      ui.aiming = false;
      const x = Math.round(p.x);
      const y = Math.round(p.y);
      if (sim.aimDir(x, y)) ui.pendingFire = { x, y };
    },
    keyDown: (sim, key, ui) => {
      if (key === ' ' || key === 'ArrowUp' || key === 'Enter') {
        if (sim.aimDir(ui.aimX, ui.aimY)) ui.pendingFire = { x: ui.aimX, y: ui.aimY };
      } else if (key === 'x' || key === 'X' || key === 'c' || key === 'C' || key === 'Shift')
        ui.pendingSwap = true;
    },
    tick: (sim, ui, keys) => {
      const left = keys.has('ArrowLeft') || keys.has('a') || keys.has('A');
      const right = keys.has('ArrowRight') || keys.has('d') || keys.has('D');
      if (left !== right) {
        ui.keyAng = Math.min(-0.2, Math.max(-Math.PI + 0.2, ui.keyAng + (right ? 1 : -1) * 0.035));
        ui.aimX = Math.round(BB_SHOOTER_X + Math.cos(ui.keyAng) * 220);
        ui.aimY = Math.round(BB_SHOOTER_Y + Math.sin(ui.keyAng) * 220);
        ui.hover = true;
      }
      if (sim.flying) return null;
      const t = sim.elapsedMs;
      const out: TickInputTuple[] = [];
      if (ui.pendingSwap && ui.budget.can(t, false)) {
        ui.pendingSwap = false;
        out.push([1]);
      } else if (ui.pendingFire && ui.budget.can(t, false)) {
        out.push([0, ui.pendingFire.x, ui.pendingFire.y]);
        ui.pendingFire = null;
      }
      return out.length ? ui.budget.use(t, out) : null;
    },
    captureKeys: ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', ' '],
    hud: (sim) => [
      { label: 'Streak', value: sim.streak, tone: sim.streak >= 2 ? 'good' : undefined },
      { label: 'Clears', value: sim.clears, tone: 'accent' },
      {
        label: 'Ceiling',
        value: `${Math.ceil(sim.ceilingMs / 1000)}s`,
        tone: sim.ceilingMs < 3000 ? 'bad' : undefined,
      },
    ],
    onFx: (fx, api, _sim, ui) => {
      const x = fx.x ?? BB_W / 2;
      const y = fx.y ?? 300;
      const c = fx.v ?? 1;
      const pan = (x / BB_W) * 2 - 1;
      switch (fx.kind) {
        case 'fire':
          api.gameSfx?.('aimSnap', { pan });
          break;
        case 'bounce':
          api.gameSfx?.('aimSnap', { pan, pitchShift: 1.15 });
          break;
        case 'land':
          api.sfx('tap');
          break;
        case 'pop':
          api.burst(x, y, (COLORS[c] ?? COLORS[0]!)[1], 8, 150);
          api.gameSfx?.('bubblePop', { pan, step: c % 7 });
          break;
        case 'drop':
          ui.falling.push({ x, y, vx: (Math.random() - 0.5) * 80, vy: -60 - Math.random() * 80, color: c });
          break;
        case 'score':
          api.pop(
            x,
            y - 18,
            fx.text ?? '',
            (fx.text ?? '').includes('DROP') ? '#fde047' : '#e0f2fe',
            (fx.text ?? '').includes('DROP') ? 20 : 16,
          );
          if ((fx.text ?? '').includes('DROP')) api.gameSfx?.('chainAscend', { pan });
          break;
        case 'clear':
          ui.banner = { text: fx.text ?? '', at: now() };
          api.gameSfx?.('largeClear');
          api.burst(BB_W / 2, 260, '#fde047', 40, 260);
          break;
        case 'swap':
          api.gameSfx?.('aimSnap');
          break;
        case 'warn':
          ui.warnAt = now();
          api.sfx('tick');
          break;
        case 'ceiling':
          api.shake(6);
          api.sfx('drop');
          break;
        case 'overflow':
          api.shake(14);
          api.sfx('lose');
          ui.banner = { text: 'OVERFLOW!', at: now() };
          break;
        default:
          break;
      }
    },
    draw: (g, sim, ui, t, _cfg, still, low) => {
      const seconds = still ? 0 : sim.elapsedMs / 1000;
      vista(
        { ...art, g, time: seconds, width: client.def.meta.width, height: client.def.meta.height, low, still },
        '#053b4680',
        '#030b19c0',
      );
      const dt = ui.lastT ? Math.min(0.05, (t - ui.lastT) / 1000) : 0;
      ui.lastT = t;

      // Side walls
      rrect(g, 0, 0, BB_LEFT, BB_H, 0, 'rgba(99,102,241,0.25)');
      rrect(g, BB_RIGHT, 0, BB_W - BB_RIGHT, BB_H, 0, 'rgba(99,102,241,0.25)');

      // Ceiling plate (eases toward the sim position)
      ui.drawTop += (sim.topY - ui.drawTop) * Math.min(1, dt * 8);
      const top = ui.drawTop;
      const plate = g.createLinearGradient(0, 0, 0, top);
      plate.addColorStop(0, '#334155');
      plate.addColorStop(1, '#64748b');
      g.fillStyle = plate;
      g.fillRect(BB_LEFT, 0, BB_RIGHT - BB_LEFT, top);
      g.fillStyle = '#94a3b8';
      g.fillRect(BB_LEFT, top - 3, BB_RIGHT - BB_LEFT, 3);
      for (let x = BB_LEFT + 20; x < BB_RIGHT; x += 48) circle(g, x, top - 10, 2.5, '#cbd5e1');
      // Ceiling timer bar
      const frac = Math.max(0, sim.ceilingMs / sim.ceilingEvery);
      const warn = sim.ceilingMs < 3000;
      rrect(
        g,
        BB_LEFT + 6,
        6,
        (BB_RIGHT - BB_LEFT - 12) * frac,
        5,
        2.5,
        warn && Math.floor(t / 150) % 2 ? '#f87171' : '#a5b4fc',
      );

      // Grid (drawn at the eased ceiling position for smooth descent)
      const off = top - sim.topY;
      for (let r = 0; r < BB_MAX_ROWS; r += 1) {
        const row = sim.grid[r]!;
        const cy = sim.cellY(r) + off;
        for (let c = 0; c < bbCols(r); c += 1) if (row[c]) bubble(g, row[c]!, bbCellX(r, c), cy);
      }

      // Danger line
      let lowest = 0;
      for (let r = BB_MAX_ROWS - 1; r >= 0; r -= 1) {
        if (sim.grid[r]!.some((v) => v > 0)) {
          lowest = sim.cellY(r) + BB_R;
          break;
        }
      }
      const near = lowest > BB_DANGER_Y - 70;
      g.setLineDash([10, 8]);
      g.strokeStyle = near
        ? `rgba(248,113,113,${0.5 + 0.5 * Math.abs(Math.sin(t / 150))})`
        : 'rgba(248,113,113,0.35)';
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(BB_LEFT, BB_DANGER_Y);
      g.lineTo(BB_RIGHT, BB_DANGER_Y);
      g.stroke();
      g.setLineDash([]);

      // Aim guide
      const showGuide = (ui.aiming || ui.hover) && !sim.flying && !sim.over;
      const dir = sim.aimDir(ui.aimX, ui.aimY);
      if (showGuide && dir) {
        const tr = sim.traceShot(ui.aimX, ui.aimY);
        if (tr) {
          g.setLineDash([2, 9]);
          g.lineCap = 'round';
          g.strokeStyle = 'rgba(224,231,255,0.75)';
          g.lineWidth = 3;
          g.beginPath();
          g.moveTo(BB_SHOOTER_X, BB_SHOOTER_Y);
          for (let i = 0; i < tr.path.length; i += 2) g.lineTo(tr.path[i]!, tr.path[i + 1]! + off);
          g.stroke();
          g.setLineDash([]);
          bubble(g, sim.current, bbCellX(tr.r, tr.c), sim.cellY(tr.r) + off, BB_R - 1, 0.3);
        }
      }

      // Flying bubble
      if (sim.flying) bubble(g, sim.flying.color, sim.flying.x, sim.flying.y);

      // Falling (dropped) bubbles — cosmetic
      for (let i = ui.falling.length - 1; i >= 0; i -= 1) {
        const f = ui.falling[i]!;
        f.vy += 900 * dt;
        f.x += f.vx * dt;
        f.y += f.vy * dt;
        if (f.y > BB_H + 30) ui.falling.splice(i, 1);
        else bubble(g, f.color, f.x, f.y, BB_R - 1, 0.9);
      }

      sprite(g, art.hero, BB_SHOOTER_X - 75, BB_SHOOTER_Y, 96, 96, Math.sin(seconds * 3) * 0.04);
      // Shooter
      const ang = dir ? Math.atan2(dir.y, dir.x) : -Math.PI / 2;
      rrect(g, BB_SHOOTER_X - 60, BB_SHOOTER_Y + 18, 120, 30, 14, '#312e81', '#6366f1', 2);
      g.save();
      g.translate(BB_SHOOTER_X, BB_SHOOTER_Y);
      g.rotate(ang);
      rrect(g, 0, -9, 44, 18, 7, '#4338ca', '#a5b4fc', 2);
      g.restore();
      circle(g, BB_SHOOTER_X, BB_SHOOTER_Y, 22, '#1e1b4b', '#818cf8', 2);
      if (!sim.flying) bubble(g, sim.current, BB_SHOOTER_X, BB_SHOOTER_Y);
      // Spare (tap to swap)
      circle(g, SPARE.x, SPARE.y, SPARE.r, 'rgba(99,102,241,0.18)', '#818cf8', 1.5);
      bubble(g, sim.next, SPARE.x, SPARE.y, BB_R - 3);
      label(g, 'SWAP', SPARE.x, SPARE.y + SPARE.r + 10, 10, '#c7d2fe', 'center', 800);

      const warnAge = (t - ui.warnAt) / 900;
      if (warnAge >= 0 && warnAge < 1)
        label(g, 'CEILING DROPPING!', BB_W / 2, top + 24, 16, '#fca5a5', 'center', 900);
      if (ui.banner) {
        const age = (t - ui.banner.at) / 1800;
        if (age >= 1) ui.banner = null;
        else {
          g.globalAlpha = Math.min(1, (1 - age) * 2);
          label(
            g,
            ui.banner.text,
            BB_W / 2,
            300,
            28,
            ui.banner.text === 'OVERFLOW!' ? '#f87171' : '#fde047',
            'center',
            900,
          );
          g.globalAlpha = 1;
        }
      }
      if (sim.shots === 0)
        label(
          g,
          'Drag to aim · release to fire',
          BB_W / 2,
          BB_DANGER_Y - 26,
          15,
          'rgba(224,231,255,0.85)',
          'center',
          800,
        );
    },
  };

  return function BubbleBurstGame(props: GameEngineProps) {
    return <TickCanvasGame {...props} game={client} />;
  };
}
