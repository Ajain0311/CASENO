import { type Art, note, sprite, vista } from '../../kit/materials';
import { horizon as artHorizon } from '../../kit/scenery';
import {
  SKY_HOPPER,
  SKY_HOPPER_GROUND,
  SKY_HOPPER_H,
  SKY_HOPPER_PILLAR_W,
  SKY_HOPPER_R,
  SKY_HOPPER_W,
  SKY_HOPPER_X,
  type SkyHopperConfig,
  type SkyHopperSim,
} from '@caseno/shared/gaming';
import type { GameEngineProps } from '../../core/types';
import type { TickClientGame, TickEmit } from '../client-types';
import { circle, gloss, label, rrect } from '../fx';
import { TickCanvasGame } from '../TickCanvasGame';

const W = SKY_HOPPER_W;
const H = SKY_HOPPER_H;
const GY = SKY_HOPPER_GROUND;

interface Ui {
  flapAt: number;
  deadAt: number;
  banner: { text: string; at: number } | null;
  stars: { x: number; y: number; r: number }[];
}

/** Sky palettes per stage: [top, bottom, pillar light, pillar dark]. */
const STAGES: [string, string, string, string][] = [
  ['#f97316', '#fde68a', '#2dd4bf', '#0f766e'],
  ['#7c3aed', '#f9a8d4', '#a78bfa', '#5b21b6'],
  ['#0b1030', '#3730a3', '#22d3ee', '#155e75'],
  ['#0e7490', '#a5f3fc', '#f472b6', '#9d174d'],
];

const hex = (h: string) =>
  [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)] as const;
function mix(a: string, b: string, t: number): string {
  const x = hex(a);
  const y = hex(b);
  return `rgb(${Math.round(x[0] + (y[0] - x[0]) * t)},${Math.round(x[1] + (y[1] - x[1]) * t)},${Math.round(x[2] + (y[2] - x[2]) * t)})`;
}

function palette(sim: SkyHopperSim): { top: string; bot: string; pl: string; pd: string; night: number } {
  const s = sim.passedCount / 10;
  const i = Math.floor(s) % STAGES.length;
  const j = (i + 1) % STAGES.length;
  // hold each stage, then blend over the last 30% toward the next one
  const f = Math.max(0, (s - Math.floor(s) - 0.7) / 0.3);
  const A = STAGES[i]!;
  const B = STAGES[j]!;
  const night = (i === 2 ? 1 - f : 0) + (j === 2 ? f : 0);
  return {
    top: mix(A[0], B[0], f),
    bot: mix(A[1], B[1], f),
    pl: mix(A[2], B[2], f),
    pd: mix(A[3], B[3], f),
    night,
  };
}

function ridge(
  g: CanvasRenderingContext2D,
  offset: number,
  base: number,
  amp: number,
  freq: number,
  color: string,
): void {
  g.fillStyle = color;
  g.beginPath();
  g.moveTo(0, GY);
  for (let x = 0; x <= W; x += 8) {
    const u = (x + offset) * freq;
    g.lineTo(x, base - amp * (0.6 * Math.sin(u) + 0.3 * Math.sin(u * 2.3 + 1.7) + 0.1 * Math.sin(u * 5.1)));
  }
  g.lineTo(W, GY);
  g.closePath();
  g.fill();
}

function cloud(g: CanvasRenderingContext2D, x: number, y: number, s: number, alpha: number): void {
  g.fillStyle = `rgba(255,255,255,${alpha})`;
  for (const [dx, dy, r] of [
    [0, 0, 16],
    [18, -8, 20],
    [38, 0, 15],
    [20, 6, 16],
  ] as const) {
    g.beginPath();
    g.arc(x + dx * s, y + dy * s, r * s, 0, Math.PI * 2);
    g.fill();
  }
}

