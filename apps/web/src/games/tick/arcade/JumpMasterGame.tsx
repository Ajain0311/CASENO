import { type Art, note, sprite, vista } from '../../kit/materials';

import {
  JUMP_MASTER,
  JUMP_MASTER_ACTION,
  JUMP_MASTER_FLOOR_Y,
  JUMP_MASTER_H,
  JUMP_MASTER_PLAT_H,
  JUMP_MASTER_PLAT_W,
  JUMP_MASTER_W,
  type JumpMasterConfig,
  type JumpMasterPlatform,
  type JumpMasterSim,
} from '@caseno/shared/gaming';
import type { GameEngineProps } from '../../core/types';
import type { TickClientGame, TickEmit } from '../client-types';
import { circle, gloss, label, rrect } from '../fx';
import { TickCanvasGame } from '../TickCanvasGame';

const W = JUMP_MASTER_W;
const H = JUMP_MASTER_H;
const PW = JUMP_MASTER_PLAT_W;
const PH = JUMP_MASTER_PLAT_H;

interface Crumb {
  x: number;
  h: number;
  vy: number;
  rot: number;
}

interface Ui {
  dragging: boolean;
  dragX: number;
  jumpAt: number;
  springAt: Map<number, number>;
  crumbs: Crumb[];
  last: number;
  face: number;
  stars: { x: number; y: number; r: number }[];
  isles: { x: number; y: number; s: number }[];
}

const LEFT_KEYS = ['ArrowLeft', 'a', 'A'];
const RIGHT_KEYS = ['ArrowRight', 'd', 'D'];
const sy = (sim: JumpMasterSim, h: number) => JUMP_MASTER_FLOOR_Y - (h - sim.cam);

function sky(g: CanvasRenderingContext2D, sim: JumpMasterSim, ui: Ui, now: number): void {
  const t = Math.min(1, sim.cam / 12000);

  g.fillStyle = 'rgba(10,9,40,' + t * 0.8 + ')';
  g.fillRect(0, 0, W, H);
  if (t > 0.25) {
    g.globalAlpha = Math.min(1, (t - 0.25) * 2);
    for (const s of ui.stars) {
      const y = (((s.y + sim.cam * 0.05) % H) + H) % H;
      circle(g, s.x, y, s.r * (0.75 + 0.25 * Math.sin(now / 300 + s.x)), '#f8fafc');
    }
    g.globalAlpha = 1;
  }
  // floating islands (parallax)
  for (const isl of ui.isles) {
    const y = ((((isl.y + sim.cam * 0.25 * isl.s) % (H + 160)) + H + 160) % (H + 160)) - 80;
    g.globalAlpha = 0.35 + 0.2 * isl.s;
    g.fillStyle = '#334155';
    g.beginPath();
    g.moveTo(isl.x - 40 * isl.s, y);
    g.lineTo(isl.x + 40 * isl.s, y);
    g.lineTo(isl.x + 10 * isl.s, y + 30 * isl.s);
    g.lineTo(isl.x - 14 * isl.s, y + 22 * isl.s);
    g.closePath();
    g.fill();
    g.fillStyle = '#4ade80';
    g.fillRect(isl.x - 40 * isl.s, y - 4 * isl.s, 80 * isl.s, 5 * isl.s);
    g.globalAlpha = 1;
  }
  // height markers
  g.setLineDash([6, 8]);
  g.strokeStyle = 'rgba(255,255,255,0.25)';
  g.lineWidth = 1;
  const first = Math.ceil((sim.cam - 60) / 1000) * 1000;
  for (let h = first; h < sim.cam + H; h += 1000) {
    if (h <= 0) continue;
    const y = sy(sim, h);
    g.beginPath();
    g.moveTo(0, y);
    g.lineTo(W, y);
    g.stroke();
    label(g, `${h / 10} m`, W - 8, y - 9, 11, 'rgba(255,255,255,0.55)', 'right', 800);
  }
  g.setLineDash([]);
}

