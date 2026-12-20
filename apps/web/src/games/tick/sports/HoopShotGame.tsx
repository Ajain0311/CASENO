import { type Art, note, sprite, vista } from '../../kit/materials';
import { wash as artWash, moon as artMoon, horizon as artHorizon } from '../../kit/scenery';
import {
  HOOP_BALL_R,
  HOOP_DRAG_OFFSET,
  HOOP_FLOOR,
  HOOP_H,
  HOOP_RIM_HALF,
  HOOP_SHOT,
  HOOP_W,
  HoopShotSim,
  type HoopShotConfig,
} from '@caseno/shared/gaming';
import type { GameEngineProps } from '../../core/types';
import type { TickClientGame } from '../client-types';
import { circle, gloss, label, rrect } from '../fx';
import { TickCanvasGame } from '../TickCanvasGame';

interface Ui {
  drag: { sx: number; sy: number; cx: number; cy: number } | null;
  key: { dx: number; dy: number; active: boolean };
  netAt: number;
  spin: number;
  lastX: number;
  rimFlash: number;
}

const now = () => (typeof performance !== 'undefined' ? performance.now() : 0);

let arenaCache: HTMLCanvasElement | null = null;

function getArenaBackdrop(): HTMLCanvasElement {
  if (arenaCache) return arenaCache;
  const c = document.createElement('canvas');
  c.width = HOOP_W * 2;
  c.height = HOOP_H * 2;
  const g = c.getContext('2d');
  if (!g) return c;
  g.scale(2, 2);

  artWash(g, HOOP_W, HOOP_H, '#201638', '#9f4050', '#412341');
  artMoon(g, HOOP_W * 0.74, 97, 53, '#ffd495', '#ff8e44');
  artHorizon(g, HOOP_W, HOOP_FLOOR, 'M0 0V-141H12V-204H25V-203H37V-99H58V-277H76V-153H101V0Z', '#2a1d3b', 86, 4);
  for (let i = 0; i < 132; i++) {
    g.fillStyle = '#ffc58066';
    g.fillRect((i * 97) % HOOP_W, HOOP_FLOOR - 12 - ((i * 17) % 131), 4, 6);
  }
  // Arena spotlights.
  for (const lx of [70, 210, 350]) {
    const lg = g.createRadialGradient(lx, -20, 4, lx, -20, 260);
    lg.addColorStop(0, 'rgba(255,236,190,0.3)');
    lg.addColorStop(1, 'rgba(255,236,190,0)');
    g.fillStyle = lg;
    g.fillRect(0, 0, HOOP_W, 320);
    circle(g, lx, 10, 7, '#fff7d6');
  }

  // Crowd silhouettes.
  g.fillStyle = 'rgba(10,6,26,0.72)';
  for (let i = 0; i < 22; i += 1) {
    const x = i * 20 + ((i * 37) % 9);
    const y = 448 + ((i * 53) % 14);
    g.beginPath();
    g.arc(x, y, 9, 0, Math.PI * 2);
    g.fill();
    g.fillRect(x - 11, y + 6, 22, 40);
  }
  g.fillStyle = '#0e0a22';
  g.fillRect(0, 490, HOOP_W, HOOP_FLOOR - 490);
  // Courtside LED banner.
  rrect(g, 0, HOOP_FLOOR - 14, HOOP_W, 14, 0, '#1e1b4b');
  label(g, 'CASENO ARENA   ·   HOOP SHOT', HOOP_W / 2, HOOP_FLOOR - 7, 7, '#fde68a', 'center', 800);

  // Polished hardwood floor + individual planks + court markings + subtle floor reflection.
  const fl = g.createLinearGradient(0, HOOP_FLOOR, 0, HOOP_H);
  fl.addColorStop(0, '#d49452');
  fl.addColorStop(0.5, '#b67536');
  fl.addColorStop(1, '#7a4a22');
  g.fillStyle = fl;
  g.fillRect(0, HOOP_FLOOR, HOOP_W, HOOP_H - HOOP_FLOOR);
  g.strokeStyle = 'rgba(60,30,10,0.3)';
  g.lineWidth = 1;
  for (let x = 0; x < HOOP_W; x += 40) {
    g.beginPath();
    g.moveTo(x, HOOP_FLOOR);
    g.lineTo(x - 18, HOOP_H);
    g.stroke();
  }
  for (let y = HOOP_FLOOR + 14; y < HOOP_H; y += 16) {
    g.beginPath();
    g.moveTo(0, y);
    g.lineTo(HOOP_W, y);
    g.stroke();
  }
  // Subtle arena light reflection on hardwood.
  const sheen = g.createLinearGradient(0, HOOP_FLOOR, HOOP_W, HOOP_FLOOR);
  sheen.addColorStop(0, 'rgba(255,255,255,0)');
  sheen.addColorStop(0.5, 'rgba(255,248,220,0.14)');
  sheen.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = sheen;
  g.fillRect(0, HOOP_FLOOR, HOOP_W, HOOP_H - HOOP_FLOOR);

  g.fillStyle = 'rgba(255,255,255,0.8)';
  g.fillRect(0, HOOP_FLOOR, HOOP_W, 3);

  arenaCache = c;
  return c;
}

