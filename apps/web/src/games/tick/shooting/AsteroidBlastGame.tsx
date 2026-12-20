import { type Art, note, sprite, vista } from '../../kit/materials';

import {
  AB_H,
  AB_KEY,
  AB_SHIP_R,
  AB_W,
  ASTEROID_BLAST,
  type AsteroidBlastConfig,
  type AsteroidBlastRock,
  type AsteroidBlastSim,
} from '@caseno/shared/gaming';
import type { GameEngineProps } from '../../core/types';
import type { TickClientGame, TickInputTuple } from '../client-types';
import { circle, label, rrect } from '../fx';
import { TickCanvasGame } from '../TickCanvasGame';
import { ShootInputBudget } from './input-budget';

interface Ui {
  budget: ShootInputBudget;
  stars: { x: number; y: number; z: number }[];
  shapes: Map<number, number[]>;
  pressed: boolean;
  steerX: number;
  steerY: number;
  sentSteering: boolean;
  sentX: number;
  sentY: number;
  lastSteerMs: number;
  sentKeys: number;
  pendingHyper: boolean;
  lastShotSfx: number;
  banner: { text: string; at: number } | null;
  hyperFlash: number;
}

const HYPER_BTN = { x: AB_W - 66, y: AB_H - 62, w: 56, h: 52 };
const inHyper = (x: number, y: number) =>
  x >= HYPER_BTN.x && x <= HYPER_BTN.x + HYPER_BTN.w && y >= HYPER_BTN.y && y <= HYPER_BTN.y + HYPER_BTN.h;
const now = () => (typeof performance !== 'undefined' ? performance.now() : 0);
const headingRad = (h: number) => ((h + 0.125) * Math.PI * 2) / 256;

function rockShape(ui: Ui, id: number): number[] {
  let s = ui.shapes.get(id);
  if (!s) {
    s = [];
    for (let i = 0; i < 11; i += 1) s.push(0.72 + Math.random() * 0.36);
    ui.shapes.set(id, s);
    if (ui.shapes.size > 200) ui.shapes.delete(ui.shapes.keys().next().value as number);
  }
  return s;
}

