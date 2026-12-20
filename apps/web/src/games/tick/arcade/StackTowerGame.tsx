import { type Art, note, sprite, vista } from '../../kit/materials';

import {
  STACK_TOWER,
  STACK_TOWER_BLOCK_H,
  STACK_TOWER_H,
  STACK_TOWER_W,
  type StackTowerConfig,
  type StackTowerSim,
} from '@caseno/shared/gaming';
import type { GameEngineProps } from '../../core/types';
import type { TickClientGame, TickEmit, TickHudChip } from '../client-types';
import { circle, label, rrect } from '../fx';
import { TickCanvasGame } from '../TickCanvasGame';

const W = STACK_TOWER_W;
const H = STACK_TOWER_H;
const BH = STACK_TOWER_BLOCK_H;
const BASE_Y = 520;
const DEPTH = 12;
const FOCUS_Y = 250;

interface Piece {
  cx: number;
  y: number;
  w: number;
  vy: number;
  vx: number;
  rot: number;
  vr: number;
  hue: number;
}
interface Ring {
  cx: number;
  level: number;
  w: number;
  at: number;
}

interface Ui {
  cam: number;
  last: number;
  pieces: Piece[];
  rings: Ring[];
  banner: { text: string; at: number } | null;
  stars: { x: number; y: number; r: number }[];
  clouds: { x: number; y: number; s: number }[];
  placeAt: number;
}

const hueFor = (level: number) => (205 + level * 11) % 360;
/** World y (top edge) of a block at `level` (base = 0), before the camera offset. */
const levelY = (level: number) => BASE_Y - (level + 1) * BH;