function drawBackground(g: CanvasRenderingContext2D) {
  g.globalAlpha = 0.51;
  g.drawImage(getArenaBackdrop(), 0, 0, HOOP_W, HOOP_H);
  g.globalAlpha = 1;
}

export function create(art: Art) {
  function drawBall(g: CanvasRenderingContext2D, x: number, y: number, spin: number) {
    sprite(g, art.hero, x, y, HOOP_BALL_R * 2.37, HOOP_BALL_R * 2.37, spin);
  }

  function dragVector(sim: HoopShotSim, ui: Ui): { dx: number; dy: number } | null {
    if (sim.phase !== 'ready') return null;
    if (ui.drag) return { dx: Math.round(ui.drag.cx - ui.drag.sx), dy: Math.round(ui.drag.cy - ui.drag.sy) };
    if (ui.key.active) return { dx: ui.key.dx, dy: ui.key.dy };
    return null;
  }

  const client: TickClientGame<HoopShotConfig, HoopShotSim, Ui> = {
    environment: art.world.src,
    cue: note('triangle', [134, 92, 65], 0.1, 0.045, 1300),
    def: HOOP_SHOT,
    backdrop: '#120c2e',
    initUi: () => ({
      drag: null,
      key: { dx: 48, dy: -230, active: false },
      netAt: -9999,
      spin: 0,
      lastX: 0,
      rimFlash: -9999,
    }),
    pointerDown: (sim, p, ui) => {
      if (sim.phase !== 'ready') return null;
      ui.drag = { sx: p.x, sy: p.y, cx: p.x, cy: p.y };
      ui.key.active = false;
      return null;
    },
    pointerMove: (_sim, p, ui) => {
      if (ui.drag) {
        ui.drag.cx = p.x;
        ui.drag.cy = p.y;
      }
      return null;
    },
    pointerUp: (sim, p, ui) => {
      const d = ui.drag;
      ui.drag = null;
      if (!d || sim.phase !== 'ready') return null;
      const dx = Math.round(p.x - d.sx);
      const dy = Math.round(p.y - d.sy);
      if (!HoopShotSim.validDrag(dx, dy)) return null;
      return [1, dx + HOOP_DRAG_OFFSET, dy + HOOP_DRAG_OFFSET];
    },
    tick: (_sim, ui, keys) => {
      const k = ui.key;
      const h = (a: string, b: string, c: string) => keys.has(a) || keys.has(b) || keys.has(c);
      const ddx = (h('ArrowRight', 'd', 'D') ? 1 : 0) - (h('ArrowLeft', 'a', 'A') ? 1 : 0);
      const ddy = (h('ArrowDown', 's', 'S') ? 1 : 0) - (h('ArrowUp', 'w', 'W') ? 1 : 0);
      if (ddx !== 0 || ddy !== 0) {
        k.dx += ddx;
        k.dy += ddy;
        k.dx = Math.max(-200, Math.min(260, k.dx));
        k.dy = Math.max(-320, Math.min(-40, k.dy));
        k.active = true;
      }
      return null;
    },
    keyDown: (sim, key, ui) => {
      if ((key === ' ' || key === 'Enter') && sim.phase === 'ready') {
        ui.key.active = true;
        if (!HoopShotSim.validDrag(ui.key.dx, ui.key.dy)) return null;
        return [1, ui.key.dx + HOOP_DRAG_OFFSET, ui.key.dy + HOOP_DRAG_OFFSET];
      }
      return null;
    },
    captureKeys: ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' ', 'Enter'],
    hud: (sim) => [
      { label: 'Rack', value: sim.rack, tone: 'accent' },
      { label: 'Made', value: `${sim.makes}/${sim.shots}` },
      { label: 'Streak', value: sim.streak, tone: sim.streak >= 3 ? 'good' : undefined },
    ],
    onFx: (fx, api, sim, ui) => {
      const x = fx.x ?? HOOP_W / 2;
      const y = fx.y ?? 200;
      const pan = (x / HOOP_W) * 2 - 1;
      switch (fx.kind) {
        case 'throw':
          api.gameSfx?.('ballRelease', { pan });
          break;
        case 'rim':
          api.gameSfx?.('rimBounce', { pan });
          api.burst(x, y, '#fb923c', 5, 90);
          ui.rimFlash = now();
          if ((fx.v ?? 0) > 400) api.shake(3);
          break;
        case 'board':
          api.gameSfx?.('rimBounce', { pan, pitchShift: 0.8 });
          api.burst(x, y, '#bae6fd', 5, 80);
          break;
        case 'floor':
          if ((fx.v ?? 0) > 300) api.gameSfx?.('rimBounce', { pan, pitchShift: 0.7 });
          break;
        case 'score': {
          ui.netAt = now();
          const swish = fx.text === 'SWISH!';
          api.gameSfx?.('netSwish', { pan, step: Math.min(6, sim.streak) });
          api.burst(x, y + 20, swish ? '#fde047' : '#fb923c', swish ? 22 : 12, swish ? 200 : 140);
          api.pop(x - 40, y - 30, `+${fx.v}`, '#fde68a', 24);
          if (fx.text) api.pop(x - 40, y - 60, fx.text, swish ? '#67e8f9' : '#f0abfc', 18);
          break;
        }
        case 'streak':
          api.gameSfx?.('streakShot');
          api.shake(5);
          api.pop(HOOP_W / 2, 150, `STREAK x${fx.v}!`, '#4ade80', 26);
          break;
        case 'streakLost':
          api.pop(HOOP_W / 2, 170, 'Streak over', '#fca5a5', 16);
          break;
        case 'miss':
          api.sfx('tap');
          break;
        case 'perfectRack':
          api.gameSfx?.('streakShot', { pitchShift: 1.15 });
          api.burst(HOOP_W / 2, 200, '#fde047', 30, 240);
          api.pop(HOOP_W / 2, 200, `PERFECT RACK +${fx.v}`, '#fde047', 22);
          break;
        case 'rack': {
          if (sim.elapsedMs > 0) api.sfx('level');
          const w = fx.v ?? 0;
          api.pop(HOOP_W / 2, 120, `RACK ${fx.x}`, '#c4b5fd', 24);
          if (w !== 0) api.pop(HOOP_W / 2, 148, `Wind ${w > 0 ? '→' : '←'} ${Math.abs(w)}`, '#93c5fd', 16);
          break;
        }
        default:
          break;
      }
    },
    draw: (g, sim, ui, t, _cfg, still, low) => {
      const seconds = still ? 0 : sim.elapsedMs / 1000;
      vista(
        { ...art, g, time: seconds, width: client.def.meta.width, height: client.def.meta.height, low, still },
        '#54144155',
        '#0b0725bb',
      );
      drawBackground(g);
      const hx = sim.hoopX();
      const ry = sim.hoopY;
      const bbx = sim.backboardX();

      // pole + arm
      const pole = g.createLinearGradient(bbx + 26, 0, bbx + 40, 0);
      pole.addColorStop(0, '#475569');
      pole.addColorStop(1, '#1e293b');
      g.fillStyle = pole;
      g.fillRect(bbx + 26, ry - 40, 14, HOOP_FLOOR - ry + 40);
      g.fillStyle = '#334155';
      g.fillRect(bbx + 4, ry - 48, 26, 8);
      rrect(g, bbx + 14, HOOP_FLOOR - 16, 40, 16, 4, '#1e293b');
      // backboard (side view with shooter's square accent)
      const bd = g.createLinearGradient(bbx - 4, ry - 92, bbx + 10, ry + 14);
      bd.addColorStop(0, 'rgba(224,242,254,0.88)');
      bd.addColorStop(1, 'rgba(125,211,252,0.45)');
      rrect(g, bbx - 4, ry - 92, 9, 106, 2, bd, 'rgba(255,255,255,0.85)', 1.2);
      g.fillStyle = '#ef4444';
      g.fillRect(bbx - 4, ry - 36, 3, 28);
      // back half of the rim
      g.strokeStyle = '#c2410c';
      g.lineWidth = 3;
      g.beginPath();
      g.ellipse(hx, ry, HOOP_RIM_HALF, 6, 0, Math.PI, Math.PI * 2);
      g.stroke();
      g.fillStyle = '#9a3412';
      g.fillRect(hx + HOOP_RIM_HALF, ry - 2, bbx - hx - HOOP_RIM_HALF - 3, 4);

      // ball shadow
      const b = sim.ball;
      const sh = Math.max(0.15, 1 - (HOOP_FLOOR - b.y) / 500);
      g.fillStyle = `rgba(0,0,0,${0.35 * sh})`;
      g.beginPath();
      g.ellipse(b.x, HOOP_FLOOR + 2, HOOP_BALL_R * sh * 1.2, 4 * sh, 0, 0, Math.PI * 2);
      g.fill();

      // aim guide
      const dv = dragVector(sim, ui);
      if (dv) {
        const valid = HoopShotSim.validDrag(dv.dx, dv.dy);
        const pts = sim.previewPath(dv.dx, dv.dy, 360);
        for (let i = 1; i < pts.length; i += 2) {
          const p = pts[i]!;
          circle(
            g,
            p.x,
            p.y,
            3.2 - i * 0.08,
            valid ? `rgba(253,224,71,${0.9 - i * 0.04})` : 'rgba(248,113,113,0.5)',
          );
        }
        const v = sim.velocityFromDrag(dv.dx, dv.dy);
        const pw = Math.min(1, Math.sqrt(v.vx * v.vx + v.vy * v.vy) / 1300);
        rrect(g, 16, 330, 12, 150, 6, 'rgba(15,23,42,0.7)', 'rgba(255,255,255,0.25)');
        const ph = 146 * pw;
        const pg = g.createLinearGradient(0, 478, 0, 332);
        pg.addColorStop(0, '#22c55e');
        pg.addColorStop(0.6, '#facc15');
        pg.addColorStop(1, '#ef4444');
        rrect(g, 18, 478 - ph, 8, ph, 4, pg);
        label(g, 'PWR', 22, 494, 10, '#cbd5e1');
        if (ui.drag) {
          g.strokeStyle = 'rgba(255,255,255,0.35)';
          g.setLineDash([4, 5]);
          g.lineWidth = 2;
          g.beginPath();
          g.moveTo(ui.drag.sx, ui.drag.sy);
          g.lineTo(ui.drag.cx, ui.drag.cy);
          g.stroke();
          g.setLineDash([]);
          circle(g, ui.drag.sx, ui.drag.sy, 6, 'rgba(255,255,255,0.25)');
        }
      } else if (sim.phase === 'ready') {
        const pulse = 0.5 + 0.5 * Math.sin(t / 220);
        circle(g, b.x, b.y, HOOP_BALL_R + 8 + pulse * 6, undefined, `rgba(253,224,71,${0.25 + pulse * 0.35})`, 2);
        if (sim.shots === 0) label(g, 'Drag up & release to shoot', HOOP_W / 2, 575, 14, 'rgba(255,255,255,0.85)');
      }

      // ball spin is cosmetic only
      if (sim.phase !== 'ready') ui.spin += (b.x - ui.lastX) / HOOP_BALL_R;
      ui.lastX = b.x;
      // Inside the hoop the ball is drawn behind the net and the front of the rim.
      const inNet = Math.abs(b.x - hx) < HOOP_RIM_HALF && b.y > ry - HOOP_BALL_R && b.y < ry + 52;
      if (inNet) drawBall(g, b.x, b.y, ui.spin);

      // net (swishes when scored)
      const since = t - ui.netAt;
      const swing = since < 600 ? Math.sin(since / 40) * (1 - since / 600) * 6 : 0;
      sprite(
        g,
        art.prop,
        hx + swing * 0.4,
        ry + HOOP_RIM_HALF * 0.76,
        HOOP_RIM_HALF * 2.3,
        HOOP_RIM_HALF * 2.3,
        swing * 0.01,
        0.83,
      );
      g.strokeStyle = 'rgba(241,245,249,0.25)';
      g.lineWidth = 1.2;
      const nb = ry + 42 + (since < 300 ? 10 * (1 - since / 300) : 0);
      for (let i = 0; i <= 6; i += 1) {
        const top = hx - HOOP_RIM_HALF + (i * HOOP_RIM_HALF * 2) / 6;
        const bot = hx - 16 + (i * 32) / 6 + swing;
        g.beginPath();
        g.moveTo(top, ry + 2);
        g.lineTo(bot, nb);
        g.stroke();
      }
      for (let k = 1; k <= 3; k += 1) {
        const yy = ry + 2 + ((nb - ry) * k) / 4;
        const half = HOOP_RIM_HALF - (HOOP_RIM_HALF - 16) * (k / 4);
        g.beginPath();
        g.moveTo(hx - half + (swing * k) / 4, yy);
        g.lineTo(hx + half + (swing * k) / 4, yy);
        g.stroke();
      }
      if (!inNet) drawBall(g, b.x, b.y, ui.spin);
      // front half of the rim
      const flash = t - ui.rimFlash < 140;
      g.strokeStyle = flash ? '#fdba74' : '#ea580c';
      g.lineWidth = 4;
      g.beginPath();
      g.ellipse(hx, ry, HOOP_RIM_HALF, 6, 0, 0, Math.PI);
      g.stroke();

      // top strip: rack balls + wind + multiplier
      rrect(g, 10, 10, HOOP_W - 20, 42, 12, 'rgba(15,10,40,0.72)', 'rgba(196,181,253,0.25)');
      label(g, `RACK ${sim.rack}`, 22, 31, 14, '#c4b5fd', 'left', 900);
      for (let i = 0; i < sim.ballsPerRack; i += 1) {
        const cx = 104 + i * 22;
        const money = i === sim.ballsPerRack - 1;
        const used = i < sim.ballInRack || (i === sim.ballInRack && sim.phase !== 'ready');
        circle(
          g,
          cx,
          31,
          8,
          used
            ? 'rgba(148,163,184,0.25)'
            : money
              ? gloss(g, cx, 31, 8, '#fef08a', '#ca8a04')
              : gloss(g, cx, 31, 8, '#fdba74', '#c2410c'),
        );
        if (i === sim.ballInRack) circle(g, cx, 31, 10.5, undefined, '#f8fafc', 1.5);
      }
      const w = sim.wind;
      const wx = HOOP_W - 92;
      if (w === 0) label(g, 'NO WIND', wx + 36, 31, 12, '#94a3b8', 'center', 800);
      else {
        const dir = w > 0 ? 1 : -1;
        const len = 12 + Math.abs(w) / 4;
        const flow = ((t / 12) % 20) * dir;
        g.strokeStyle = '#7dd3fc';
        g.lineWidth = 3;
        g.beginPath();
        g.moveTo(wx + 36 - (len / 2) * dir, 26);
        g.lineTo(wx + 36 + (len / 2) * dir, 26);
        g.lineTo(wx + 36 + (len / 2 - 6) * dir, 21);
        g.moveTo(wx + 36 + (len / 2) * dir, 26);
        g.lineTo(wx + 36 + (len / 2 - 6) * dir, 31);
        g.stroke();
        g.fillStyle = 'rgba(125,211,252,0.5)';
        g.fillRect(wx + 36 + flow - 1, 36, 3, 2);
        label(g, `WIND ${Math.abs(w)}`, wx + 36, 42, 10, '#bae6fd', 'center', 800);
      }
      const mult = sim.streak >= 6 ? 3 : sim.streak >= 3 ? 2 : 1;
      if (mult > 1) {
        rrect(g, HOOP_W / 2 - 40, 60, 80, 24, 12, 'rgba(34,197,94,0.25)', '#4ade80', 1.5);
        label(g, `x${mult} STREAK`, HOOP_W / 2, 72, 12, '#bbf7d0', 'center', 900);
      }
      if (sim.phase === 'ready' && sim.isMoneyBall())
        label(g, 'MONEY BALL x2', b.x, b.y - 34, 12, '#fde047', 'center', 900);
      if (sim.phase === 'ready' && sim.isLongShot())
        label(g, '3PT RANGE', b.x, b.y + 30, 11, '#a5f3fc', 'center', 800);
    },
  };

  return function HoopShotGame(props: GameEngineProps) {
    return <TickCanvasGame {...props} game={client} />;
  };
}
