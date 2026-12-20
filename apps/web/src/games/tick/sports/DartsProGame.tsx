import { type Art, note, sprite, vista } from '../../kit/materials';
import { wash as artWash, moon as artMoon } from '../../kit/scenery';
import {
  DARTS_CX,
  DARTS_CY,
  DARTS_H,
  DARTS_ORDER,
  DARTS_PRO,
  DARTS_RINGS,
  DARTS_W,
  type DartsProConfig,
  type DartsProSim,
} from '@caseno/shared/gaming';
import type { GameEngineProps } from '../../core/types';
import type { TickClientGame } from '../client-types';
import { circle, label, rrect } from '../fx';
import { TickCanvasGame } from '../TickCanvasGame';

interface Ripple {
  x: number;
  y: number;
  start: number;
  until: number;
  color: string;
}

interface Ui {
  aim: { x: number; y: number };
  press: { px: number; py: number; ax: number; ay: number } | null;
  keyHold: boolean;
  boardCache: HTMLCanvasElement | null;
  stageCache: HTMLCanvasElement | null;
  ripples: Ripple[];
}

const SEG = (Math.PI * 2) / 20;
/** Canvas angle (from +x, clockwise) of the start of segment k. */
const segStart = (k: number) => -Math.PI / 2 - SEG / 2 + k * SEG;

function wedge(g: CanvasRenderingContext2D, k: number, r0: number, r1: number, fill: string) {
  const a0 = segStart(k);
  const a1 = a0 + SEG;
  g.beginPath();
  g.arc(DARTS_CX, DARTS_CY, r1, a0, a1);
  g.arc(DARTS_CX, DARTS_CY, r0, a1, a0, true);
  g.closePath();
  g.fillStyle = fill;
  g.fill();
}

function renderStage(): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = DARTS_W * 2;
  c.height = DARTS_H * 2;
  const g = c.getContext('2d');
  if (!g) return null;
  g.scale(2, 2);

  artWash(g, DARTS_W, DARTS_H, '#36162d', '#150d19', '#432023');
  for (let x = 0; x < DARTS_W; x += 19) {
    g.fillStyle = '#16091477';
    g.fillRect(x, 0, 4, DARTS_H);
    artMoon(g, x, 12, 4, '#fffac9', '#f19647');
  }
  for (let i = 0; i < 20; i++) {
    const angle = (i * Math.PI) / 10;
    artMoon(g, DARTS_CX + 201 * Math.cos(angle), DARTS_CY + 201 * Math.sin(angle), 5, '#ffe49b', '#a65342');
  }
  // Overhead tournament spotlights.
  for (const lx of [90, DARTS_W - 90]) {
    const beam = g.createRadialGradient(lx, 12, 6, DARTS_CX, DARTS_CY, 290);
    beam.addColorStop(0, 'rgba(254, 249, 195, 0.22)');
    beam.addColorStop(1, 'rgba(254, 249, 195, 0)');
    g.fillStyle = beam;
    g.fillRect(0, 0, DARTS_W, DARTS_H);
    rrect(g, lx - 14, 4, 28, 10, 3, '#334155', '#64748b', 1);
  }

  // Subtle tournament audience silhouettes at bottom.
  g.fillStyle = 'rgba(5, 8, 15, 0.72)';
  for (let i = 0; i < 18; i += 1) {
    const ax = i * 26 + ((i * 19) % 7);
    const ay = DARTS_H - 18 + ((i * 11) % 8);
    circle(g, ax, ay - 12, 8, 'rgba(5,8,15,0.72)');
    g.fillRect(ax - 11, ay - 5, 22, 26);
  }
  return c;
}