export function create(art: Art) {
  function block(g: CanvasRenderingContext2D, cx: number, y: number, w: number, hue: number, glow = 0): void {
    const x = cx - w / 2;
    // top face (simple oblique depth)
    g.fillStyle = `hsl(${hue},85%,72%)`;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + DEPTH, y - DEPTH * 0.6);
    g.lineTo(x + w + DEPTH, y - DEPTH * 0.6);
    g.lineTo(x + w, y);
    g.closePath();
    g.fill();
    // side face
    g.fillStyle = `hsl(${hue},70%,34%)`;
    g.beginPath();
    g.moveTo(x + w, y);
    g.lineTo(x + w + DEPTH, y - DEPTH * 0.6);
    g.lineTo(x + w + DEPTH, y + BH - DEPTH * 0.6);
    g.lineTo(x + w, y + BH);
    g.closePath();
    g.fill();
    // front face
    const grd = g.createLinearGradient(0, y, 0, y + BH);
    grd.addColorStop(0, `hsl(${hue},85%,60%)`);
    grd.addColorStop(1, `hsl(${hue},75%,44%)`);
    if (glow > 0) {
      g.save();
      g.shadowColor = `hsla(${hue},100%,75%,${glow})`;
      g.shadowBlur = 22 * glow;
      g.fillStyle = grd;
      g.fillRect(x, y, w, BH);
      g.restore();
    } else {
      g.fillStyle = grd;
      g.fillRect(x, y, w, BH);
    }
    g.fillStyle = 'rgba(255,255,255,0.34)';
    g.fillRect(x, y, w, 2);
    // Subtle architectural seam & window accents on front face.
    for (let x0 = x + 5; x0 < x + w - 10; x0 += 14) {
      g.fillStyle = '#2b294d';
      g.fillRect(x0, y + 4, 10, BH - 8);
      g.fillStyle = Math.sin(x0 * 3 + hue) > 0 ? '#ffdc83' : '#7295cd';
      g.fillRect(x0 + 1, y + 5, 3, BH - 11);
      g.fillRect(x0 + 5, y + 5, 3, BH - 11);
    }
  }

  function drawSky(g: CanvasRenderingContext2D, sim: StackTowerSim, ui: Ui, now: number): void {
    const t = Math.min(1, sim.height / 60);

    g.fillStyle = 'rgba(10,9,40,' + t * 0.8 + ')';
    g.fillRect(0, 0, W, H);
    if (t > 0.3) {
      g.globalAlpha = Math.min(1, (t - 0.3) / 0.4);
      for (const s of ui.stars) {
        const y = (((s.y + ui.cam * 0.08) % H) + H) % H;
        circle(g, s.x, y, s.r * (0.75 + 0.25 * Math.sin(now / 280 + s.x)), '#f8fafc');
      }
      g.globalAlpha = 1;
    }
    // clouds drift down past the tower as it rises (parallax)
    for (const c of ui.clouds) {
      const y = ((((c.y + ui.cam * 0.35) % (H + 200)) + H + 200) % (H + 200)) - 100;
      const x = ((c.x + now * 0.006 * c.s) % (W + 160)) - 80;
      g.fillStyle = `rgba(255,255,255,${0.45 * (1 - t)})`;
      for (const [dx, dy, r] of [
        [0, 0, 18],
        [22, -8, 22],
        [44, 0, 16],
      ] as const) {
        g.beginPath();
        g.arc(x + dx * c.s, y + dy * c.s, r * c.s, 0, Math.PI * 2);
        g.fill();
      }
    }
    // Distant modern city skyline (parallaxed away as tower climbs).
    const skyOff = ui.cam * 0.2;
    if (skyOff < 280) {
      const buildings = [
        [8, 120, 44],
        [56, 175, 38],
        [98, 140, 46],
        [150, 200, 40],
        [198, 110, 34],
        [246, 165, 48],
        [300, 190, 42],
        [348, 135, 44],
      ] as const;
      g.save();
      g.globalAlpha = Math.max(0, 1 - skyOff / 280) * 0.65;
      for (const [bx, bh, bw] of buildings) {
        const by = H - bh + skyOff;
        g.fillStyle = '#1e293b';
        g.fillRect(bx, by, bw, bh + 40);
        g.fillStyle = 'rgba(253, 224, 71, 0.32)';
        for (let wy = by + 10; wy < H + skyOff - 14; wy += 14) {
          for (let wx = bx + 6; wx < bx + bw - 8; wx += 10) {
            if ((wx + wy) % 7 !== 0) g.fillRect(wx, wy, 4, 6);
          }
        }
      }
      g.restore();
    }
  }

  const drop = (sim: StackTowerSim): TickEmit => (sim.over || !sim.meter.room(sim.elapsedMs) ? null : [0]);

  const client: TickClientGame<StackTowerConfig, StackTowerSim, Ui> = {
    environment: art.world.src,
    cue: note('triangle', [300, 450, 600], 0.12, 0.065, 1650),
    def: STACK_TOWER,
    backdrop: '#1e1b4b',
    initUi: () => ({
      cam: 0,
      last: 0,
      pieces: [],
      rings: [],
      banner: null,
      stars: Array.from({ length: 50 }, () => ({
        x: Math.random() * W,
        y: Math.random() * H,
        r: 0.5 + Math.random() * 1.4,
      })),
      clouds: Array.from({ length: 5 }, (_, i) => ({
        x: Math.random() * W,
        y: i * 160,
        s: 0.7 + Math.random() * 0.6,
      })),
      placeAt: -1000,
    }),
    pointerDown: (sim) => drop(sim),
    keyDown: (sim, key) =>
      key === ' ' || key === 'Enter' || key === 'ArrowDown' || key === 's' || key === 'S' ? drop(sim) : null,
    captureKeys: [' ', 'ArrowDown', 'ArrowUp', 'Enter'],
    hud: (sim, cfg) => {
      const chips: TickHudChip[] = [
        { label: 'Height', value: sim.height, tone: 'accent' },
        { label: 'Width', value: `${Math.round((sim.w / cfg.startWidth) * 100)}%` },
      ];
      if (sim.streak > 0) chips.push({ label: 'Perfect', value: `x${sim.streak}`, tone: 'good' });
      return chips;
    },
    onFx: (fx, api, sim, ui) => {
      const level = fx.y ?? 0;
      const sy = levelY(level) + ui.cam;
      switch (fx.kind) {
        case 'perfect': {
          const cx = fx.x ?? W / 2;
          ui.placeAt = performance.now();
          ui.rings.push({ cx, level, w: sim.w, at: performance.now() });
          api.burst(cx, sy + BH / 2, `hsl(${hueFor(level)},100%,80%)`, 16, 180);
          api.pop(cx, sy - 18, fx.text === 'grow' ? 'PERFECT · GROW!' : `PERFECT +${fx.v}`, '#fef9c3', 17);
          api.gameSfx?.('perfectStack', { step: Math.min(8, sim.streak) });
          break;
        }
        case 'place':
          ui.placeAt = performance.now();
          api.burst(fx.x ?? W / 2, sy + BH, 'rgba(255,255,255,0.8)', 6, 90);
          api.gameSfx?.('blockPlace');
          break;
        case 'slice': {
          const w = fx.v ?? 0;
          const cx = fx.x ?? 0;
          ui.pieces.push({
            cx,
            y: levelY(level),
            w,
            vy: 0,
            vx: cx > W / 2 ? 40 : -40,
            rot: 0,
            vr: cx > W / 2 ? 2.2 : -2.2,
            hue: hueFor(level),
          });
          api.gameSfx?.('sliceDrop', { pan: (cx / W) * 2 - 1 });
          break;
        }
        case 'miss': {
          const cx = fx.x ?? W / 2;
          ui.pieces.push({
            cx,
            y: levelY(level),
            w: fx.v ?? 60,
            vy: 0,
            vx: 0,
            rot: 0,
            vr: 1.4,
            hue: hueFor(level),
          });
          api.shake(9);
          api.sfx('lose');
          break;
        }
        case 'level':
          ui.banner = { text: `${fx.v} HIGH!`, at: performance.now() };
          api.gameSfx?.('heightMilestone');
          break;
        default:
          break;
      }
    },
    draw: (g, sim, ui, now, _cfg, still, low) => {
      const seconds = still ? 0 : sim.elapsedMs / 1000;
      vista(
        { ...art, g, time: seconds, width: client.def.meta.width, height: client.def.meta.height, low, still },
        '#512d2080',
        '#030b19c0',
      );
      const dt = ui.last ? Math.min(0.05, (now - ui.last) / 1000) : 0;
      ui.last = now;
      const camTarget = Math.max(0, levelY(0) - levelY(sim.height + 1) - (BASE_Y - BH - FOCUS_Y));
      ui.cam += (camTarget - ui.cam) * Math.min(1, dt * 6);
      drawSky(g, sim, ui, now);

      g.save();
      g.translate(0, ui.cam);
      // pedestal
      const py = BASE_Y;
      const pg = g.createLinearGradient(0, py, 0, py + 120);
      pg.addColorStop(0, '#334155');
      pg.addColorStop(1, '#0f172a');
      rrect(g, W / 2 - 130, py, 260, 140, 10, pg, 'rgba(148,163,184,0.5)', 1.5);
      label(g, 'CASENO HEIGHTS', W / 2, py + 22, 11, 'rgba(226,232,240,0.55)', 'center', 800);

      // tower (only visible blocks)
      const viewTop = -ui.cam - BH * 2;
      const viewBot = -ui.cam + H + BH;
      for (let i = 0; i < sim.blocks.length; i += 1) {
        const y = levelY(i);
        if (y < viewTop || y > viewBot) continue;
        const b = sim.blocks[i]!;
        const settle = i === sim.blocks.length - 1 ? Math.max(0, 1 - (now - ui.placeAt) / 180) * 3 : 0;
        block(g, b.cx, y + settle, b.w, hueFor(i));
      }

      // perfect ripples
      for (let i = ui.rings.length - 1; i >= 0; i -= 1) {
        const r = ui.rings[i]!;
        const age = (now - r.at) / 1000;
        if (age > 0.6) {
          ui.rings.splice(i, 1);
          continue;
        }
        const grow = age * 40;
        g.strokeStyle = `rgba(255,255,255,${0.9 * (1 - age / 0.6)})`;
        g.lineWidth = 2.5;
        g.strokeRect(r.cx - r.w / 2 - grow, levelY(r.level) - grow * 0.5, r.w + grow * 2, BH + grow);
      }

      // moving block + guides
      if (!sim.over) {
        const top = sim.top();
        const y = levelY(sim.height + 1);
        g.setLineDash([4, 6]);
        g.strokeStyle = 'rgba(255,255,255,0.22)';
        g.lineWidth = 1;
        g.beginPath();
        g.moveTo(top.cx - top.w / 2, y - 30);
        g.lineTo(top.cx - top.w / 2, y + BH);
        g.moveTo(top.cx + top.w / 2, y - 30);
        g.lineTo(top.cx + top.w / 2, y + BH);
        g.stroke();
        g.setLineDash([]);
        sprite(g, art.hero, sim.cx, y - 34, 64, 68, 0.05 * Math.sin(now / 180));
        block(g, sim.cx, y, sim.w, hueFor(sim.height + 1), 0.8 + 0.2 * Math.sin(now / 150));
        sprite(g, art.prop, sim.cx, y + 8, sim.w, 30, 0, 0.7);
      }

      // falling slices
      for (let i = ui.pieces.length - 1; i >= 0; i -= 1) {
        const p = ui.pieces[i]!;
        p.vy += 900 * dt;
        p.y += p.vy * dt;
        p.cx += p.vx * dt;
        p.rot += p.vr * dt;
        if (p.y + ui.cam > H + 80) {
          ui.pieces.splice(i, 1);
          continue;
        }
        g.save();
        g.translate(p.cx, p.y + BH / 2);
        g.rotate(p.rot);
        block(g, 0, -BH / 2, p.w, p.hue);
        g.restore();
      }
      g.restore();

      if (ui.banner) {
        const age = (now - ui.banner.at) / 1000;
        if (age > 1.5) ui.banner = null;
        else {
          g.save();
          g.globalAlpha = Math.max(0, Math.min(1, 1.5 - age));
          g.shadowColor = 'rgba(0,0,0,0.45)';
          g.shadowBlur = 10;
          label(g, ui.banner.text, W / 2, 120 - age * 18, 38, '#ffffff', 'center', 900);
          g.restore();
        }
      }
      if (sim.height === 0 && !sim.over) {
        g.globalAlpha = 0.65 + 0.35 * Math.sin(now / 200);
        label(g, 'TAP TO DROP', W / 2, 160, 22, '#ffffff', 'center', 900);
        g.globalAlpha = 1;
      }
      if (sim.over) {
        rrect(g, 40, 200, W - 80, 96, 18, 'rgba(15,23,42,0.78)', 'rgba(255,255,255,0.25)', 1.5);
        label(
          g,
          sim.missed ? 'TOPPLED!' : "TIME'S UP!",
          W / 2,
          232,
          30,
          sim.missed ? '#fda4af' : '#a7f3d0',
          'center',
          900,
        );
        label(g, `${sim.height} blocks · ${sim.perfects} perfect`, W / 2, 268, 15, '#e2e8f0');
      }
    },
  };

  return function StackTowerGame(props: GameEngineProps) {
    return <TickCanvasGame {...props} game={client} />;
  };
}
