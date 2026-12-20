import { type Art, note, sprite, vista } from '../../kit/materials';

import {
  TARGET_MASTER,
  TM_COUNTER_Y,
  TM_H,
  TM_RAIL_Y,
  TM_RINGS,
  TM_W,
  type TargetMasterConfig,
  type TargetMasterSim,
  type TargetMasterTarget,
} from '@caseno/shared/gaming';
import type { GameEngineProps } from '../../core/types';
import type { TickClientGame, TickInputTuple } from '../client-types';
import { circle, label, rrect } from '../fx';
import { TickCanvasGame } from '../TickCanvasGame';
import { ShootInputBudget } from './input-budget';

interface Ui {
  budget: ShootInputBudget;
  sightX: number;
  sightY: number;
  queue: { x: number; y: number; at: number }[];
  pendingReload: boolean;
  holes: Map<number, { dx: number; dy: number }[]>;
  flashAt: number;
  flashX: number;
  flashY: number;
  banner: { text: string; at: number } | null;
}

const AMMO_BTN = { x: TM_W - 112, y: TM_H - 50, w: 104, h: 44 };
const inAmmo = (x: number, y: number) =>
  x >= AMMO_BTN.x && x <= AMMO_BTN.x + AMMO_BTN.w && y >= AMMO_BTN.y && y <= AMMO_BTN.y + AMMO_BTN.h;
const now = () => (typeof performance !== 'undefined' ? performance.now() : 0);
const RING_COLORS = {
  rail: ['#facc15', '#bc1841', '#f8fafc', '#bc1841'],
  pop: ['#facc15', '#075fa7', '#f8fafc', '#075fa7'],
};

