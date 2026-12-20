import { type Art, note, sprite, vista } from '../../kit/materials';

import {
  BALL_BOUNCE,
  BALL_BOUNCE_ACTION,
  BALL_BOUNCE_H,
  BALL_BOUNCE_PLAT_H,
  BALL_BOUNCE_R,
  BALL_BOUNCE_W,
  type BallBounceConfig,
  type BallBouncePlatform,
  type BallBounceSim,
} from '@caseno/shared/gaming';
import type { GameEngineProps } from '../../core/types';
import type { TickClientGame, TickEmit } from '../client-types';
import { circle, label, rrect } from '../fx';
import { TickCanvasGame } from '../TickCanvasGame';

const W = BALL_BOUNCE_W;
const H = BALL_BOUNCE_H;
const R = BALL_BOUNCE_R;
const PH = BALL_BOUNCE_PLAT_H;

interface Impact {
  x: number;
  y: number;
  start: number;
  until: number;
  color: string;
}

interface Ui {
  dragging: boolean;
  dragX: number;
  squashAt: number;
  springAt: Map<number, number>;
  trail: { x: number; y: number }[];
  flies: { x: number; y: number; p: number }[];
  impacts: Impact[];
}

const LEFT_KEYS = ['ArrowLeft', 'a', 'A'];
const RIGHT_KEYS = ['ArrowRight', 'd', 'D'];
const q8 = (x: number) => Math.max(0, Math.min(W, Math.round(x / 8) * 8));

function hills(
  g: CanvasRenderingContext2D,
  off: number,
  base: number,
  amp: number,
  f: number,
  color: string,
): void {
  g.fillStyle = color;
  g.beginPath();
  g.moveTo(0, H);
  for (let x = 0; x <= W; x += 10) {
    const u = (x + off) * f;
    g.lineTo(x, base - amp * (0.55 * Math.sin(u) + 0.3 * Math.sin(u * 2.1 + 0.8) + 0.15 * Math.sin(u * 4.7 + 2)));
  }
  g.lineTo(W, H);
  g.closePath();
  g.fill();
}

function drawBackground(g: CanvasRenderingContext2D, sim: BallBounceSim, ui: Ui, now: number): void {
  // Subtle futuristic horizon grid lines.
  g.strokeStyle = 'rgba(56, 189, 248, 0.08)';
  g.lineWidth = 1;
  const gridOff = (sim.dist * 0.35) % 40;
  for (let x = -gridOff; x <= W; x += 40) {
    g.beginPath();
    g.moveTo(x, 190);
    g.lineTo(x, H);
    g.stroke();
  }
  hills(g, sim.dist * 0.08, 250, 50, 0.009, 'rgba(30,27,75,0.55)');
  hills(g, sim.dist * 0.25, 300, 40, 0.016, 'rgba(15,62,78,0.65)');
  // fireflies
  for (const f of ui.flies) {
    const x = (((f.x - sim.dist * 0.4) % W) + W) % W;
    const y = f.y + Math.sin(now / 700 + f.p) * 8;
    g.globalAlpha = 0.4 + 0.4 * Math.sin(now / 300 + f.p);
    circle(g, x, y, 1.8, '#fef08a');
  }
  g.globalAlpha = 1;
  // the void glows at the bottom
  const v = g.createLinearGradient(0, H - 40, 0, H);
  v.addColorStop(0, 'rgba(244,63,94,0)');
  v.addColorStop(1, 'rgba(244,63,94,0.28)');
  g.fillStyle = v;
  g.fillRect(0, H - 40, W, 40);
}