export function create(art: Art) {
  function drawWorld(
    g: CanvasRenderingContext2D,
    sim: SkyHopperSim,
    ui: Ui,
    now: number,
  ): ReturnType<typeof palette> {
    const pal = palette(sim);
    const grd = g.createLinearGradient(0, 0, 0, GY);
    grd.addColorStop(0, pal.top);
    grd.addColorStop(1, pal.bot);
    g.fillStyle = grd;
    g.globalAlpha = 0.38;
    g.fillRect(0, 0, W, H);
    g.globalAlpha = 1;
    if (pal.night > 0) {
      g.globalAlpha = pal.night;
      for (const s of ui.stars) circle(g, s.x, s.y, s.r * (0.8 + 0.2 * Math.sin(now / 300 + s.x)), '#f8fafc');
      g.globalAlpha = 1;
    }
    // sun / moon
    const sx = W - 70 - ((sim.dist * 0.02) % 40);
    g.save();
    g.shadowColor = pal.night > 0.5 ? '#e0e7ff' : '#fef08a';
    g.shadowBlur = 30;
    circle(g, sx, 96, 26, pal.night > 0.5 ? '#e0e7ff' : '#fef9c3');
    g.restore();
    artHorizon(g, W, GY, 'M0 0V-91H9V-182L22 -199 35 -182V-125H57V-76H101V0Z', '#24468355', 108, 3);
    const d = sim.dist;
    for (let i = 0; i < 4; i += 1) {
      const cx = ((((i * 140 - d * 0.18) % (W + 160)) + W + 160) % (W + 160)) - 80;
      cloud(g, cx, 60 + i * 38, 0.8 + (i % 2) * 0.35, 0.55 - pal.night * 0.35);
    }
    ridge(g, d * 0.12, GY - 120, 40, 0.011, 'rgba(30,41,99,0.28)');
    ridge(g, d * 0.3, GY - 60, 28, 0.02, 'rgba(15,60,70,0.35)');
    return pal;
  }

  function drawPillar(
    g: CanvasRenderingContext2D,
    x: number,
    y0: number,
    y1: number,
    pal: ReturnType<typeof palette>,
    capAtBottom: boolean,
  ): void {
    sprite(g, art.prop, x + 26, y0 === 0 ? y1 - 14 : y0 + 16, 70, 62);
    if (y1 <= y0) return;
    const grd = g.createLinearGradient(x, 0, x + SKY_HOPPER_PILLAR_W, 0);
    grd.addColorStop(0, pal.pd);
    grd.addColorStop(0.35, pal.pl);
    grd.addColorStop(1, pal.pd);
    g.fillStyle = grd;
    g.fillRect(x + 4, y0, SKY_HOPPER_PILLAR_W - 8, y1 - y0);
    g.fillStyle = 'rgba(255,255,255,0.25)';
    g.fillRect(x + 14, y0, 5, y1 - y0);
    // faceted crystal crown at the gap end (kept inside the pillar's hitbox)
    const edge = capAtBottom ? y1 : y0;
    const into = capAtBottom ? -1 : 1;
    const crownH = 20;
    g.fillStyle = grd;
    g.beginPath();
    g.moveTo(x, edge + into * crownH);
    g.lineTo(x + 10, edge);
    g.lineTo(x + SKY_HOPPER_PILLAR_W - 10, edge);
    g.lineTo(x + SKY_HOPPER_PILLAR_W, edge + into * crownH);
    g.closePath();
    g.fill();
    g.strokeStyle = 'rgba(255,255,255,0.6)';
    g.lineWidth = 1.5;
    g.stroke();
    const gx = x + SKY_HOPPER_PILLAR_W / 2;
    const gy = edge + into * 10;
    g.save();
    g.shadowColor = pal.pl;
    g.shadowBlur = 14;
    g.fillStyle = 'rgba(255,255,255,0.9)';
    g.beginPath();
    g.moveTo(gx, gy - 6);
    g.lineTo(gx + 6, gy);
    g.lineTo(gx, gy + 6);
    g.lineTo(gx - 6, gy);
    g.closePath();
    g.fill();
    g.restore();
  }

  function drawCoin(g: CanvasRenderingContext2D, x: number, y: number, now: number): void {
    const w = Math.max(2, Math.abs(Math.cos(now / 220 + x * 0.01)) * 10);
    g.save();
    g.shadowColor = '#facc15';
    g.shadowBlur = 14;
    g.beginPath();
    g.ellipse(x, y, w, 10, 0, 0, Math.PI * 2);
    g.fillStyle = gloss(g, x, y, 10, '#fef9c3', '#d97706');
    g.fill();
    g.restore();
    if (w > 5) label(g, '★', x, y + 1, 10, 'rgba(146,64,14,0.8)', 'center', 900);
  }

  /** An original round "sky puff" critter: fluffy body, leaf wing, sprout on top. */
  function drawPuff(g: CanvasRenderingContext2D, sim: SkyHopperSim, ui: Ui, now: number): void {
    let y = sim.y;
    if (!sim.started) y += Math.sin(now / 220) * 4;
    const tilt = sim.dead ? Math.min(1.6, (now - ui.deadAt) / 300) : Math.max(-0.45, Math.min(1.1, sim.vy / 560));
    const flapPhase = Math.max(0, 1 - (now - ui.flapAt) / 220);
    g.save();
    // Wing sparkle trail behind flying character
    if (sim.started && !sim.dead) {
      for (let i = 1; i <= 4; i += 1) {
        const tx = SKY_HOPPER_X - i * 11;
        const ty = y + Math.sin(now / 90 + i) * 3;
        circle(g, tx, ty, 3.2 - i * 0.5, 'rgba(251, 207, 232, 0.45)');
      }
    }
    g.translate(SKY_HOPPER_X, y);
    g.rotate(tilt);
    const r = SKY_HOPPER_R + 2;

    sprite(g, art.hero, 0, 0, r * 2.6, r * 2.6, -flapPhase * 0.22);
    g.restore();
  }

  function drawGround(g: CanvasRenderingContext2D, sim: SkyHopperSim, pal: ReturnType<typeof palette>): void {
    // a glowing crystal field instead of a lawn
    const grd = g.createLinearGradient(0, GY, 0, H);
    grd.addColorStop(0, '#6d28d9');
    grd.addColorStop(1, '#1e1b4b');
    g.fillStyle = grd;
    g.fillRect(0, GY, W, H - GY);
    const off = sim.dist % 46;
    for (let x = -off - 23; x < W + 46; x += 46) {
      g.fillStyle = 'rgba(196,181,253,0.75)';
      g.beginPath();
      g.moveTo(x, GY + 2);
      g.lineTo(x + 7, GY - 10);
      g.lineTo(x + 14, GY + 2);
      g.closePath();
      g.fill();
      g.fillStyle = 'rgba(244,114,182,0.6)';
      g.beginPath();
      g.moveTo(x + 20, GY + 2);
      g.lineTo(x + 25, GY - 6);
      g.lineTo(x + 30, GY + 2);
      g.closePath();
      g.fill();
    }
    g.fillStyle = 'rgba(255,255,255,0.12)';
    const off2 = (sim.dist * 1.0) % 60;
    for (let x = -off2; x < W; x += 60) g.fillRect(x, GY + 24, 26, 3);
    if (pal.night > 0) {
      g.fillStyle = `rgba(2,6,23,${0.35 * pal.night})`;
      g.fillRect(0, GY, W, H - GY);
    }
  }

  const flap = (sim: SkyHopperSim): TickEmit => (sim.over || !sim.meter.room(sim.elapsedMs) ? null : [0]);

  const client: TickClientGame<SkyHopperConfig, SkyHopperSim, Ui> = {
    environment: art.world.src,
    cue: note('triangle', [298, 447, 596], 0.12, 0.065, 1639),
    def: SKY_HOPPER,
    backdrop: '#0b1030',
    initUi: () => ({
      flapAt: -1000,
      deadAt: 0,
      banner: null,
      stars: Array.from({ length: 40 }, () => ({
        x: Math.random() * W,
        y: Math.random() * (GY - 140),
        r: 0.6 + Math.random() * 1.3,
      })),
    }),
    pointerDown: (sim) => flap(sim),
    keyDown: (sim, key) =>
      key === ' ' || key === 'ArrowUp' || key === 'w' || key === 'W' || key === 'Enter' ? flap(sim) : null,
    captureKeys: [' ', 'ArrowUp', 'ArrowDown', 'Enter'],
    hud: (sim) => [
      { label: 'Pillars', value: sim.passedCount, tone: 'accent' },
      { label: 'Coins', value: sim.coins },
      ...(sim.perfectStreak > 1 ? [{ label: 'Streak', value: sim.perfectStreak, tone: 'good' as const }] : []),
    ],
    onFx: (fx, api, _sim, ui) => {
      const x = fx.x ?? 0;
      const y = fx.y ?? 0;
      const pan = (x / W) * 2 - 1;
      switch (fx.kind) {
        case 'flap':
          ui.flapAt = performance.now();
          api.burst(x - 10, y + 8, 'rgba(255,255,255,0.8)', 4, 60);
          api.gameSfx?.('wingFlap', { pan });
          break;
        case 'coin':
          api.burst(x, y, '#facc15', 14, 160);
          api.pop(x, y - 16, `+${fx.v}`, '#fde047', 18);
          api.gameSfx?.('perfectClear', { pan });
          break;
        case 'pass':
          if (fx.text === 'perfect') {
            api.pop(x + 10, y - 26, `PERFECT +${fx.v}`, '#a7f3d0', 15);
            api.burst(x, y, '#6ee7b7', 8, 120);
            api.gameSfx?.('perfectClear', { pan });
          } else {
            api.pop(x + 10, y - 26, `+${fx.v}`, '#f8fafc', 15);
            api.gameSfx?.('gatePass', { pan });
          }
          break;
        case 'level':
          ui.banner = { text: `STAGE ${fx.v}`, at: performance.now() };
          api.gameSfx?.('perfectClear', { pitchShift: 1.15 });
          break;
        case 'crash':
          ui.deadAt = performance.now();
          api.burst(x, y, '#f472b6', 26, 240);
          api.burst(x, y, '#ffffff', 12, 160);
          api.shake(10);
          api.gameSfx?.('cloudBump', { pan });
          break;
        default:
          break;
      }
    },
    draw: (g, sim, ui, now, _cfg, still, low) => {
      const seconds = still ? 0 : sim.elapsedMs / 1000;
      vista(
        { ...art, g, time: seconds, width: client.def.meta.width, height: client.def.meta.height, low, still },
        '#165e8880',
        '#030b19c0',
      );
      const pal = drawWorld(g, sim, ui, now);
      for (const p of sim.pillars) {
        const top = p.gapY - p.gap / 2;
        const bot = p.gapY + p.gap / 2;
        drawPillar(g, p.x, -10, top, pal, true);
        drawPillar(g, p.x, bot, GY, pal, false);
        if (p.coin && !p.coin.taken) drawCoin(g, p.x + SKY_HOPPER_PILLAR_W / 2, p.coin.y, now);
      }
      drawGround(g, sim, pal);
      drawPuff(g, sim, ui, now);

      if (!sim.started && !sim.over) {
        const a = 0.65 + 0.35 * Math.sin(now / 200);
        g.globalAlpha = a;
        rrect(g, W / 2 - 92, 360, 184, 44, 22, 'rgba(15,23,42,0.55)');
        label(g, 'TAP TO FLAP', W / 2, 382, 20, '#f8fafc', 'center', 900);
        g.globalAlpha = 1;
      }
      if (ui.banner) {
        const age = (now - ui.banner.at) / 1000;
        if (age > 1.5) ui.banner = null;
        else {
          g.save();
          g.globalAlpha = Math.max(0, Math.min(1, 1.5 - age));
          g.shadowColor = 'rgba(0,0,0,0.5)';
          g.shadowBlur = 10;
          label(g, ui.banner.text, W / 2, 200 - age * 16, 36, '#ffffff', 'center', 900);
          g.restore();
        }
      }
      if (sim.dead) {
        const t = (now - ui.deadAt) / 1000;
        if (t < 0.15) {
          g.fillStyle = `rgba(255,255,255,${0.6 * (1 - t / 0.15)})`;
          g.fillRect(0, 0, W, H);
        }
      }
      if (sim.over) {
        rrect(g, 40, 230, W - 80, 96, 18, 'rgba(15,23,42,0.75)', 'rgba(255,255,255,0.25)', 1.5);
        label(
          g,
          sim.dead ? 'BONK!' : "TIME'S UP!",
          W / 2,
          262,
          30,
          sim.dead ? '#f9a8d4' : '#a7f3d0',
          'center',
          900,
        );
        label(g, `${sim.passedCount} pillars · ${sim.coins} coins`, W / 2, 298, 15, '#e2e8f0');
      }
    },
  };

  return function SkyHopperGame(props: GameEngineProps) {
    return <TickCanvasGame {...props} game={client} />;
  };
}