export function create(art: Art) {
  function drawBoard(
    g: CanvasRenderingContext2D,
    t: TargetMasterTarget,
    cy: number,
    ui: Ui,
    scaleY: number,
  ): void {
    const cols = t.kind === 1 ? RING_COLORS.pop : RING_COLORS.rail;
    g.save();
    g.translate(t.x, cy);
    g.scale(1, scaleY);
    for (let n = 0; n < 16; n++) {
      g.rotate(Math.PI / 8);
      g.fillStyle = n % 2 ? '#b67536' : '#ffe99e';
      g.fillRect(-3, t.r - 1, 6, 6);
    }
    circle(g, 0, 0, t.r + 3, '#ffdf8e');
    for (let i = 3; i >= 0; i -= 1) circle(g, 0, 0, TM_RINGS[i]! * t.r, cols[i]!);
    if (t.kind === 0) sprite(g, art.prop, 0, 0, t.r * 2.2, t.r * 2.2, 0, 0.84);
    circle(g, -t.r * 0.3, -t.r * 0.35, t.r * 0.18, 'rgba(255,255,255,0.35)');
    const holes = ui.holes.get(t.id);
    if (holes) for (const h of holes) circle(g, h.dx, h.dy, 2.2, '#1c1917');
    g.restore();
  }

  const client: TickClientGame<TargetMasterConfig, TargetMasterSim, Ui> = {
    environment: art.world.src,
    cue: note('triangle', [290, 435, 580], 0.12, 0.065, 1595),
    def: TARGET_MASTER,
    backdrop: '#1c0f0a',
    initUi: () => ({
      budget: new ShootInputBudget(),
      sightX: TM_W / 2,
      sightY: TM_H / 2,
      queue: [],
      pendingReload: false,
      holes: new Map(),
      flashAt: 0,
      flashX: 0,
      flashY: 0,
      banner: null,
    }),
    pointerDown: (sim, p, ui) => {
      if (inAmmo(p.x, p.y)) {
        ui.pendingReload = true;
        return;
      }
      ui.sightX = p.x;
      ui.sightY = p.y;
      if (ui.queue.length < 3) ui.queue.push({ x: Math.round(p.x), y: Math.round(p.y), at: sim.elapsedMs });
    },
    pointerMove: (_s, p, ui) => {
      ui.sightX = p.x;
      ui.sightY = p.y;
    },
    keyDown: (sim, key, ui) => {
      if (key === ' ' || key === 'Enter') {
        if (ui.queue.length < 3)
          ui.queue.push({ x: Math.round(ui.sightX), y: Math.round(ui.sightY), at: sim.elapsedMs });
      } else if (key === 'r' || key === 'R') ui.pendingReload = true;
    },
    tick: (sim, ui, keys) => {
      const sp = 6;
      if (keys.has('ArrowLeft') || keys.has('a') || keys.has('A')) ui.sightX = Math.max(0, ui.sightX - sp);
      if (keys.has('ArrowRight') || keys.has('d') || keys.has('D')) ui.sightX = Math.min(TM_W, ui.sightX + sp);
      if (keys.has('ArrowUp') || keys.has('w') || keys.has('W')) ui.sightY = Math.max(0, ui.sightY - sp);
      if (keys.has('ArrowDown') || keys.has('s') || keys.has('S')) ui.sightY = Math.min(TM_H, ui.sightY + sp);
      const t = sim.elapsedMs;
      // Drop stale taps (e.g. tapped during reload) so shots never fire late.
      while (ui.queue.length && t - ui.queue[0]!.at > 120) ui.queue.shift();
      const out: TickInputTuple[] = [];
      if (ui.pendingReload && ui.budget.can(t, false)) {
        ui.pendingReload = false;
        out.push([1]);
      } else if (ui.queue.length && ui.budget.can(t, false)) {
        const s = ui.queue.shift()!;
        out.push([0, s.x, s.y]);
      }
      return out.length ? ui.budget.use(t, out) : null;
    },
    captureKeys: ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', ' '],
    hud: (sim) => [
      { label: 'Stage', value: sim.stage, tone: 'accent' },
      { label: 'Streak', value: sim.streak, tone: sim.streak >= 5 ? 'good' : undefined },
      { label: 'Acc', value: sim.shots ? `${Math.round((sim.hits / sim.shots) * 100)}%` : '–' },
    ],
    onFx: (fx, api, sim, ui) => {
      const x = fx.x ?? TM_W / 2;
      const y = fx.y ?? TM_H / 2;
      const pan = (x / TM_W) * 2 - 1;
      const t = now();
      switch (fx.kind) {
        case 'shot':
          ui.flashAt = t;
          ui.flashX = x;
          ui.flashY = y;
          api.gameSfx?.('shotFire', { pan });
          break;
        case 'hole': {
          const target = sim.targets.find((q) => q.id === fx.v);
          if (target) {
            const list = ui.holes.get(target.id) ?? [];
            list.push({ dx: x - target.x, dy: y - sim.centreY(target) });
            if (list.length > 6) list.shift();
            ui.holes.set(target.id, list);
          }
          break;
        }
        case 'hit': {
          const ring = fx.v ?? 3;
          api.burst(x, y, ring === 0 ? '#facc15' : '#fca5a5', ring === 0 ? 18 : 10, 150);
          api.pop(
            x,
            y - 30,
            ring === 0 ? `BULLSEYE ${fx.text}` : (fx.text ?? ''),
            ring === 0 ? '#fde047' : '#fef3c7',
            ring === 0 ? 20 : 16,
          );
          if (ring === 0) {
            api.gameSfx?.('bullseyeChime', { pan });
          } else {
            api.gameSfx?.('zoneHit', { pan, step: Math.max(0, 4 - ring) });
          }
          break;
        }
        case 'miss':
          api.burst(x, y, '#a8a29e', 5, 60);
          api.sfx('tap');
          break;
        case 'dry':
          api.gameSfx?.('countdownTick');
          break;
        case 'reload':
          api.sfx('drop');
          break;
        case 'reloaded':
          api.gameSfx?.('streakNote');
          break;
        case 'stage':
          ui.banner = { text: fx.text ?? '', at: t };
          api.gameSfx?.('streakNote');
          break;
        case 'popup':
          api.sfx('pop');
          break;
        case 'flyer':
          api.sfx('whoosh');
          break;
        case 'bonus':
          api.pop(x, y, fx.text ?? '', '#86efac', 18);
          api.sfx('win');
          break;
        default:
          break;
      }
      if (ui.holes.size > 40) {
        const live = new Set(sim.targets.map((q) => q.id));
        for (const k of ui.holes.keys()) if (!live.has(k)) ui.holes.delete(k);
      }
    },
    draw: (g, sim, ui, t, _cfg, still, low) => {
      const seconds = still ? 0 : sim.elapsedMs / 1000;
      vista(
        { ...art, g, time: seconds, width: client.def.meta.width, height: client.def.meta.height, low, still },
        '#3c261780',
        '#030b19c0',
      );

      // Rails (wooden tracks) and rail targets
      for (let rail = 0; rail < 3; rail += 1) {
        const ry = TM_RAIL_Y[rail]! + 34;
        rrect(g, 0, ry, TM_W, 8, 2, '#78350f', '#451a03', 1);
        for (const tg of sim.targets) {
          if (tg.kind !== 0 || tg.rail !== rail) continue;
          g.fillStyle = '#57340f';
          g.fillRect(tg.x - 2, tg.y + tg.r - 2, 4, ry - tg.y - tg.r + 2);
          const scaleY = tg.downMs > 0 ? 0.12 : 1;
          const cy = tg.downMs > 0 ? ry - 4 : tg.y;
          drawBoard(g, tg, cy, ui, scaleY);
        }
      }
      // Pop-ups (behind the counter)
      for (const tg of sim.targets) {
        if (tg.kind !== 1) continue;
        const cy = sim.centreY(tg);
        g.fillStyle = '#334155';
        g.fillRect(tg.x - 3, cy + tg.r, 6, TM_COUNTER_Y - cy);
        // Star frame
        g.save();
        g.translate(tg.x, cy);
        g.fillStyle = '#1d4ed8';
        g.beginPath();
        for (let i = 0; i < 10; i += 1) {
          const a = -Math.PI / 2 + (i * Math.PI) / 5;
          const rr = i % 2 === 0 ? tg.r + 12 : tg.r + 4;
          g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
        }
        g.closePath();
        g.fill();
        g.restore();
        drawBoard(g, tg, cy, ui, 1);
      }
      // Counter
      const counter = g.createLinearGradient(0, TM_COUNTER_Y, 0, TM_H);
      counter.addColorStop(0, '#92400e');
      counter.addColorStop(1, '#451a03');
      g.fillStyle = counter;
      g.fillRect(0, TM_COUNTER_Y, TM_W, TM_H - TM_COUNTER_Y);
      rrect(g, 0, TM_COUNTER_Y - 4, TM_W, 8, 3, '#d97706', '#fde047', 1);
      for (let x = 30; x < TM_W; x += 120) circle(g, x, TM_COUNTER_Y + 30, 10, '#fde68a', '#b45309', 2);
      // Clay discs
      for (const tg of sim.targets) {
        if (tg.kind !== 2) continue;
        g.save();
        g.translate(tg.x, tg.y);
        g.rotate(t / 80);
        g.fillStyle = '#ea580c';
        g.beginPath();
        g.ellipse(0, 0, tg.r, tg.r * 0.45, 0, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = '#fdba74';
        g.beginPath();
        g.ellipse(0, -2, tg.r * 0.55, tg.r * 0.22, 0, 0, Math.PI * 2);
        g.fill();
        g.restore();
      }

      sprite(g, art.hero, TM_W * 0.5, TM_H - 30, 166, 92, -0.13 + Math.sin(t / 580) * 0.025);
      // Ammo panel
      rrect(
        g,
        AMMO_BTN.x,
        AMMO_BTN.y,
        AMMO_BTN.w,
        AMMO_BTN.h,
        10,
        'rgba(28,25,23,0.85)',
        sim.ammo === 0 || sim.reloading ? '#f87171' : '#d6d3d1',
        2,
      );
      if (sim.reloading) {
        label(g, 'RELOADING', AMMO_BTN.x + AMMO_BTN.w / 2, AMMO_BTN.y + 15, 12, '#fca5a5', 'center', 900);
        const frac = 1 - sim.reloadLeft / Math.max(1, sim.reloadTotal);
        rrect(
          g,
          AMMO_BTN.x + 10,
          AMMO_BTN.y + 28,
          (AMMO_BTN.w - 20) * Math.min(1, Math.max(0.05, frac)),
          6,
          3,
          '#fca5a5',
        );
      } else {
        const n = sim.ammo;
        for (let i = 0; i < 12 && i < n; i += 1)
          rrect(g, AMMO_BTN.x + 10 + i * 14, AMMO_BTN.y + 10, 9, 22, 3, '#fbbf24', '#92400e', 1);
        if (n === 0)
          label(g, 'TAP TO RELOAD', AMMO_BTN.x + AMMO_BTN.w / 2, AMMO_BTN.y + 22, 11, '#fca5a5', 'center', 900);
      }

      // Muzzle flash at the impact point
      const fa = (t - ui.flashAt) / 90;
      if (fa >= 0 && fa < 1) {
        g.globalAlpha = 1 - fa;
        circle(g, ui.flashX, ui.flashY, 8 + fa * 10, 'rgba(254,249,195,0.7)');
        g.globalAlpha = 1;
      }
      // Sight
      const sx = ui.sightX;
      const sy = ui.sightY;
      g.strokeStyle = sim.reloading || sim.ammo === 0 ? 'rgba(248,113,113,0.8)' : '#f8fafc';
      g.lineWidth = 1.5;
      circle(g, sx, sy, 13, undefined, g.strokeStyle as string, 1.5);
      g.beginPath();
      g.moveTo(sx - 20, sy);
      g.lineTo(sx - 4, sy);
      g.moveTo(sx + 4, sy);
      g.lineTo(sx + 20, sy);
      g.moveTo(sx, sy - 20);
      g.lineTo(sx, sy - 4);
      g.moveTo(sx, sy + 4);
      g.lineTo(sx, sy + 20);
      g.stroke();

      if (sim.streak >= 3)
        label(
          g,
          `STREAK ${sim.streak}  +${Math.min(50, (sim.streak - 1) * 5)}`,
          14,
          TM_H - 24,
          15,
          '#fde047',
          'left',
          900,
        );
      if (ui.banner) {
        const age = (t - ui.banner.at) / 1500;
        if (age >= 1) ui.banner = null;
        else {
          g.globalAlpha = Math.min(1, (1 - age) * 2);
          label(g, ui.banner.text, TM_W / 2, 70, 30, '#fde047', 'center', 900);
          g.globalAlpha = 1;
        }
      }
      if (sim.shots === 0)
        label(
          g,
          'Tap a target to shoot · bullseye = 100',
          TM_W / 2,
          TM_COUNTER_Y + 34,
          15,
          '#fef3c7',
          'center',
          800,
        );
    },
  };

  return function TargetMasterGame(props: GameEngineProps) {
    return <TickCanvasGame {...props} game={client} />;
  };
}