export function create(art: Art) {
  function drawPlatform(g: CanvasRenderingContext2D, p: BallBouncePlatform, ui: Ui, now: number): void {
    if (p.broken || p.x > W + 20 || p.x + p.w < -20) return;
    let x = p.x;
    const y = p.y;
    const cracking = p.kind === 'crumble' && p.crackedMs >= 0;
    if (cracking) x += Math.sin(now / 18) * 1.5;
    const body = g.createLinearGradient(0, y, 0, y + PH + 8);
    if (p.kind === 'crumble') {
      body.addColorStop(0, cracking ? '#a16207' : '#d6a456');
      body.addColorStop(1, '#78350f');
    } else {
      body.addColorStop(0, '#64748b');
      body.addColorStop(1, '#1e293b');
    }
    rrect(g, x, y, p.w, PH + 6, 7, body, 'rgba(0,0,0,0.35)', 1);
    if (p.kind === 'crumble') {
      g.strokeStyle = 'rgba(69,26,3,0.75)';
      g.lineWidth = 1.3;
      g.beginPath();
      for (let cx = x + 14; cx < x + p.w - 8; cx += 26) {
        g.moveTo(cx, y + 2);
        g.lineTo(cx + 5, y + 9);
        g.lineTo(cx - 2, y + PH + 4);
      }
      g.stroke();
    } else {
      // Illuminated futuristic cyan landing strip.
      rrect(g, x, y - 2, p.w, 6, 3, '#06b6d4');
      rrect(g, x + 4, y - 1, Math.max(0, p.w - 8), 2, 1, '#a5f3fc');
    }
    if (p.kind === 'spring') {
      sprite(g, art.prop, x + p.w / 2, y, 29, 29);
      const cx = x + p.w / 2;
      const since = (now - (ui.springAt.get(p.id) ?? -1e9)) / 1000;
      const squeeze = since < 0.25 ? 1 - 0.5 * Math.sin((since / 0.25) * Math.PI) : 1;
      const hgt = 16 * squeeze;
      g.strokeStyle = '#e2e8f0';
      g.lineWidth = 2.2;
      g.beginPath();
      for (let i = 0; i <= 6; i += 1) {
        const sy = y - (i / 6) * hgt;
        g.lineTo(cx + (i % 2 === 0 ? -7 : 7), sy);
      }
      g.stroke();
      g.save();
      g.shadowColor = '#f43f5e';
      g.shadowBlur = 10;
      rrect(g, cx - 13, y - hgt - 6, 26, 7, 3, '#f43f5e');
      g.restore();
    }
  }

  function drawBall(g: CanvasRenderingContext2D, sim: BallBounceSim, ui: Ui, now: number): void {
    if (sim.elapsedMs - sim.respawnMs < 1000 && Math.floor(now / 90) % 2 === 0) return;

    // Dynamic ground contact shadow projected onto the platform directly below.
    const under = sim.platforms.find(
      (pl) => !pl.broken && sim.ballX >= pl.x && sim.ballX <= pl.x + pl.w && pl.y >= sim.ballY,
    );
    if (under) {
      const gap = Math.max(0, under.y - (sim.ballY + R));
      const k = Math.max(0, 1 - gap / 180);
      if (k > 0.05) {
        g.save();
        g.globalAlpha = k * 0.45;
        g.fillStyle = '#020617';
        g.beginPath();
        g.ellipse(sim.ballX, under.y + 1, R * (0.45 + 0.55 * k), 3.5 * k, 0, 0, Math.PI * 2);
        g.fill();
        g.restore();
      }
    }

    // Expanding impact rings.
    for (let i = ui.impacts.length - 1; i >= 0; i -= 1) {
      const imp = ui.impacts[i]!;
      if (now >= imp.until) {
        ui.impacts.splice(i, 1);
        continue;
      }
      const t = (now - imp.start) / (imp.until - imp.start);
      g.save();
      g.globalAlpha = (1 - t) * 0.85;
      g.strokeStyle = imp.color;
      g.lineWidth = 2.2;
      g.beginPath();
      g.ellipse(imp.x, imp.y, 10 + t * 28, 4 + t * 10, 0, 0, Math.PI * 2);
      g.stroke();
      g.restore();
    }

    for (let i = 0; i < ui.trail.length; i += 1) {
      const t = ui.trail[i]!;
      g.globalAlpha = (i / ui.trail.length) * 0.25;
      circle(g, t.x, t.y, R * (0.5 + (0.5 * i) / ui.trail.length), '#fb923c');
    }
    g.globalAlpha = 1;
    const since = (now - ui.squashAt) / 1000;
    const sq = since < 0.14 ? 1 - 0.28 * Math.sin((since / 0.14) * Math.PI) : 1;
    g.save();
    g.translate(sim.ballX, sim.ballY + (1 - sq) * R);
    g.scale(1 / sq, sq);

    sprite(g, art.hero, 0, 0, R * 2.2, R * 2.2, sim.dist / 14);
    g.restore();
  }

  function hearts(g: CanvasRenderingContext2D, lives: number, max: number): void {
    for (let i = 0; i < max; i += 1) {
      const x = 18 + i * 22;
      const y = 18;
      g.fillStyle = i < lives ? '#fb7185' : 'rgba(255,255,255,0.18)';
      g.beginPath();
      g.moveTo(x, y + 6);
      g.bezierCurveTo(x - 10, y - 2, x - 5, y - 9, x, y - 3);
      g.bezierCurveTo(x + 5, y - 9, x + 10, y - 2, x, y + 6);
      g.fill();
    }
  }

  const gate = (sim: BallBounceSim) => !sim.over && sim.meter.room(sim.elapsedMs);

  const client: TickClientGame<BallBounceConfig, BallBounceSim, Ui> = {
    environment: art.world.src,
    cue: note('triangle', [302, 453, 604], 0.12, 0.065, 1661),
    def: BALL_BOUNCE,
    backdrop: '#1e1b4b',
    initUi: () => ({
      dragging: false,
      dragX: -1,
      squashAt: -1000,
      springAt: new Map(),
      trail: [],
      flies: Array.from({ length: 18 }, () => ({
        x: Math.random() * W,
        y: 60 + Math.random() * 220,
        p: Math.random() * 6,
      })),
      impacts: [],
    }),
    pointerDown: (_sim, p, ui) => {
      ui.dragging = true;
      ui.dragX = q8(p.x);
    },
    pointerMove: (_sim, p, ui) => {
      if (ui.dragging) ui.dragX = q8(p.x);
    },
    pointerUp: (_sim, _p, ui) => {
      ui.dragging = false;
    },
    tick: (sim, ui, keys): TickEmit => {
      const l = LEFT_KEYS.some((k) => keys.has(k));
      const r = RIGHT_KEYS.some((k) => keys.has(k));
      const steer = l === r ? 0 : l ? -1 : 1;
      const keyMode = sim.targetX < 0;
      if (steer !== 0 || (keyMode && sim.steer !== 0)) {
        if ((steer !== sim.steer || !keyMode) && gate(sim)) return [BALL_BOUNCE_ACTION.keys, steer + 1];
        return null;
      }
      // drag steering: send the finger's x when it moved ≥ 8 px and ≥ 80 ms after the last input
      if (
        ui.dragging &&
        ui.dragX >= 0 &&
        Math.abs(ui.dragX - sim.targetX) >= 8 &&
        sim.elapsedMs - sim.meter.last() >= 80 &&
        gate(sim)
      ) {
        return [BALL_BOUNCE_ACTION.target, ui.dragX];
      }
      return null;
    },
    captureKeys: ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', ' '],
    hud: (sim) => [
      { label: 'Lives', value: sim.lives, tone: sim.lives <= 1 ? 'bad' : 'good' },
      { label: 'Gems', value: sim.gemsTaken, tone: 'accent' },
      { label: 'Dist', value: `${Math.round(sim.dist / 10)}m` },
    ],
    onFx: (fx, api, sim, ui) => {
      const x = fx.x ?? 0;
      const y = fx.y ?? 0;
      const pan = (x / W) * 2 - 1;
      switch (fx.kind) {
        case 'bounce':
          ui.squashAt = performance.now();
          ui.impacts.push({
            x,
            y: y + R * 0.5,
            start: ui.squashAt,
            until: ui.squashAt + 340,
            color: fx.text === 'crumble' ? '#fbbf24' : '#67e8f9',
          });
          api.burst(x, y, fx.text === 'crumble' ? '#d6a456' : '#bbf7d0', 5, 80);
          if (fx.v) api.pop(x, y - 30, `+${fx.v}`, '#e2e8f0', 13);
          api.gameSfx?.('elasticBounce', { pan });
          break;
        case 'spring': {
          ui.squashAt = performance.now();
          ui.impacts.push({ x, y: y + R * 0.5, start: ui.squashAt, until: ui.squashAt + 420, color: '#fda4af' });
          const p = sim.platforms.find((pl) => pl.kind === 'spring' && x >= pl.x - 20 && x <= pl.x + pl.w + 20);
          if (p) ui.springAt.set(p.id, performance.now());
          api.burst(x, y, '#fda4af', 12, 160);
          if (fx.v) api.pop(x, y - 30, `BOING +${fx.v}`, '#fecdd3', 15);
          api.gameSfx?.('springBoost', { pan });
          break;
        }
        case 'gem':
          api.burst(x, y, '#67e8f9', 14, 160);
          api.pop(x, y - 16, `+${fx.v}`, '#a5f3fc', 17);
          api.gameSfx?.('comboRing', { pan });
          break;
        case 'crumble':
          api.burst(x, y + 6, '#b45309', 18, 140);
          api.gameSfx?.('platformCrack', { pan });
          break;
        case 'fall':
          api.shake(8);
          api.burst(x, H - 6, '#f43f5e', 16, 200);
          api.sfx(fx.v === 0 ? 'lose' : 'bad');
          break;
        case 'respawn':
          api.burst(x, y, '#fdba74', 12, 120);
          api.sfx('select');
          break;
        default:
          break;
      }
    },
    draw: (g, sim, ui, now, cfg, still, low) => {
      const seconds = still ? 0 : sim.elapsedMs / 1000;
      vista(
        { ...art, g, time: seconds, width: client.def.meta.width, height: client.def.meta.height, low, still },
        '#200b3280',
        '#030b19c0',
      );
      drawBackground(g, sim, ui, now);
      for (const p of sim.platforms) drawPlatform(g, p, ui, now);
      for (const gem of sim.gems) {
        if (gem.taken || gem.x < -20 || gem.x > W + 20) continue;
        const by = gem.y + Math.sin(now / 260 + gem.id) * 3;
        const hue = (now / 12 + gem.id * 40) % 360;
        g.save();
        g.shadowColor = `hsl(${hue},100%,70%)`;
        g.shadowBlur = 14;
        g.fillStyle = `hsl(${hue},90%,68%)`;
        g.beginPath();
        g.moveTo(gem.x, by - 10);
        g.lineTo(gem.x + 8, by - 2);
        g.lineTo(gem.x, by + 10);
        g.lineTo(gem.x - 8, by - 2);
        g.closePath();
        g.fill();
        g.restore();
        g.fillStyle = 'rgba(255,255,255,0.7)';
        g.beginPath();
        g.moveTo(gem.x, by - 10);
        g.lineTo(gem.x + 3, by - 2);
        g.lineTo(gem.x - 3, by - 2);
        g.closePath();
        g.fill();
      }
      ui.trail.push({ x: sim.ballX, y: sim.ballY });
      if (ui.trail.length > 8) ui.trail.shift();
      drawBall(g, sim, ui, now);
      if (ui.dragging && ui.dragX >= 0 && !sim.over) {
        g.strokeStyle = 'rgba(255,255,255,0.35)';
        g.setLineDash([3, 5]);
        g.beginPath();
        g.moveTo(ui.dragX, H - 30);
        g.lineTo(ui.dragX, H - 4);
        g.stroke();
        g.setLineDash([]);
        circle(g, ui.dragX, H - 12, 5, 'rgba(255,255,255,0.5)');
      }
      hearts(g, sim.lives, cfg.lives);
      if (sim.elapsedMs < 3000 && !sim.over) {
        g.globalAlpha = Math.max(0, 1 - sim.elapsedMs / 3000);
        label(g, 'Drag or hold ← → to steer', W / 2, 40, 16, '#f8fafc', 'center', 800);
        g.globalAlpha = 1;
      }
      if (sim.over) {
        rrect(g, W / 2 - 150, H / 2 - 48, 300, 96, 18, 'rgba(15,23,42,0.78)', 'rgba(255,255,255,0.25)', 1.5);
        label(
          g,
          sim.lives <= 0 ? 'OUT OF BOUNCES!' : "TIME'S UP!",
          W / 2,
          H / 2 - 14,
          26,
          sim.lives <= 0 ? '#fda4af' : '#a7f3d0',
          'center',
          900,
        );
        label(g, `${Math.round(sim.dist / 10)} m · ${sim.gemsTaken} gems`, W / 2, H / 2 + 20, 15, '#e2e8f0');
      }
    },
  };

  return function BallBounceGame(props: GameEngineProps) {
    return <TickCanvasGame {...props} game={client} />;
  };
}