export function create(art: Art) {
  function drawRock(
    g: CanvasRenderingContext2D,
    r: AsteroidBlastRock,
    ui: Ui,
    t: number,
    ox: number,
    oy: number,
  ): void {
    const shape = rockShape(ui, r.id);
    const x = r.x + ox;
    const y = r.y + oy;
    const rot = (t / (900 + r.size * 400)) * (r.id % 2 ? 1 : -1) + r.id;
    g.beginPath();
    for (let i = 0; i < shape.length; i += 1) {
      const a = rot + (i / shape.length) * Math.PI * 2;
      const px = x + Math.cos(a) * r.r * shape[i]!;
      const py = y + Math.sin(a) * r.r * shape[i]!;
      if (i === 0) g.moveTo(px, py);
      else g.lineTo(px, py);
    }
    g.closePath();

    g.fillStyle = '#443652';
    g.fill();
    g.strokeStyle = '#ffd69e';
    g.lineWidth = 1.25;
    g.stroke();
    g.save();
    g.clip();
    g.translate(x, y);
    g.rotate(rot);
    g.scale(r.r / 30, r.r / 30);
    sprite(g, art.prop, 0, 0, 68, 68);
    g.restore();
  }

  const client: TickClientGame<AsteroidBlastConfig, AsteroidBlastSim, Ui> = {
    environment: art.world.src,
    cue: note('triangle', [286, 429, 572], 0.12, 0.065, 1573),
    def: ASTEROID_BLAST,
    backdrop: '#03040c',
    initUi: () => {
      const stars = [];
      for (let i = 0; i < 120; i += 1)
        stars.push({ x: Math.random() * AB_W, y: Math.random() * AB_H, z: 0.2 + Math.random() * 0.8 });
      return {
        budget: new ShootInputBudget(),
        stars,
        shapes: new Map(),
        pressed: false,
        steerX: 0,
        steerY: 0,
        sentSteering: false,
        sentX: -100,
        sentY: -100,
        lastSteerMs: -1000,
        sentKeys: 0,
        pendingHyper: false,
        lastShotSfx: 0,
        banner: null,
        hyperFlash: 0,
      };
    },
    // Handlers record intent; tick() emits budgeted inputs.
    pointerDown: (_s, p, ui) => {
      if (inHyper(p.x, p.y)) {
        ui.pendingHyper = true;
        return;
      }
      ui.pressed = true;
      ui.steerX = Math.round(p.x);
      ui.steerY = Math.round(p.y);
    },
    pointerMove: (_s, p, ui) => {
      if (!ui.pressed) return;
      ui.steerX = Math.round(p.x);
      ui.steerY = Math.round(p.y);
    },
    pointerUp: (_s, _p, ui) => {
      ui.pressed = false;
    },
    keyDown: (_s, key, ui) => {
      if (key === 'h' || key === 'H' || key === 'Shift') ui.pendingHyper = true;
    },
    tick: (sim, ui, keys) => {
      const t = sim.elapsedMs;
      const out: TickInputTuple[] = [];
      if (ui.pendingHyper && ui.budget.can(t, false)) {
        ui.pendingHyper = false;
        out.push([3]);
      }
      if (ui.pressed) {
        const moved = Math.abs(ui.steerX - ui.sentX) + Math.abs(ui.steerY - ui.sentY);
        if (!ui.sentSteering && ui.budget.can(t, false, out.length + 1)) {
          out.push([1, ui.steerX, ui.steerY]);
          ui.sentSteering = true;
          ui.sentX = ui.steerX;
          ui.sentY = ui.steerY;
          ui.lastSteerMs = t;
        } else if (
          ui.sentSteering &&
          moved >= 8 &&
          t - ui.lastSteerMs >= 80 &&
          ui.budget.can(t, true, out.length + 1)
        ) {
          out.push([1, ui.steerX, ui.steerY]);
          ui.sentX = ui.steerX;
          ui.sentY = ui.steerY;
          ui.lastSteerMs = t;
        }
      } else {
        let bits = 0;
        if (keys.has('ArrowLeft') || keys.has('a') || keys.has('A')) bits |= AB_KEY.left;
        if (keys.has('ArrowRight') || keys.has('d') || keys.has('D')) bits |= AB_KEY.right;
        if (keys.has('ArrowUp') || keys.has('w') || keys.has('W')) bits |= AB_KEY.thrust;
        if (keys.has(' ')) bits |= AB_KEY.fire;
        if ((bits !== ui.sentKeys || ui.sentSteering) && ui.budget.can(t, false, out.length + 1)) {
          out.push([0, bits]);
          ui.sentKeys = bits;
          ui.sentSteering = false;
        }
      }
      return out.length ? ui.budget.use(t, out) : null;
    },
    captureKeys: ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', ' '],
    hud: (sim) => [
      { label: 'Wave', value: sim.wave, tone: 'accent' },
      { label: 'Ships', value: sim.lives, tone: sim.lives <= 1 ? 'bad' : 'good' },
      { label: 'Hyper', value: sim.hyperCd > 0 ? `${Math.ceil(sim.hyperCd / 1000)}s` : 'READY' },
    ],
    onFx: (fx, api, _sim, ui) => {
      const x = fx.x ?? AB_W / 2;
      const y = fx.y ?? AB_H / 2;
      const pan = (x / AB_W) * 2 - 1;
      const t = now();
      switch (fx.kind) {
        case 'shoot':
          if (t - ui.lastShotSfx > 70) {
            ui.lastShotSfx = t;
            api.gameSfx?.('laserBurst', { pan });
          }
          break;
        case 'rock': {
          const s = fx.v ?? 1;
          api.burst(x, y, '#a8a29e', 8 + s * 6, 90 + s * 40);
          api.burst(x, y, '#fdba74', 4 + s * 2, 80);
          api.gameSfx?.('rockBreak', { pan, volumeScale: s >= 2 ? 1.1 : 0.85 });
          if (s === 3) api.shake(4);
          break;
        }
        case 'pts':
          api.pop(
            x,
            y - 10,
            fx.text ?? '',
            (fx.v ?? 0) >= 200 ? '#fde047' : '#e2e8f0',
            (fx.v ?? 0) >= 200 ? 20 : 14,
          );
          break;
        case 'shipDown':
          api.burst(x, y, '#38bdf8', 40, 240);
          api.burst(x, y, '#f8fafc', 20, 160);
          api.shake(14);
          api.sfx((fx.v ?? 0) > 0 ? 'bad' : 'lose');
          break;
        case 'respawn':
          api.sfx('select');
          break;
        case 'wave':
          ui.banner = { text: fx.text ?? '', at: t };
          api.gameSfx?.('comboStep');
          break;
        case 'cleared':
          api.pop(x, y + 30, fx.text ?? '', '#fde047', 20);
          api.gameSfx?.('mineralChime');
          break;
        case 'ufo':
          ui.banner = { text: (fx.v ?? 0) ? 'HUNTER SAUCER!' : 'SAUCER', at: t };
          api.sfx('whoosh');
          break;
        case 'ufoFire':
          api.sfx('tap');
          break;
        case 'ufoDown':
          api.burst(x, y, (fx.v ?? 0) ? '#fb923c' : '#4ade80', 36, 240);
          api.shake(8);
          api.gameSfx?.('mineralChime', { pan });
          break;
        case 'hyperOut':
        case 'hyperIn':
          ui.hyperFlash = t;
          api.burst(x, y, '#a5f3fc', 18, 160);
          api.sfx('whoosh');
          break;
        case 'life':
          api.pop(x, y - 24, fx.text ?? '', '#86efac', 20);
          api.gameSfx?.('mineralChime', { pan });
          break;
        default:
          break;
      }
    },
    draw: (g, sim, ui, t, _cfg, still, low) => {
      const seconds = still ? 0 : sim.elapsedMs / 1000;
      vista(
        { ...art, g, time: seconds, width: client.def.meta.width, height: client.def.meta.height, low, still },
        '#170d1980',
        '#030b19c0',
      );

      // Parallax stars follow the ship's motion a little.
      for (const s of ui.stars) {
        const sx = (((s.x - sim.x * s.z * 0.15) % AB_W) + AB_W) % AB_W;
        const sy = (((s.y - sim.y * s.z * 0.15) % AB_H) + AB_H) % AB_H;
        g.globalAlpha = 0.3 + s.z * 0.6;
        g.fillStyle = '#e2e8f0';
        g.fillRect(sx, sy, s.z * 1.6, s.z * 1.6);
      }
      g.globalAlpha = 1;

      // Rocks (with wrap ghosts near edges)
      for (const r of sim.rocks) {
        const xs = [0];
        const ys = [0];
        if (r.x < r.r) xs.push(AB_W);
        if (r.x > AB_W - r.r) xs.push(-AB_W);
        if (r.y < r.r) ys.push(AB_H);
        if (r.y > AB_H - r.r) ys.push(-AB_H);
        for (const ox of xs) for (const oy of ys) drawRock(g, r, ui, t, ox, oy);
      }

      // Saucer
      if (sim.ufo) {
        const u = sim.ufo;
        const body = u.small ? '#fb923c' : '#4ade80';
        g.save();
        g.shadowColor = body;
        g.shadowBlur = 14;
        g.fillStyle = body;
        g.beginPath();
        g.ellipse(u.x, u.y + 2, u.r * 1.5, u.r * 0.55, 0, 0, Math.PI * 2);
        g.fill();
        g.restore();
        g.fillStyle = 'rgba(224,242,254,0.85)';
        g.beginPath();
        g.ellipse(u.x, u.y - u.r * 0.2, u.r * 0.7, u.r * 0.6, 0, Math.PI, 0);
        g.fill();
        for (let i = -1; i <= 1; i += 1)
          circle(g, u.x + i * u.r * 0.8, u.y + 3, 1.8, Math.floor(t / 100 + i) % 2 ? '#fff' : '#1e293b');
      }

      // Bullets
      g.globalCompositeOperation = 'lighter';
      for (const b of sim.bullets) {
        if (b.enemy) {
          circle(g, b.x, b.y, 5, 'rgba(248,113,113,0.35)');
          circle(g, b.x, b.y, 2.5, '#fecaca');
        } else {
          circle(g, b.x, b.y, 4.5, 'rgba(125,211,252,0.35)');
          circle(g, b.x, b.y, 2, '#f0f9ff');
        }
      }
      g.globalCompositeOperation = 'source-over';

      // Ship
      if (sim.alive && !(sim.invulnMs > 0 && Math.floor(t / 90) % 2 === 0)) {
        const a = headingRad(sim.heading);
        g.save();
        g.translate(sim.x, sim.y);
        g.rotate(a);
        if (sim.thrusting) {
          const fl = 10 + Math.random() * 8;
          g.fillStyle = '#fb923c';
          g.beginPath();
          g.moveTo(-8, -5);
          g.lineTo(-8 - fl, 0);
          g.lineTo(-8, 5);
          g.closePath();
          g.fill();
          g.fillStyle = '#fde047';
          g.beginPath();
          g.moveTo(-8, -3);
          g.lineTo(-8 - fl * 0.6, 0);
          g.lineTo(-8, 3);
          g.closePath();
          g.fill();
        }
        sprite(g, art.hero, 0, 0, 36, 36);
        g.restore();
        if (sim.invulnMs > 0) circle(g, sim.x, sim.y, AB_SHIP_R + 8, undefined, 'rgba(125,211,252,0.5)', 1.5);
      }

      // Touch steer marker
      if (ui.pressed) {
        circle(g, ui.steerX, ui.steerY, 14, undefined, 'rgba(253,224,71,0.6)', 2);
        circle(g, ui.steerX, ui.steerY, 3, '#fde047');
      }

      // Hyperspace button
      const ready = sim.hyperCd <= 0;
      rrect(
        g,
        HYPER_BTN.x,
        HYPER_BTN.y,
        HYPER_BTN.w,
        HYPER_BTN.h,
        14,
        ready ? 'rgba(165,243,252,0.15)' : 'rgba(100,116,139,0.1)',
        ready ? '#67e8f9' : '#475569',
        2,
      );
      label(
        g,
        'HYPER',
        HYPER_BTN.x + HYPER_BTN.w / 2,
        HYPER_BTN.y + HYPER_BTN.h / 2,
        12,
        ready ? '#a5f3fc' : '#64748b',
        'center',
        900,
      );

      // Ships left
      for (let i = 0; i < Math.min(8, sim.lives); i += 1) {
        g.save();
        g.translate(18 + i * 20, AB_H - 18);
        g.rotate(-Math.PI / 2);
        g.fillStyle = '#7dd3fc';
        g.beginPath();
        g.moveTo(8, 0);
        g.lineTo(-5, -5);
        g.lineTo(-2, 0);
        g.lineTo(-5, 5);
        g.closePath();
        g.fill();
        g.restore();
      }

      const hf = (t - ui.hyperFlash) / 300;
      if (hf >= 0 && hf < 1) {
        g.globalAlpha = 0.2 * (1 - hf);
        g.fillStyle = '#a5f3fc';
        g.fillRect(0, 0, AB_W, AB_H);
        g.globalAlpha = 1;
      }
      if (ui.banner) {
        const age = (t - ui.banner.at) / 1500;
        if (age >= 1) ui.banner = null;
        else {
          g.globalAlpha = Math.min(1, (1 - age) * 2);
          label(
            g,
            ui.banner.text,
            AB_W / 2,
            70,
            28,
            ui.banner.text.includes('SAUCER') ? '#fdba74' : '#bae6fd',
            'center',
            900,
          );
          g.globalAlpha = 1;
        }
      }
      if (sim.elapsedMs < 3000)
        label(
          g,
          'Arrows + Space · or hold to aim & auto-fire',
          AB_W / 2,
          AB_H - 24,
          14,
          'rgba(226,232,240,0.8)',
          'center',
          700,
        );
    },
  };

  return function AsteroidBlastGame(props: GameEngineProps) {
    return <TickCanvasGame {...props} game={client} />;
  };
}