function renderBoard(): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  const s = 2;
  c.width = DARTS_W * s;
  c.height = DARTS_H * s;
  const g = c.getContext('2d');
  if (!g) return null;
  g.scale(s, s);
  // surround + shadow
  g.save();
  g.shadowColor = 'rgba(0,0,0,0.6)';
  g.shadowBlur = 24;
  g.shadowOffsetY = 8;
  circle(g, DARTS_CX, DARTS_CY, 204, '#14161f');
  g.restore();
  const rim = g.createRadialGradient(DARTS_CX, DARTS_CY, 170, DARTS_CX, DARTS_CY, 204);
  rim.addColorStop(0, '#1f2433');
  rim.addColorStop(1, '#0b0d14');
  circle(g, DARTS_CX, DARTS_CY, 204, rim, '#64748b', 2.5);
  circle(g, DARTS_CX, DARTS_CY, 200, undefined, 'rgba(226,232,240,0.22)', 1);
  const R = DARTS_RINGS;
  for (let k = 0; k < 20; k += 1) {
    const dark = k % 2 === 0;
    const single = dark ? '#1b1d24' : '#efe3c4';
    const ring = dark ? '#c0263d' : '#138a6e';
    wedge(g, k, R.outerBull, R.trebleIn, single);
    wedge(g, k, R.trebleIn, R.trebleOut, ring);
    wedge(g, k, R.trebleOut, R.doubleIn, single);
    wedge(g, k, R.doubleIn, R.doubleOut, ring);
  }
  circle(g, DARTS_CX, DARTS_CY, R.outerBull, '#138a6e');
  circle(g, DARTS_CX, DARTS_CY, R.bull, '#c0263d');
  // wires
  g.strokeStyle = 'rgba(200,205,215,0.55)';
  g.lineWidth = 0.8;
  for (const r of [R.outerBull, R.trebleIn, R.trebleOut, R.doubleIn, R.doubleOut])
    circle(g, DARTS_CX, DARTS_CY, r, undefined, 'rgba(200,205,215,0.55)', 0.8);
  for (let k = 0; k < 20; k += 1) {
    const a = segStart(k);
    g.beginPath();
    g.moveTo(DARTS_CX + Math.cos(a) * R.outerBull, DARTS_CY + Math.sin(a) * R.outerBull);
    g.lineTo(DARTS_CX + Math.cos(a) * R.doubleOut, DARTS_CY + Math.sin(a) * R.doubleOut);
    g.stroke();
  }
  // numbers
  for (let k = 0; k < 20; k += 1) {
    const a = segStart(k) + SEG / 2;
    label(
      g,
      String(DARTS_ORDER[k]),
      DARTS_CX + Math.cos(a) * 187,
      DARTS_CY + Math.sin(a) * 187,
      15,
      '#f8fafc',
      'center',
      800,
    );
  }
  // sheen
  const sheen = g.createLinearGradient(DARTS_CX - 200, DARTS_CY - 200, DARTS_CX + 200, DARTS_CY + 200);
  sheen.addColorStop(0, 'rgba(255,255,255,0.08)');
  sheen.addColorStop(0.5, 'rgba(255,255,255,0)');
  circle(g, DARTS_CX, DARTS_CY, 170, sheen);
  return c;
}