export function create(art: Art) {
  function platform(
    g: CanvasRenderingContext2D,
    sim: JumpMasterSim,
    p: JumpMasterPlatform,
    ui: Ui,
    now: number,
  ): void {
    if (p.broken) return;
    const y = sy(sim, p.h);
    if (y < -30 || y > H + 30) return;
    const x = p.x;
    sprite(g, art.prop, x + PW / 2, y + 9, PW, 44, 0, 0.8);
    if (p.kind === 'breaking') {
      rrect(g, x, y, PW, PH, 5, '#a16207', 'rgba(69,26,3,0.6)', 1);
      g.strokeStyle = 'rgba(69,26,3,0.9)';
      g.lineWidth = 1.4;
      g.beginPath();
      g.moveTo(x + PW * 0.35, y);
      g.lineTo(x + PW * 0.45, y + PH * 0.6);
      g.lineTo(x + PW * 0.4, y + PH);
      g.moveTo(x + PW * 0.7, y);
      g.lineTo(x + PW * 0.62, y + PH);
      g.stroke();
      return;
    }
    const moving = p.kind === 'moving';
    const grd = g.createLinearGradient(0, y, 0, y + PH);
    grd.addColorStop(0, moving ? '#7dd3fc' : '#86efac');
    grd.addColorStop(1, moving ? '#0369a1' : '#15803d');
    if (moving) {
      g.save();
      g.shadowColor = '#38bdf8';
      g.shadowBlur = 10;
      rrect(g, x, y, PW, PH, 6, grd);
      g.restore();
      g.fillStyle = 'rgba(255,255,255,0.75)';
      const dir = Math.sign(p.vx) || 1;
      for (const ox of [PW * 0.3, PW * 0.6]) {
        g.beginPath();
        g.moveTo(x + ox + dir * 4, y + PH / 2);
        g.lineTo(x + ox - dir * 3, y + 2.5);
        g.lineTo(x + ox - dir * 3, y + PH - 2.5);
        g.closePath();
        g.fill();
      }
    } else {
      rrect(g, x, y, PW, PH, 6, grd, 'rgba(20,83,45,0.6)', 1);
      g.fillStyle = 'rgba(255,255,255,0.35)';
      g.fillRect(x + 5, y + 2, PW - 10, 2);
    }
    if (p.kind === 'spring') {
      const cx = x + PW / 2;
      const since = (now - (ui.springAt.get(p.id) ?? -1e9)) / 1000;
      const hgt = since < 0.3 ? 16 + 10 * Math.sin((since / 0.3) * Math.PI) : 12;
      g.strokeStyle = '#e2e8f0';
      g.lineWidth = 2;
      g.beginPath();
      for (let i = 0; i <= 5; i += 1) g.lineTo(cx + (i % 2 === 0 ? -6 : 6), y - (i / 5) * hgt);
      g.stroke();
      rrect(g, cx - 11, y - hgt - 5, 22, 6, 3, '#f43f5e');
    }
  }

  function mine(g: CanvasRenderingContext2D, x: number, y: number, now: number): void {
    g.save();
    g.translate(x, y);
    g.rotate(now / 260);
    g.shadowColor = '#f97316';
    g.shadowBlur = 16;
    g.fillStyle = '#ea580c';
    g.beginPath();
    for (let i = 0; i < 16; i += 1) {
      const r = i % 2 === 0 ? 17 : 10;
      const a = (i * Math.PI) / 8;
      if (i === 0) g.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      else g.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    g.closePath();
    g.fill();
    g.restore();
    circle(g, x, y, 8, gloss(g, x, y, 8, '#fef08a', '#dc2626'));
    if (Math.floor(now / 90) % 3 === 0) {
      g.strokeStyle = '#fde047';
      g.lineWidth = 1.5;
      g.beginPath();
      g.moveTo(x - 20, y - 6);
      g.lineTo(x - 13, y + 1);
      g.lineTo(x - 22, y + 6);
      g.stroke();
    }
  }

  function hopper(
    g: CanvasRenderingContext2D,
    x: number,
    y: number,
    sim: JumpMasterSim,
    ui: Ui,
    now: number,
  ): void {
    const since = (now - ui.jumpAt) / 1000;
    const squash =
      since < 0.12 ? 1 - 0.3 * Math.sin((since / 0.12) * Math.PI) : 1 + Math.min(0.12, Math.max(0, sim.vy) / 6000);
    g.save();
    g.translate(x, y);
    g.scale(ui.face * (1 / squash) ** 0.5, squash);

    sprite(g, art.hero, 0, 0, 44, 44, sim.vy > 0 ? -0.26 : 0.22);
    g.restore();
  }

  const gate = (sim: JumpMasterSim) => !sim.over && sim.meter.room(sim.elapsedMs);

  const client: TickClientGame<JumpMasterConfig, JumpMasterSim, Ui> = {
    environment: art.world.src,
    cue: note('triangle', [308, 462, 616], 0.12, 0.065, 1694),
    def: JUMP_MASTER,
    backdrop: '#0f172a',
    initUi: () => ({
      dragging: false,
      dragX: -1,
      jumpAt: -1000,
      springAt: new Map(),
      crumbs: [],
      last: 0,
      face: 1,
      stars: Array.from({ length: 50 }, () => ({
        x: Math.random() * W,
        y: Math.random() * H,
        r: 0.5 + Math.random() * 1.3,
      })),
      isles: Array.from({ length: 5 }, (_, i) => ({
        x: 30 + Math.random() * (W - 60),
        y: i * 150,
        s: 0.5 + Math.random() * 0.6,
      })),
    }),
    pointerDown: (_s, p, ui) => {
      ui.dragging = true;
      ui.dragX = Math.round(p.x / 6) * 6;
    },
    pointerMove: (_s, p, ui) => {
      if (ui.dragging) ui.dragX = Math.round(p.x / 6) * 6;
    },
    pointerUp: (_s, _p, ui) => {
      ui.dragging = false;
    },
    tick: (sim, ui, keys): TickEmit => {
      const l = LEFT_KEYS.some((k) => keys.has(k));
      const r = RIGHT_KEYS.some((k) => keys.has(k));
      const steer = l === r ? 0 : l ? -1 : 1;
      const keyMode = sim.targetX < 0;
      if (steer !== 0 || (keyMode && sim.steer !== 0)) {
        if ((steer !== sim.steer || !keyMode) && gate(sim)) return [JUMP_MASTER_ACTION.keys, steer + 1];
        return null;
      }
      // drag: send the finger's x when it moved ≥ 6 px and ≥ 80 ms after the last input
      if (
        ui.dragging &&
        ui.dragX >= 0 &&
        Math.abs(ui.dragX - sim.targetX) >= 6 &&
        sim.elapsedMs - sim.meter.last() >= 80 &&
        gate(sim)
      ) {
        return [JUMP_MASTER_ACTION.target, Math.max(0, Math.min(W, ui.dragX))];
      }
      return null;
    },
    captureKeys: ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', ' '],
    hud: (sim) => [
      { label: 'Height', value: `${Math.floor(sim.maxH / 10)}m`, tone: 'accent' },
      { label: 'Coins', value: sim.coinsTaken },
      ...(sim.stomps > 0 ? [{ label: 'Stomps', value: sim.stomps, tone: 'good' as const }] : []),
    ],
    onFx: (fx, api, sim, ui) => {
      const x = fx.x ?? 0;
      const y = sy(sim, fx.y ?? 0);
      const pan = (x / W) * 2 - 1;
      switch (fx.kind) {
        case 'jump':
          ui.jumpAt = performance.now();
          api.burst(x, y, 'rgba(255,255,255,0.8)', 4, 60);
          api.gameSfx?.('jumpLaunch', { pan });
          break;
        case 'spring':
          ui.jumpAt = performance.now();
          ui.springAt.set(fx.v ?? 0, performance.now());
          api.burst(x, y, '#fda4af', 14, 180);
          api.pop(x, y - 30, 'BOING!', '#fecdd3', 16);
          api.gameSfx?.('comboJump', { pan, pitchShift: 1.15 });
          break;
        case 'break':
          ui.crumbs.push({ x: x - PW / 2, h: fx.y ?? 0, vy: 0, rot: 0 });
          api.burst(x, y + 4, '#a16207', 12, 120);
          api.gameSfx?.('platformLand', { pan });
          break;
        case 'coin':
          api.burst(x, y, '#facc15', 10, 140);
          api.pop(x, y - 14, `+${fx.v}`, '#fde68a', 15);
          api.gameSfx?.('comboJump', { pan });
          break;
        case 'stomp':
          api.burst(x, y, '#fb923c', 20, 200);
          api.pop(x, y - 18, `STOMP +${fx.v}`, '#fed7aa', 17);
          api.shake(4);
          api.gameSfx?.('comboJump', { pan, step: 4 });
          break;
        case 'milestone':
          api.pop(W / 2, 140, `${fx.v ?? 0} m!`, '#ffffff', 26);
          api.gameSfx?.('heightMilestone');
          break;
        case 'zap':
          api.burst(x, y - 18, '#fde047', 26, 240);
          api.shake(10);
          api.sfx('lose');
          break;
        case 'fall':
          api.shake(6);
          api.sfx('lose');
          break;
        default:
          break;
      }
    },
    draw: (g, sim, ui, now, _cfg, still, low) => {
      const seconds = still ? 0 : sim.elapsedMs / 1000;
      vista(
        { ...art, g, time: seconds, width: client.def.meta.width, height: client.def.meta.height, low, still },
        '#18355780',
        '#030b19c0',
      );
      const dt = ui.last ? Math.min(0.05, (now - ui.last) / 1000) : 0;
      ui.last = now;
      if (Math.abs(sim.vx) > 20) ui.face = sim.vx > 0 ? 1 : -1;
      sky(g, sim, ui, now);
      for (const p of sim.platforms) platform(g, sim, p, ui, now);
      for (let i = ui.crumbs.length - 1; i >= 0; i -= 1) {
        const c = ui.crumbs[i]!;
        c.vy += 900 * dt;
        c.h -= c.vy * dt;
        c.rot += dt * 2;
        const y = sy(sim, c.h);
        if (y > H + 40) {
          ui.crumbs.splice(i, 1);
          continue;
        }
        g.save();
        g.translate(c.x + PW / 4, y);
        g.rotate(-c.rot);
        rrect(g, -PW / 4, 0, PW / 2 - 2, PH, 4, '#a16207');
        g.restore();
        g.save();
        g.translate(c.x + (PW * 3) / 4, y);
        g.rotate(c.rot);
        rrect(g, -PW / 4 + 2, 0, PW / 2 - 2, PH, 4, '#92400e');
        g.restore();
      }
      for (const c of sim.coins) {
        const y = sy(sim, c.h);
        if (y < -20 || y > H + 20) continue;
        const w = Math.max(2, Math.abs(Math.cos(now / 200 + c.id)) * 9);
        g.save();
        g.shadowColor = '#facc15';
        g.shadowBlur = 10;
        g.beginPath();
        g.ellipse(c.x, y, w, 9, 0, 0, Math.PI * 2);
        g.fillStyle = gloss(g, c.x, y, 9, '#fef9c3', '#d97706');
        g.fill();
        g.restore();
      }
      for (const z of sim.hazards) {
        const y = sy(sim, z.h);
        if (y > -30 && y < H + 30) mine(g, z.x, y, now);
      }
      const py = sy(sim, sim.h);
      // Squash-and-stretch based on vertical velocity
      const stretch = Math.max(-0.16, Math.min(0.18, sim.vy / 2600));
      g.save();
      g.translate(sim.x, py);
      g.scale(1 - stretch * 0.65, 1 + stretch);
      hopper(g, 0, 0, sim, ui, now);
      g.restore();
      // wrap ghost
      if (sim.x < 16) hopper(g, sim.x + W + 28, py, sim, ui, now);
      else if (sim.x > W - 16) hopper(g, sim.x - W - 28, py, sim, ui, now);

      const danger = g.createLinearGradient(0, H - 50, 0, H);
      danger.addColorStop(0, 'rgba(244,63,94,0)');
      danger.addColorStop(1, 'rgba(244,63,94,0.3)');
      g.fillStyle = danger;
      g.fillRect(0, H - 50, W, 50);
      if (ui.dragging && !sim.over) {
        circle(g, ui.dragX, H - 16, 6, 'rgba(255,255,255,0.5)');
      }
      if (sim.elapsedMs < 3000 && !sim.over) {
        g.globalAlpha = Math.max(0, 1 - sim.elapsedMs / 3000);
        label(g, 'Drag or hold ← → to steer', W / 2, 90, 16, '#0f172a', 'center', 800);
        g.globalAlpha = 1;
      }
      if (sim.over) {
        rrect(g, 30, H / 2 - 60, W - 60, 96, 18, 'rgba(15,23,42,0.8)', 'rgba(192,132,252,0.6)', 1.5);
        label(
          g,
          sim.fell ? 'DOWN YOU GO!' : "TIME'S UP!",
          W / 2,
          H / 2 - 28,
          28,
          sim.fell ? '#f0abfc' : '#a7f3d0',
          'center',
          900,
        );
        label(g, `${Math.floor(sim.maxH / 10)} m · ${sim.coinsTaken} coins`, W / 2, H / 2 + 6, 15, '#e2e8f0');
      }
    },
  };

  return function JumpMasterGame(props: GameEngineProps) {
    return <TickCanvasGame {...props} game={client} />;
  };
}