export function create(art: Art) {
  function drawDart(g: CanvasRenderingContext2D, x: number, y: number, scale: number, color: string) {
    g.save();
    g.translate(x, y);
    g.scale(scale, scale);

    g.rotate(0.89);
    sprite(g, art.hero, 28, 0, 58, 57);
    circle(g, 0, 0, 2.7, color);
    g.restore();
    circle(g, x, y, 1.6, '#0f172a');
  }

  const clampAim = (v: number, max: number) => Math.max(0, Math.min(max, v));

  const client: TickClientGame<DartsProConfig, DartsProSim, Ui> = {
    environment: art.world.src,
    cue: note('triangle', [152, 76], 0.07, 0.056, 3240),
    def: DARTS_PRO,
    backdrop: '#0c1018',
    initUi: () => ({
      aim: { x: DARTS_CX, y: DARTS_CY - 70 },
      press: null,
      keyHold: false,
      boardCache: renderBoard(),
      stageCache: renderStage(),
      ripples: [],
    }),
    pointerDown: (_sim, p, ui) => {
      ui.press = { px: p.x, py: p.y, ax: ui.aim.x, ay: ui.aim.y };
      return null;
    },
    pointerMove: (_sim, p, ui) => {
      if (ui.press) {
        ui.aim.x = clampAim(ui.press.ax + (p.x - ui.press.px), DARTS_W);
        ui.aim.y = clampAim(ui.press.ay + (p.y - ui.press.py), DARTS_H);
      } else {
        ui.aim.x = clampAim(p.x, DARTS_W);
        ui.aim.y = clampAim(p.y, DARTS_H);
      }
      return null;
    },
    pointerUp: (sim, _p, ui) => {
      const was = ui.press;
      ui.press = null;
      if (!was || sim.phase !== 'aim') return null;
      return [1, Math.round(ui.aim.x), Math.round(ui.aim.y)];
    },
    tick: (sim, ui, keys) => {
      const sp = 2.6;
      if (keys.has('ArrowLeft') || keys.has('a') || keys.has('A')) ui.aim.x = clampAim(ui.aim.x - sp, DARTS_W);
      if (keys.has('ArrowRight') || keys.has('d') || keys.has('D')) ui.aim.x = clampAim(ui.aim.x + sp, DARTS_W);
      if (keys.has('ArrowUp') || keys.has('w') || keys.has('W')) ui.aim.y = clampAim(ui.aim.y - sp, DARTS_H);
      if (keys.has('ArrowDown') || keys.has('s') || keys.has('S')) ui.aim.y = clampAim(ui.aim.y + sp, DARTS_H);
      // Start steadying as soon as the throw is held during the aiming phase.
      if ((ui.press || ui.keyHold) && sim.phase === 'aim' && sim.holdStartMs < 0) return [2];
      return null;
    },
    keyDown: (_sim, key, ui) => {
      if (key === ' ' || key === 'Enter') ui.keyHold = true;
      return null;
    },
    keyUp: (sim, key, ui) => {
      if ((key === ' ' || key === 'Enter') && ui.keyHold) {
        ui.keyHold = false;
        if (sim.phase === 'aim') return [1, Math.round(ui.aim.x), Math.round(ui.aim.y)];
      }
      return null;
    },
    captureKeys: ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' ', 'Enter'],
    hud: (sim) => [
      { label: 'Round', value: `${sim.round}/${sim.totalRounds}`, tone: 'accent' },
      { label: 'Target', value: sim.targetNumber || '—', tone: 'good' },
      { label: 'Trebles', value: sim.trebles },
    ],
    onFx: (fx, api, _sim, ui) => {
      switch (fx.kind) {
        case 'throw':
          api.gameSfx?.('dartThrow');
          break;
        case 'steady':
          api.sfx('tick');
          break;
        case 'land': {
          const pts = fx.v ?? 0;
          const x = fx.x ?? DARTS_CX;
          const y = fx.y ?? DARTS_CY;
          const pan = (x / (DARTS_CX * 2)) * 2 - 1;
          const big = pts >= 40;
          const rNow = performance.now();
          ui.ripples.push({
            x,
            y,
            start: rNow,
            until: rNow + 380,
            color: pts === 0 ? '#fca5a5' : big ? '#fde047' : '#38bdf8',
          });
          if (pts === 0) {
            api.gameSfx?.('boardThud', { pan, pitchShift: 0.75 });
            api.pop(x, y - 18, 'MISS', '#fca5a5', 16);
            break;
          }
          api.gameSfx?.('boardThud', { pan });
          if (fx.text?.startsWith('BULL')) api.gameSfx?.('bullseyeHit', { pan });
          else if (big) api.gameSfx?.('tripleScore', { pan });
          api.burst(x, y, big ? '#fde047' : '#e2e8f0', big ? 16 : 6, big ? 170 : 90);
          api.pop(x, y - 20, `${fx.text} +${pts}`, big ? '#fde047' : '#f1f5f9', big ? 20 : 15);
          if (fx.text?.startsWith('BULL')) api.shake(4);
          break;
        }
        case 'ton':
          api.gameSfx?.('bullseyeHit');
          api.shake(6);
          api.burst(DARTS_CX, DARTS_CY, '#f472b6', 30, 260);
          api.pop(DARTS_CX, DARTS_CY - 40, `${fx.text} +${fx.v}`, '#f9a8d4', 26);
          break;
        case 'visit':
          api.gameSfx?.('tripleScore');
          break;
        case 'round':
          if ((fx.x ?? 1) > 1) api.gameSfx?.('tripleScore', { pitchShift: 1.1 });
          break;
        default:
          break;
      }
    },
    draw: (g, sim, ui, t, _cfg, still, low) => {
      const seconds = still ? 0 : sim.elapsedMs / 1000;
      vista(
        { ...art, g, time: seconds, width: client.def.meta.width, height: client.def.meta.height, low, still },
        '#3a160444',
        '#170903bb',
      );
      if (!ui.stageCache) ui.stageCache = renderStage();
      g.globalAlpha = 0.81;
      if (ui.stageCache) g.drawImage(ui.stageCache, 0, 0, DARTS_W, DARTS_H);
      g.globalAlpha = 1;
      if (!ui.boardCache) ui.boardCache = renderBoard();
      sprite(g, art.prop, DARTS_CX, DARTS_CY, 464, 464);
      g.globalAlpha = 0.81;
      if (ui.boardCache) g.drawImage(ui.boardCache, 0, 0, DARTS_W, DARTS_H);
      g.globalAlpha = 1;

      // Expanding scoring ripples.
      for (let i = ui.ripples.length - 1; i >= 0; i -= 1) {
        const rp = ui.ripples[i]!;
        if (t >= rp.until) {
          ui.ripples.splice(i, 1);
          continue;
        }
        const rt = (t - rp.start) / (rp.until - rp.start);
        circle(g, rp.x, rp.y, 4 + rt * 26, undefined, `rgba(253,224,71,${(1 - rt) * 0.8})`, 2);
      }

      // highlight the round's target number
      if (sim.targetNumber > 0) {
        const k = DARTS_ORDER.indexOf(sim.targetNumber as (typeof DARTS_ORDER)[number]);
        const pulse = 0.35 + 0.25 * Math.sin(t / 260);
        g.save();
        g.globalAlpha = pulse;
        wedge(g, k, DARTS_RINGS.outerBull, DARTS_RINGS.doubleOut, '#facc15');
        g.restore();
        const a = segStart(k) + SEG / 2;
        circle(g, DARTS_CX + Math.cos(a) * 187, DARTS_CY + Math.sin(a) * 187, 13, 'rgba(250,204,21,0.9)');
        label(
          g,
          String(sim.targetNumber),
          DARTS_CX + Math.cos(a) * 187,
          DARTS_CY + Math.sin(a) * 187,
          14,
          '#1c1917',
          'center',
          900,
        );
      }

      // landed darts
      const colors = ['#38bdf8', '#f472b6', '#a3e635'];
      sim.darts.forEach((d, i) => drawDart(g, d.x, d.y, 1, colors[i % 3]!));

      // dart in flight (cosmetic tween from the oche)
      if (sim.phase === 'flight' && sim.pending) {
        const k = Math.min(1, sim.flightMs / 240);
        const e = 1 - (1 - k) * (1 - k);
        const x = DARTS_W / 2 + (sim.pending.x - DARTS_W / 2) * e;
        const y = DARTS_H + 40 + (sim.pending.y - DARTS_H - 40) * e - Math.sin(k * Math.PI) * 60;
        drawDart(g, x, y, 2.4 - 1.4 * e, colors[sim.dartInRound % 3]!);
      }

      // reticle with the live sway
      if (sim.phase === 'aim') {
        const s = sim.sway();
        const rx = ui.aim.x + s.x;
        const ry = ui.aim.y + s.y;
        const f = sim.steadyFactor();
        const steady = sim.holdStartMs >= 0 && f < 0.5;
        const col = steady ? '#4ade80' : sim.holdStartMs >= 0 && f > 1 ? '#f87171' : '#f8fafc';
        circle(g, rx, ry, 11, 'rgba(15,23,42,0.18)', col, 2);
        g.strokeStyle = col;
        g.lineWidth = 2;
        g.beginPath();
        g.moveTo(rx - 18, ry);
        g.lineTo(rx - 5, ry);
        g.moveTo(rx + 5, ry);
        g.lineTo(rx + 18, ry);
        g.moveTo(rx, ry - 18);
        g.lineTo(rx, ry - 5);
        g.moveTo(rx, ry + 5);
        g.lineTo(rx, ry + 18);
        g.stroke();
        circle(g, rx, ry, 1.8, col);
        // faint hand-position marker
        circle(g, ui.aim.x, ui.aim.y, 3, 'rgba(255,255,255,0.25)');
      }

      // bottom panel
      rrect(g, 12, 500, DARTS_W - 24, 128, 16, 'rgba(10,14,24,0.85)', 'rgba(148,163,184,0.25)');
      label(g, `ROUND ${sim.round}/${sim.totalRounds}`, 30, 524, 15, '#e2e8f0', 'left', 900);
      for (let i = 0; i < 3; i += 1) {
        const left = i >= sim.dartInRound + (sim.phase === 'flight' ? 1 : 0);
        g.globalAlpha = left ? 1 : 0.25;
        drawDart(g, 300 + i * 30, 508, 0.6, colors[i]!);
        g.globalAlpha = 1;
      }
      label(g, 'THIS ROUND', 30, 552, 11, '#94a3b8', 'left', 700);
      label(g, String(sim.roundScore), 30, 576, 24, '#fde68a', 'left', 900);
      if (sim.targetNumber > 0) {
        label(g, 'TARGET', 140, 552, 11, '#94a3b8', 'left', 700);
        label(g, `${sim.targetNumber} = x2`, 140, 576, 20, '#facc15', 'left', 900);
      }
      // breath / steadiness meter
      const held = sim.holdStartMs >= 0 && sim.phase === 'aim';
      const f = held ? sim.steadyFactor() : 1;
      const mx = 262;
      label(
        g,
        held ? (f < 0.5 ? 'STEADY — RELEASE!' : f > 1 ? 'SHAKING' : 'STEADYING…') : 'HOLD TO STEADY',
        mx,
        552,
        11,
        held && f < 0.5 ? '#4ade80' : '#94a3b8',
        'left',
        800,
      );
      rrect(g, mx, 566, 130, 14, 7, 'rgba(30,41,59,0.9)');
      const fill = Math.max(0, Math.min(1, (1.5 - f) / 1.12));
      const mg = g.createLinearGradient(mx, 0, mx + 130, 0);
      mg.addColorStop(0, '#f87171');
      mg.addColorStop(0.6, '#facc15');
      mg.addColorStop(1, '#4ade80');
      if (held) rrect(g, mx, 566, 130 * fill, 14, 7, mg);
      label(
        g,
        sim.phase === 'collect' ? 'Collecting darts…' : 'Aim · hold · release',
        DARTS_W / 2,
        610,
        12,
        'rgba(203,213,225,0.7)',
      );

      if (sim.phase === 'collect') {
        rrect(g, DARTS_CX - 110, DARTS_CY - 34, 220, 68, 16, 'rgba(2,6,23,0.82)', '#facc15', 2);
        label(g, `ROUND ${sim.round}`, DARTS_CX, DARTS_CY - 12, 13, '#cbd5e1', 'center', 800);
        label(g, `${sim.roundScore} pts`, DARTS_CX, DARTS_CY + 14, 26, '#fde68a', 'center', 900);
      }
    },
  };

  return function DartsProGame(props: GameEngineProps) {
    return <TickCanvasGame {...props} game={client} />;
  };
}
